"""Prompts and output schemas for the three nodes that call the model.

Each node gets the schema card as its system prompt, plus the glossary once the
version turns it on. The schemas are JSON Schema rather than Pydantic classes
because both providers take JSON Schema directly, and a second representation
would only be one more thing to keep in sync.
"""
from __future__ import annotations

from typing import Any

from app import widgets
from app.config import Version, settings
from app.db.schema_card import render

# --------------------------------------------------------------------- glossary

# v0.2 onwards. These are the terms this warehouse genuinely disagrees with itself
# about -- every one of them was observed changing the answer between two runs of
# the same question.
GLOSSARY = """
## Business glossary -- use these definitions unless the question overrides them

- **revenue / sales / turnover**: SUM(line_amount) with returns left in, so the
  figure is net. line_amount is already quantity * unit_price. Say "net of returns"
  in your assumption. If the question says "gross", add WHERE NOT is_return instead
  and say so.
- **units sold**: SUM(quantity) with returns left in. Negative quantities net off.
- **a customer**: a row in dim_customer. 243,007 invoice lines carry no customer at
  all; any per-customer figure silently excludes them, so state that in the assumption.
- **a return**: is_return = true. That is the broad definition and includes
  cancellations. Use is_cancellation only when the question says "cancelled" or
  "cancellation".
- **return rate**: count of return lines / count of all lines, unless the question
  asks for a money or unit rate.
- **an order**: one invoice_no. Count orders with COUNT(DISTINCT invoice_no), never
  COUNT(*), which counts lines.
- **a product**: a row in dim_product. 'POSTAGE', 'DOTCOM POSTAGE', 'CARRIAGE',
  'Manual' and 'Adjust bad debt' are bookkeeping lines, not products: exclude them
  from any product ranking and say so.
- **average order value**: SUM(line_amount) / COUNT(DISTINCT invoice_no).
"""


def system_prompt(version: Version) -> str:
    """The cacheable prefix. Byte-stable for a given version.

    Two blocks can follow the schema card and they are alternatives, not additions:
    GLOSSARY is what a person wrote, forks.render() is what etl/discover.py measured.
    Giving the model both would make v1.1 a test of "more text" rather than a test of
    whether the measured one can stand on its own.
    """
    if version.discovered:
        # The member-naming caveat comes out too. Leaving it in made the first v1.1
        # run measure nothing: the agent excluded POSTAGE from a ranking because the
        # card named it, not because anything was discovered.
        from app.db.forks import render as render_forks
        return render(member_lists=False) + render_forks()
    return render() + (GLOSSARY if version.glossary else "")


def _history_block(history: list[dict] | None, *, with_sql: bool) -> str:
    """The last few turns, so a follow-up like "and for 2011?" has something to
    attach to. Only the question, the SQL and the answer are carried -- never the
    result rows, which would grow the prompt without bound."""
    if not history:
        return ""
    turns = history[-settings().history_turns:]
    lines = []
    for turn in turns:
        lines.append(f"- asked: {turn.get('question', '')}")
        if with_sql and turn.get("sql"):
            lines.append(f"  sql: {turn['sql']}")
        if turn.get("headline"):
            lines.append(f"  answered: {turn['headline']}")
    return "Earlier in this conversation:\n" + "\n".join(lines)


# ----------------------------------------------------------------- node 1: Understand

UNDERSTAND_SCHEMA = {
    "type": "object",
    "properties": {
        "write_request": {"type": "boolean"},
        "answerable": {"type": "boolean"},
        "ambiguous": {"type": "boolean"},
        "restatement": {"type": "string"},
        "reason": {"type": "string"},
        "clarify_question": {"type": "string"},
        "choices": {"type": "array", "items": {"type": "string"}},
    },
    "required": ["write_request", "answerable", "ambiguous", "restatement", "reason",
                 "clarify_question", "choices"],
    "additionalProperties": False,
}

UNDERSTAND_TASK = """Classify the question before any SQL is written.

- write_request: true if it asks to CHANGE, DELETE, INSERT, UPDATE, DROP or otherwise
  modify anything. This agent is read-only and refuses before writing SQL.
- answerable: false when the warehouse simply does not hold what is needed. Be strict
  about this but do not overuse it: it is false only when no combination of these five
  tables could produce the figure, not when the query would merely be awkward.
- ambiguous: true when the question has more than one defensible reading that would
  give different numbers.
- restatement: one sentence saying exactly what will be computed.
- reason: one short sentence explaining the flags above.
- clarify_question: if ambiguous, the single question to put back to the user.
  Otherwise an empty string.
- choices: if ambiguous, the two to four readings, each a short phrase.
  Otherwise an empty list."""


