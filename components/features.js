// The agent does not exist yet. Until it does, the pages that only make sense
// with a running agent (chat, pipeline, evaluation) are hidden rather than
// filled with invented numbers. Their code is untouched -- flip this to true
// once backend/ can answer a question end to end.
export const AGENT_ENABLED = false;
