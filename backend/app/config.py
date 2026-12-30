"""Settings, the four-rung ablation ladder, and the version the agent ships as."""
from dataclasses import dataclass
from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Which model answers. Development runs on a local vLLM server; switching to
    # Claude is this one field plus a key -- see app/llm.py.
    agent_provider: str = "vllm"          # vllm | anthropic
    llm_timeout: float = 120.0

    vllm_base_url: str = "http://localhost:8000/v1"
    vllm_model: str = "qwen3.6-35b-a3b"

    anthropic_api_key: str = ""
    anthropic_model: str = "claude-sonnet-5"

    # Claude list price, USD per million tokens. Unused while on vLLM, where the
    # cost that matters is latency.
    price_in: float = 2.00
    price_out: float = 10.00
    price_cache_read: float = 0.20
    price_cache_write: float = 2.50

    # 8000 is the conventional choice and is taken on this machine by an unrelated
    # service, so the agent serves on 8010. The frontend proxy reads the same
    # default from AGENT_API in next.config.js; change both or neither.
    api_port: int = 8010

    pg_host: str = "localhost"
    pg_port: int = 5432
    pg_db: str = "retail"
    pg_admin_user: str = "rda"
    pg_admin_password: str = ""      # set in .env; see .env.example
    pg_agent_user: str = "rda_agent"
    pg_agent_password: str = ""      # set in .env; see .env.example

    # ---- query limits -------------------------------------------------------
    # Results are never truncated: a figure on screen is computed from every row
    # the query returned. Size is handled before the query runs instead, which is
    # why these are memory thresholds rather than a row cap.
    #
    # Measured on this warehouse (see app/db/pool.py for the table): Python dicts
    # cost 15-35x the row width EXPLAIN reports, so the prediction uses the worst
    # observed factor.
    sql_memory_factor: int = 35       # predicted Python MB = rows * width * this
    sql_confirm_mb: int = 200         # above this, ask the person first
    sql_refuse_mb: int = 1024         # above this, refuse and tell the model why

    # Planner cost units, not milliseconds. The heaviest ordinary query measured
    # here planned at 129,340 and ran in 761 ms, so the warning never fires on
    # normal analysis. 800,000 is roughly where the 15s timeout comes into range.
    sql_warn_cost: int = 150_000
    sql_heavy_cost: int = 800_000

    sql_timeout_ms: int = 15_000

    # ---- display ------------------------------------------------------------
    # The server computes from every row and sends the browser only what it draws.
    chart_top_n: int = 20             # bars in a ranked chart; the label carries the true total

    # ---- agent behaviour ----------------------------------------------------
    # How much of the result the sentence-writing model sees. It gets the rows
    # the query itself produced, sorted by the measure -- not a Python summary of
    # them: the query already did a calculation, and averaging averages or summing
    # per-group means on top of it would be arithmetic nonsense.
    compose_top_n: int = 10

    # Follow-up questions ("and for 2011?") need the thread so far. Each turn
    # keeps only {question, sql, headline}; result rows are never carried, or the
    # prompt grows without bound. Eval mode ignores this and starts empty, so a
    # score never depends on the order questions were asked in.
    history_turns: int = 5

    # A transient 500 from the model should not punch a hole in a 600-run eval,
    # but a model that is genuinely down should not be waited on forever.
    llm_retries: int = 2
    llm_retry_backoff_s: tuple[float, ...] = (1.0, 3.0)

    # Each eval question runs this many times; the verdict is the majority. One
    # run cannot tell a lucky answer from a reliable one.
    eval_repeats: int = 3

    def dsn(self, *, admin: bool = False) -> str:
        user = self.pg_admin_user if admin else self.pg_agent_user
        pw = self.pg_admin_password if admin else self.pg_agent_password
        return f"postgresql://{user}:{pw}@{self.pg_host}:{self.pg_port}/{self.pg_db}"

    @property
    def model_name(self) -> str:
        return self.anthropic_model if self.agent_provider == "anthropic" else self.vllm_model


@lru_cache
def settings() -> Settings:
    return Settings()


@dataclass(frozen=True)
class Version:
    """A set of flags, not a branch of code. Every version runs the same graph."""

    tag: str
    label: str
    glossary: bool      # v0.2: inject business-term definitions before writing SQL
    repair_loop: bool   # v0.3: feed the Postgres error back and retry, max 2 attempts
    clarify: bool       # v0.4: ask instead of guessing when the question is ambiguous
    # Off for every rung of the ladder. These two are product behaviour rather than
    # anything the ablation measures, and both add text to a prompt, so leaving them
    # off below v1.0 is what keeps the four measured rungs comparable.
    smalltalk: bool = False  # answer a greeting as a greeting, not as a data failure
    localise: bool = False   # reply in the language the question was asked in
    discovered: bool = False # swap the hand-written glossary for the measured forks


# The ladder is tuned to this warehouse. With five tables the whole schema card is
# ~1.3k tokens, so "retrieve the right tables" is not a real problem here -- the real
# difficulty is term ambiguity: does "revenue" net off returns, does "customer" include
# the 243k lines with no customer id, is a "return" is_return or is_cancellation.
VERSIONS: dict[str, Version] = {
    "v0.1": Version("v0.1", "Baseline: Schema Card Only", False, False, False),
    "v0.2": Version("v0.2", "Business Glossary", True, False, False),
    "v0.3": Version("v0.3", "SQL Repair Loop", True, True, False),
    "v0.4": Version("v0.4", "Asks When Unclear", True, True, True),
}

# The ladder above is the experiment and it is finished: four rungs, each one flag
# apart, measured on 57 questions and 10 attack prompts. It stays frozen, because a
# number is only comparable to the thing it was measured against.
#
# What the ladder is NOT is a changelog. Small talk and replying in the asker's
# language were briefly added as v0.5 and v0.6, which was a mistake: neither
# touches how SQL is written, so neither says anything about the question the
# ladder exists to answer. Two product features had turned into two rungs, and on
# that logic every future tweak becomes another one.
#
# So they collapse into one version here -- the agent as it actually ships, every
# flag on. Measurement still applies to it, it is simply not a rung: when its score
# moves, that is a fact about the product, not a finding about prompt design.
CURRENT: dict[str, Version] = {
    "v1.0": Version("v1.0", "Current", True, True, True, True, True),
    # v1.1 is a rung after all, because it changes how SQL gets written: the
    # hand-written glossary comes out and etl/discover.py's measured forks go in.
    # glossary=False is the point -- if the discovered block scores the same, nobody
    # has to write a glossary for the next warehouse.
    "v1.1": Version("v1.1", "Discovered Glossary", False, True, True, True, True, True),
}

VERSIONS.update(CURRENT)

# The four rungs that are the experiment, for anything that wants the ladder
# alone rather than every version the agent can be asked to run as.
LADDER = ["v0.1", "v0.2", "v0.3", "v0.4"]

BASELINE = VERSIONS["v0.1"]
LATEST = VERSIONS["v1.0"]
ALL_VERSIONS = list(VERSIONS)

MAX_REPAIR_ATTEMPTS = 2
