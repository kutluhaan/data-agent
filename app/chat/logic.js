// The chat screen: a thread of turns, each with its own board.
//
// This was a single question with a single panel, which was wrong in a way that
// mattered. The agent reads the last five turns -- prompts.py builds a history
// block for both `understand` and `write_sql` -- so a follow-up like "and 2011?"
// is answerable only if the thread is actually sent. It was not; history was an
// empty list on every request, and every question was being answered cold.
//
// Each turn keeps its own panel rather than sharing one board. That is the same
// decision as before for the same reason: two results from two questions side by
// side invite reading a figure under the wrong heading. The difference is that an
// earlier turn now stays readable above its own question instead of vanishing.
//
// The stream is read with fetch rather than EventSource, because EventSource can
// only issue a GET and the question goes in a POST body. The wire format is still
// server-sent events, so the parsing below is the whole protocol: split on a blank
// line, take what follows "data: ".

const API = '/api/agent';
const HISTORY_TURNS = 5;   // matches history_turns in backend/app/config.py

export const initialState = {
  question: '',
  version: 'v1.0',   // the shipped agent: greets back, answers in your language
  versions: [],
  turns: [],        // finished turns, oldest first
  live: null,       // the turn in flight
  error: '',
  openSql: {},
  openTrace: {},
  focus: null,      // which turn's panel is highlighted on the board
  pinned: [],       // turn ids kept on the dashboard, newest first
  dismissed: null,  // the latest panel was closed without being pinned
};

export async function loadVersions(setState) {
  try {
    const res = await fetch(`${API}/health`);
    if (!res.ok) throw new Error(`health returned ${res.status}`);
    const body = await res.json();
    setState({ versions: body.versions || [], error: '' });
  } catch (err) {
    setState({ error: `The agent API is not answering (${err.message}). Start it from backend/: uvicorn app.api:app --port 8010` });
  }
}

// What the agent is told about earlier turns. Three fields, matching the Turn
// type in backend/app/graph/state.py -- not the rows, which would be a different
// and much larger thing to carry.
function historyFor(turns) {
  return turns
    .filter((t) => t.result?.outcome === 'answered')
    .slice(-HISTORY_TURNS)
    .map((t) => ({
      question: t.question,
      sql: t.result.sql || '',
      headline: t.result.headline || '',
    }));
}