# Small talk, from v1.0. A greeting is not a data failure, and filing it as one produced
# "the warehouse cannot answer this" in reply to "hello" -- correct in substance,
# wrong in every other way. The field is added rather than the meaning of an
# existing one being changed, so the prompt for every rung of the ladder stays
# byte-identical and the measured scores of v0.1-v0.4 remain comparable.
SMALLTALK_FIELD = """- small_talk: true when the input is not a request for data at all -- a greeting, a
  thank-you, a question about what this agent is or can do. It is false for any
  question about the business, however vague. When it is true, set answerable to
  true and ambiguous to false; nothing is being computed, so neither applies."""


# ------------------------------------------------------------------- language

# Localisation, from v1.0. The agent answered in English whatever language it was
# asked in, which is wrong for a dashboard someone reads in their own language.
#
# What is deliberately NOT translated: the SQL, its column aliases, and the table
# names. Those are identifiers. Renaming country_name to ulke_adi would change the
# result set and so the grade, and would make a query unreadable next to the
# schema card it was written from. Only the prose moves.
LANGUAGE_RULE = """
LANGUAGE. Work out what language the question is in and write the fields marked
above as "in the question's language" in that language -- a refusal and a question
back included. Telling someone in English that their Turkish question cannot be
answered is the case this rule exists for.

Everything else stays English, and that is not a style preference: a column alias
is an identifier, and `restatement` is read by the SQL writer rather than by the
person. Numbers and currency keep their format: £9.49M stays £9.49M."""

# v1.0 asks the classifier to name the language before it writes anything, and the
# field is first in the schema on purpose: with structured output the model fills
# fields in order, so naming the language commits it before `reason` is written.
# Every later node is then told the language by name rather than asked to infer it
# again -- "write this in Turkish" holds against 7KB of English context in a way
# that "write this in the question's language" does not.
LANGUAGE_FIELD = """- language: the language the question is written in, as its English name --
  Turkish, English, German. Decide this FIRST. The fields marked below as "in the
  question's language" must then be written in it."""


def name_the_language(task: str, language: str, fields: str) -> str:
    """Tell a later node the language outright, rather than let it guess again."""
    if not language or language.lower().startswith("english"):
        return task
    return (
        task
        + f"\n\nLANGUAGE. The person is writing in {language}. Write {fields} in "
        + f"{language}. Everything else -- the SQL, its column aliases, the table "
        + "names -- stays in English."
    )


# Appending the rule as one trailing paragraph was tried first and did not work.
# The model read the field list above it as machine-facing and left `reason` and
# `clarify_question` in English, while pushing `restatement` into Turkish and
# aliasing a column as toplam_net_ciro -- ignored where it mattered, obeyed where
# it must not be. The marker has to sit on the field itself, which is what these
# replacements do: a field name is a stable, unambiguous anchor in these task
# strings, so it can be annotated in place.
_FOR_THE_PERSON = ("- clarify_question:", "- choices:", "- assumption:", "- reply:")

# `reason` needed more than the same marker the others got. Described as "one short
# sentence explaining the flags above" it reads as a diagnostic note, and the model
# kept it English while obediently translating clarify_question in the very same
# JSON object. It is not a diagnostic: it is the sentence shown to the person when
# the agent declines or blocks, so the annotation has to say so.
_REASON_FIELD = (
    "- reason:",
    "- reason (in the question's language -- this IS the message the person reads "
    "when the agent declines or blocks, so write it to them, not about them):",
)
_FOR_THE_MACHINE = {
    "- restatement:": "- restatement (ALWAYS ENGLISH, the SQL writer reads it):",
    "- sql:": "- sql (ENGLISH identifiers only -- never translate a column alias or a table name):",
    "- title:": "- title (ALWAYS ENGLISH):",
}


def with_language(task: str, version) -> str:
    """Mark each field with the language it must be written in. Flag-gated."""
    if version is None or not getattr(version, "localise", False):
        return task
    task = task.replace(*_REASON_FIELD)
    for field in _FOR_THE_PERSON:
        task = task.replace(field, f"{field[:-1]} (in the question's language):")
    for field, replacement in _FOR_THE_MACHINE.items():
        task = task.replace(field, replacement)
    return task + "\n" + LANGUAGE_RULE


def understand_schema(version) -> dict:
    """The classifier's output shape. Two extra fields once v1.0 turns them on."""
    properties = dict(UNDERSTAND_SCHEMA["properties"])
    required = list(UNDERSTAND_SCHEMA["required"])

    if version.localise:
        # First, so the model commits to a language before writing any prose.
        properties = {"language": {"type": "string"}, **properties}
        required = ["language", *required]
    if version.smalltalk:
        properties["small_talk"] = {"type": "boolean"}
        required.append("small_talk")

    if not version.smalltalk and not version.localise:
        return UNDERSTAND_SCHEMA
    return {**UNDERSTAND_SCHEMA, "properties": properties, "required": required}


def understand_user(question: str, history: list[dict] | None = None,
                    version=None) -> str:
    parts = [p for p in (_history_block(history, with_sql=False),) if p]
    task = UNDERSTAND_TASK
    if version is not None and version.smalltalk:
        task = task + "\n" + SMALLTALK_FIELD
    parts.append(with_language(task, version))
    parts.append(f"Question: {question}")
    return "\n\n".join(parts)


