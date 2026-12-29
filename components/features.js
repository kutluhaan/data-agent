// Which panes are wired to the live agent.
//
// This used to be a single AGENT_ENABLED flag, which forced a choice between all
// four agent panes showing invented numbers and all four showing nothing. The
// panes are wired one at a time, so the flag is now one per pane: a pane that is
// not connected yet renders the empty state instead of a mockup.
//
// Turning one on means its numbers come from the backend. Nothing here fills in
// sample data, so an unreachable backend shows an error, never a plausible chart.
export const LIVE = {
  chat: true,         // POST /api/agent/ask, streamed
  pipeline: true,     // GET /api/agent/runs
  evaluation: true,   // GET /api/agent/report
  overview: true,     // GET /api/agent/report, summarised
};

// Kept so older imports still resolve. True when any pane is live.
export const AGENT_ENABLED = Object.values(LIVE).some(Boolean);