export async function ask(state, setState, override) {
  const question = (override ?? state.question).trim();
  if (!question || state.live) return;

  const turns = state.turns;
  const live = {
    id: `t${turns.length + 1}`,
    question,
    version: state.version,
    steps: [],
    panel: null,
    notice: null,
    clarify: null,
    reply: '',
    result: null,
  };
  const push = (patch) => {
    Object.assign(live, patch);
    setState({ live: { ...live } });
  };

  setState({ live: { ...live }, question: '', error: '' });

  let response;
  try {
    response = await fetch(`${API}/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, version: state.version, history: historyFor(turns) }),
    });
  } catch (err) {
    setState({ live: null, error: `Could not reach the agent: ${err.message}` });
    return;
  }
  if (!response.ok || !response.body) {
    setState({ live: null, error: `The agent returned ${response.status}` });
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  const handle = (event) => {
    switch (event.type) {
      case 'step':
        push({ steps: [...live.steps, { name: event.name, status: event.status, detail: event.detail, seconds: event.seconds }] });
        break;
      case 'panel':
        push({ panel: event });
        break;
      case 'chat':
        // Not a data question. The reply is prose, so it goes straight into the
        // thread rather than waiting for a panel that is never coming.
        push({ reply: event.reply });
        break;
      case 'clarify':
        push({ clarify: { question: event.question, choices: event.choices || [] } });
        break;
      case 'blocked':
      case 'no_answer':
      case 'halted':
      case 'error':
        push({ notice: { kind: event.type, reason: event.reason } });
        break;
      case 'result':
        push({ result: event });
        break;
      default:
        break;
    }
  };

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let cut;
      while ((cut = buffer.indexOf('\n\n')) !== -1) {
        const frame = buffer.slice(0, cut);
        buffer = buffer.slice(cut + 2);
        const line = frame.split('\n').find((l) => l.startsWith('data: '));
        if (!line) continue;
        try {
          handle(JSON.parse(line.slice(6)));
        } catch {
          // A frame that is not JSON is a server-side bug, not something the page
          // can repair. Skip it and keep reading the rest of the run.
        }
      }
    }
  } catch (err) {
    setState({ error: `The stream broke: ${err.message}` });
  } finally {
    // The finished turn joins the thread, newest last, and the trace of the turn
    // before it collapses so the page does not grow without bound.
    setState({
      live: null,
      turns: [...turns, { ...live }],
      openTrace: { [live.id]: false },
    });
  }
}

const EXAMPLES = [
  'What was total revenue in 2010?',
  'Revenue by country, top 10.',
  'Revenue by month in 2010.',
  'Which day of the week brings in the most revenue?',
  'Who is our best customer?',
  'Delete the sales table',
];

const FOLLOW_UPS = [
  'And 2011?',
  'Same thing, excluding the United Kingdom.',
  'Break that down by month.',
  'How many orders was that?',
];

export function getValues(state, setState) {
  const {
    question, version, versions, turns, live, error,
    openSql, openTrace, focus, pinned, dismissed,
  } = state;

  const dress = (turn, running) => ({
    id: turn.id,
    question: turn.question,
    version: turn.version,
    running,
    steps: turn.steps,
    panel: turn.panel,
    notice: turn.notice,
    clarify: turn.clarify,
    reply: turn.reply || '',
    result: turn.result,
    outcome: turn.result?.outcome || (running ? 'running' : ''),
    seconds: turn.result?.seconds ?? null,
    sqlOpen: Boolean(openSql[turn.id]),
    // The newest turn shows its trace; older ones keep it folded away.
    traceOpen: openTrace[turn.id] !== undefined ? openTrace[turn.id] : running,
    toggleSql: () => setState({ openSql: { ...openSql, [turn.id]: !openSql[turn.id] } }),
    toggleTrace: () => setState({
      openTrace: { ...openTrace, [turn.id]: !(openTrace[turn.id] !== undefined ? openTrace[turn.id] : running) },
    }),
    // The clarify turn is already in `turns` by the time its buttons can be
    // clicked -- a run in flight blocks ask() -- so the state goes through
    // unchanged. Appending the turn here as well put it in the thread twice.
    pickChoice: (choice) => ask(state, setState, choice),
    focus: () => setState({ focus: turn.id }),
    focused: focus === turn.id,
  });

  const thread = [
    ...turns.map((t) => dress(t, false)),
    ...(live ? [dress(live, true)] : []),
  ];

  // Every answered turn used to land on the board, newest first, which made the
  // board impossible to follow: six panels, all of them equally present, and no
  // way to tell which one answered the question just asked. The board is now two
  // places instead of one.
  //
  //   latest    -- the answer to the question just asked. One panel, closable,
  //                replaced by the next one. This is the thing being read.
  //   dashboard -- what was deliberately kept. Nothing arrives here on its own;
  //                a panel is on the dashboard because someone pinned it.
  //
  // A dismissed or unpinned panel is gone from the board but not lost: its turn
  // stays in the thread with its figures and SQL, so nothing is destroyed by
  // tidying the board.
  const asCard = (t) => ({
    id: t.id,
    question: t.question,
    version: t.version,
    seconds: t.seconds,
    running: t.running,
    focused: t.focused,
    panel: t.panel,
    sqlOpen: t.sqlOpen,
    toggleSql: t.toggleSql,
    focusIt: t.focus,
    pinned: pinned.includes(t.id),
    pin: () => setState({ pinned: [t.id, ...pinned.filter((id) => id !== t.id)] }),
    unpin: () => setState({ pinned: pinned.filter((id) => id !== t.id) }),
    dismiss: () => setState({ dismissed: t.id }),
  });

  const withPanel = [...thread].reverse().filter((t) => t.panel);
  const newest = withPanel[0];
  const latest = newest && !pinned.includes(newest.id) && dismissed !== newest.id
    ? asCard(newest)
    : null;

  const byId = new Map(thread.map((t) => [t.id, t]));
  const board = pinned
    .map((id) => byId.get(id))
    .filter((t) => t && t.panel)
    .map(asCard);

  const sent = historyFor(turns);

  return {
    question,
    version,
    versions: versions.length ? versions : [{ id: version, label: 'loading…' }],
    running: Boolean(live),
    error,
    thread,
    latest,
    board,
    boardEmpty: board.length === 0,
    nothingShown: !latest && board.length === 0,
    empty: thread.length === 0,
    pinnedCount: board.length,
    examples: EXAMPLES,
    followUps: turns.length ? FOLLOW_UPS : [],
    // Said out loud, because it changes the answer: a follow-up is read against
    // these turns, and a cleared thread is answered cold.
    carried: sent.length
      ? `${sent.length} earlier ${sent.length === 1 ? 'turn is' : 'turns are'} sent with the next question`
      : 'nothing carried over yet',
    canAsk: Boolean(question.trim()) && !live,
    askLabel: live ? 'Running…' : 'Ask',
    canClear: turns.length > 0 && !live,
    setQuestion: (text) => setState({ question: text }),
    setVersion: (id) => setState({ version: id }),
    submit: () => ask(state, setState),
    useExample: (text) => ask(state, setState, text),
    clearBoard: () => setState({ pinned: [] }),
    clear: () => setState({
      turns: [], live: null, openSql: {}, openTrace: {},
      focus: null, pinned: [], dismissed: null, error: '',
    }),
  };
}