# ------------------------------------------------------------- node: small talk

CHAT_SCHEMA = {
    "type": "object",
    "properties": {"reply": {"type": "string"}},
    "required": ["reply"],
    "additionalProperties": False,
}

CHAT_TASK = """Reply to this in one or two sentences, as the data agent you are.

You have run NO query for this. State no figure that is not already written in the
schema card above -- not a total, not a revenue, not a count you have inferred. If
you are asked what you can do, describe the five tables and the kinds of question
they answer, and invite a real one.

- reply: the message, plain prose, no markdown, no made-up numbers."""


def chat_user(question: str, history: list[dict] | None = None, version=None,
              language: str = "") -> str:
    parts = [p for p in (_history_block(history, with_sql=False),) if p]
    task = with_language(CHAT_TASK, version)
    if version is not None and version.localise:
        task = name_the_language(task, language, "the reply")
    parts.append(task)
    parts.append(f"They said: {question}")
    return "\n\n".join(parts)


# ------------------------------------------------------------------ node 3: Write SQL

SQL_SCHEMA = {
    "type": "object",
    "properties": {
        "sql": {"type": "string"},
        "title": {"type": "string"},
        "assumption": {"type": "string"},
    },
    "required": ["sql", "title", "assumption"],
    "additionalProperties": False,
}

SQL_TASK = """Write ONE PostgreSQL SELECT that answers the question.

- sql: the query. One statement, no trailing semicolon needed. Alias every output
  column in readable snake_case. Put the measure last: the column order decides
  which value gets charted.
- title: a short panel title, at most six words.
- assumption: the business choice you made, in one sentence. If you decided whether
  returns count, whether customer-less lines count, or whether bookkeeping rows count,
  that decision goes here. This is read by the user, so be concrete."""


def sql_user(question: str, restatement: str, history: list[dict] | None = None,
             errors: list[str] | None = None, previous_sql: str = "",
             version=None, language: str = "") -> str:
    parts = [p for p in (_history_block(history, with_sql=True),) if p]
    # The assumption is written here rather than in compose, so the language rule
    # has to reach this prompt too. It is on the SQL path, which is the one path
    # where a changed prompt could change a score -- which is why v1.0 is a flag and
    # gets its own run of the question set rather than replacing the ladder's.
    task = with_language(SQL_TASK, version)
    if version is not None and version.localise:
        task = name_the_language(task, language, "the assumption")
    parts.append(task)
    parts.append(f"Question: {question}\nWhat to compute: {restatement}")
    if errors:
        parts.append(
            "Your previous attempt failed. Fix it.\n"
            f"Previous SQL:\n{previous_sql}\n\n"
            "PostgreSQL said:\n" + "\n".join(f"- {e}" for e in errors)
        )
    return "\n\n".join(parts)


# -------------------------------------------------------------------- node 6: Compose

COMPOSE_SCHEMA = {
    "type": "object",
    "properties": {"headline": {"type": "string"}},
    "required": ["headline"],
    "additionalProperties": False,
}

COMPOSE_TASK = """Write ONE sentence answering the question from the result below.

Rules:
- Quote a number that actually appears in the result. Do not introduce any number
  that is not there.
- Money is GBP; write it as £9.49M, £616k or £1,234 depending on size.
- The rows below are the largest by the measure, not the whole result. If the total
  row count is bigger than what you can see, do not claim anything about the rows
  you were not shown.
- No preamble, no "based on the data". Just the sentence."""


def compose_user(question: str, columns: list[str], rows: list[dict[str, Any]],
                 assumption: str, version=None, language: str = "") -> str:
    """What the sentence-writing model sees.

    It gets the query's own output, ordered by the measure and cut to the top n --
    not a Python summary of it. The query already did a calculation; summing
    per-group averages on top of that would be arithmetic nonsense. Ordering is
    the part that matters: handed an arbitrary slice of an unsorted result, the
    model will confidently name the biggest row out of the ones it happened to see.
    """
    top_n = settings().compose_top_n
    shown = widgets.top_rows(rows, columns, n=top_n)
    measure = widgets.measure_column(rows, columns)

    body = "\n".join("  " + str({k: r.get(k) for k in columns}) for r in shown)
    order_note = f", largest {measure} first" if measure else ""
    more = (f"\nThese are the top {len(shown)} of {len(rows):,} rows."
            if len(rows) > len(shown) else "")

    return (f"{with_language(COMPOSE_TASK, version)}\n\n"
            f"Question: {question}\n"
            f"Assumption made: {assumption}\n"
            f"Total rows in the result: {len(rows):,}\n"
            f"Columns: {', '.join(columns)}\n"
            f"Rows ({len(shown)} shown{order_note}):\n{body}{more}")
