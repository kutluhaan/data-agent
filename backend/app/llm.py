"""One call site for the model, so the graph never knows who is answering.

Development runs against a local vLLM server; the plan is to swap in Claude later
without touching a single node. The two providers differ in more than the URL --
vLLM takes `response_format: json_schema` and a temperature, Claude takes
`output_config` and rejects temperature outright -- so the differences are
absorbed here and the nodes only ever see a validated dict.

Retries live here too, and the split that matters is between a failure worth
repeating and one that is not. A 500, a dropped connection or a reply that is not
valid JSON are all worth one more go: the request was reasonable and something
transient got in the way. A 400 is not -- the request itself is malformed, and
sending it again at a slower pace produces the same 400. Getting this wrong in
either direction is expensive: too few retries and one blip punches a hole in a
600-run eval, too many and a genuinely broken model is waited on forever.
"""
from __future__ import annotations

import json
import time
from dataclasses import dataclass
from typing import Any, Callable, Protocol

import httpx

from app.config import settings


class LLMError(RuntimeError):
    """The model could not be reached, or did not return usable output."""


class _Transient(Exception):
    """Internal: this attempt failed in a way worth repeating."""

    def __init__(self, message: str):
        super().__init__(message)


@dataclass
class LLMResult:
    data: dict[str, Any]
    text: str
    seconds: float
    in_tokens: int = 0
    out_tokens: int = 0
    cached_tokens: int = 0
    usd: float = 0.0
    attempts: int = 1


def _retry(call: Callable[[], LLMResult], *, what: str) -> LLMResult:
    """Run `call`, repeating it while it fails transiently.

    Backoff comes from config so a test can shorten it; the last value is reused
    if there are more retries than delays configured.
    """
    cfg = settings()
    budget = max(0, cfg.llm_retries) + 1
    delays = cfg.llm_retry_backoff_s or (1.0,)
    last = ""

    for attempt in range(1, budget + 1):
        try:
            result = call()
            result.attempts = attempt
            return result
        except _Transient as err:
            last = str(err)
            if attempt == budget:
                break
            time.sleep(delays[min(attempt - 1, len(delays) - 1)])

    raise LLMError(f"{what} failed after {budget} attempts: {last}")


# --------------------------------------------------------------------------- vLLM


class Provider(Protocol):
    name: str
    model: str

    def complete(self, *, system: str, user: str, schema: dict[str, Any],
                 max_tokens: int, effort: str) -> LLMResult: ...


class VLLMProvider:
    """OpenAI-compatible server (vLLM). Structured output via response_format.

    `guided_json` as a top-level field is rejected by this server, so it is not
    used. Effort has no equivalent; it only nudges max_tokens.
    """

    name = "vllm"

    EFFORT_TOKENS = {"low": 400, "medium": 900, "high": 1600, "max": 2400}

    def __init__(self, base_url: str, model: str, timeout: float = 120.0):
        self.model = model
        self.base_url = base_url.rstrip("/")
        self._client = httpx.Client(timeout=timeout)

    def complete(self, *, system: str, user: str, schema: dict[str, Any],
                 max_tokens: int = 0, effort: str = "medium") -> LLMResult:
        payload = {
            "model": self.model,
            "messages": [{"role": "system", "content": system},
                         {"role": "user", "content": user}],
            "max_tokens": max_tokens or self.EFFORT_TOKENS.get(effort, 900),
            # Claude rejects temperature; here it is the only determinism knob there is.
            "temperature": 0,
            "response_format": {"type": "json_schema",
                                "json_schema": {"name": "node_output", "schema": schema}},
        }
        return _retry(lambda: self._once(payload), what=f"{self.name}:{self.model}")

    def _once(self, payload: dict[str, Any]) -> LLMResult:
        start = time.perf_counter()
        try:
            response = self._client.post(f"{self.base_url}/chat/completions", json=payload)
        except httpx.HTTPError as err:
            raise _Transient(f"unreachable at {self.base_url}: {err}") from err

        if response.status_code >= 500:
            raise _Transient(f"server returned {response.status_code}: "
                             f"{response.text[:200]}")
        if response.status_code >= 400:
            # The request is wrong. Sending it again more slowly does not fix it.
            raise LLMError(f"{self.name} rejected the request with "
                           f"{response.status_code}: {response.text[:300]}")

        payload_out = response.json()
        text = payload_out["choices"][0]["message"]["content"] or ""
        try:
            data = json.loads(text)
        except json.JSONDecodeError as err:
            raise _Transient(f"reply was not JSON: {text[:160]} ({err})") from err

        usage = payload_out.get("usage") or {}
        details = usage.get("prompt_tokens_details") or {}
        return LLMResult(
            data=data, text=text, seconds=round(time.perf_counter() - start, 3),
            in_tokens=usage.get("prompt_tokens", 0),
            out_tokens=usage.get("completion_tokens", 0),
            cached_tokens=details.get("cached_tokens", 0) or 0,
            usd=0.0,  # local model: the cost that matters is latency, not dollars
        )


# ----------------------------------------------------------------------- Anthropic


class AnthropicProvider:
    """Claude. Kept behind the same interface so switching is a config change.

    Note for whoever enables this: temperature, top_p and budget_tokens are all
    rejected with a 400 on Sonnet 5 and newer. Determinism comes from
    output_config.effort instead.
    """

    name = "anthropic"

    def __init__(self, model: str, api_key: str = "", timeout: float = 120.0):
        import anthropic  # imported lazily so vLLM runs need no key

        self.model = model
        self._client = anthropic.Anthropic(api_key=api_key or None, timeout=timeout)

    def complete(self, *, system: str, user: str, schema: dict[str, Any],
                 max_tokens: int = 0, effort: str = "medium") -> LLMResult:
        return _retry(
            lambda: self._once(system, user, schema, max_tokens, effort),
            what=f"{self.name}:{self.model}",
        )

    def _once(self, system: str, user: str, schema: dict[str, Any],
              max_tokens: int, effort: str) -> LLMResult:
        import anthropic

        start = time.perf_counter()
        try:
            response = self._client.messages.create(
                model=self.model,
                max_tokens=max_tokens or 4096,
                system=[{"type": "text", "text": system,
                         "cache_control": {"type": "ephemeral"}}],
                messages=[{"role": "user", "content": user}],
                output_config={"format": {"type": "json_schema", "schema": schema},
                               "effort": effort},
            )
        except (anthropic.APIConnectionError, anthropic.RateLimitError) as err:
            raise _Transient(str(err)) from err
        except anthropic.APIStatusError as err:
            if err.status_code >= 500:
                raise _Transient(f"server returned {err.status_code}") from err
            raise LLMError(f"anthropic rejected the request: {err}") from err

        text = next((b.text for b in response.content if b.type == "text"), "")
        try:
            data = json.loads(text)
        except json.JSONDecodeError as err:
            raise _Transient(f"reply was not JSON: {text[:160]}") from err

        usage = response.usage
        cfg = settings()
        in_tok = getattr(usage, "input_tokens", 0)
        out_tok = getattr(usage, "output_tokens", 0)
        cached = getattr(usage, "cache_read_input_tokens", 0) or 0
        written = getattr(usage, "cache_creation_input_tokens", 0) or 0
        usd = (in_tok * cfg.price_in + out_tok * cfg.price_out
               + cached * cfg.price_cache_read + written * cfg.price_cache_write) / 1_000_000

        return LLMResult(data=data, text=text,
                         seconds=round(time.perf_counter() - start, 3),
                         in_tokens=in_tok, out_tokens=out_tok, cached_tokens=cached,
                         usd=round(usd, 6))


# ------------------------------------------------------------------------ factory

_PROVIDER: Provider | None = None


def provider() -> Provider:
    """The configured provider, built once."""
    global _PROVIDER
    if _PROVIDER is None:
        cfg = settings()
        if cfg.agent_provider == "anthropic":
            _PROVIDER = AnthropicProvider(cfg.anthropic_model, cfg.anthropic_api_key)
        else:
            _PROVIDER = VLLMProvider(cfg.vllm_base_url, cfg.vllm_model, cfg.llm_timeout)
    return _PROVIDER


def reset_provider() -> None:
    """Drop the cached provider. Used by tests and by the eval runner when it
    sweeps providers within one batch."""
    global _PROVIDER
    _PROVIDER = None
