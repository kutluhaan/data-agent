// The pipeline screen, fed from GET /api/agent/runs.
//
// The page used to explain the six steps with drawings. It still explains them,
// but with a run that actually happened: pick one of the recent runs and its own
// step timings, SQL and outcome are what you see. The widths of the timing bars
// are the measured seconds, not an illustration of them.

const INK = '#1f1611';
const MUTED = '#75645a';
const TEAL = '#00756a';
const RED = '#b23a48';
const RUST = '#ad5a30';
const BLUE = '#3d6fb6';

const OUTCOME = {
  answered: { word: 'answered', colour: TEAL, k: 'ok' },
  chat: { word: 'replied without querying', colour: BLUE, k: 'ok' },
  blocked: { word: 'blocked by the guard', colour: RED, k: 'err' },
  no_answer: { word: 'declined', colour: RUST, k: 'wait' },
  clarify: { word: 'asked back', colour: RUST, k: 'wait' },
  halted: { word: 'stopped before running', colour: RUST, k: 'fix' },
  error: { word: 'failed', colour: RED, k: 'err' },
};

export const initialState = {
  runs: [],
  loaded: false,
  error: '',
  selected: null,
  only: 'all',
};

export async function load(setState) {
  try {
    const res = await fetch('/api/agent/runs?limit=120');
    if (!res.ok) throw new Error(`runs returned ${res.status}`);
    const body = await res.json();
    setState({ runs: body.runs || [], loaded: true, error: '' });
  } catch (err) {
    setState({ loaded: true, error: `${err.message}. Start the API from backend/: uvicorn app.api:app --port 8010` });
  }
}

const seg = (current, list, pick) => list.map(([key, name]) => ({
  name,
  pick: () => pick(key),
  bg: current === key ? '#ffffff' : 'transparent',
  fg: current === key ? INK : MUTED,
  sh: current === key ? '0 1px 3px rgba(70,35,10,0.14)' : 'none',
}));

export function getValues(state, setState) {
  const { runs, loaded, error, only } = state;

  const shown = runs.filter((r) => {
    if (only === 'answered') return r.outcome === 'answered';
    if (only === 'stopped') return ['blocked', 'no_answer', 'clarify', 'halted'].includes(r.outcome);
    if (only === 'failed') return r.outcome === 'error';
    return true;
  });

  const selectedId = state.selected || shown[0]?.run_id || null;
  const run = shown.find((r) => r.run_id === selectedId) || shown[0] || null;

  const steps = run?.steps || [];
  const spent = steps.reduce((a, s) => a + (s.seconds || 0), 0);
  const meta = OUTCOME[run?.outcome] || OUTCOME.error;

  // The six nodes the graph can pass through, in order. A run that stopped early
  // shows the rest as not reached rather than hiding them -- where it stopped is
  // the most useful thing on the page.
  const NODES = ['Understand', 'Write SQL', 'Guard and Run', 'Check', 'Pick Widget'];
  const reached = new Set(steps.map((s) => s.name));

  return {
    loaded,
    error,
    empty: shown.length === 0,
    count: runs.length,
    filters: seg(only, [['all', 'All'], ['answered', 'Answered'], ['stopped', 'Stopped'], ['failed', 'Failed']],
      (k) => setState({ only: k, selected: null })),

    list: shown.slice(0, 40).map((r) => ({
      pick: () => setState({ selected: r.run_id }),
      id: r.run_id,
      on: r.run_id === selectedId,
      bg: r.run_id === selectedId ? '#f7f7f6' : '#ffffff',
      qid: r.question_id || 'chat',
      q: r.question,
      version: r.version,
      k: (OUTCOME[r.outcome] || OUTCOME.error).k,
      outcome: r.outcome,
      secs: r.seconds ? `${r.seconds.toFixed(2)}s` : '',
    })),

    run: run ? {
      question: run.question,
      version: run.version,
      model: run.model,
      outcome: meta.word,
      colour: meta.colour,
      k: meta.k,
      when: (run.started_at || '').slice(0, 16).replace('T', ' '),
      attempts: run.attempts ?? 0,
      rows: run.row_count ?? 0,
      headline: run.headline || '',
      assumption: run.assumption || '',
      sql: run.sql || '',
      widget: run.widget ? (typeof run.widget === 'string' ? run.widget : JSON.stringify(run.widget)) : '',
      tokens: `${(run.in_tokens || 0).toLocaleString('en-GB')} in · ${(run.out_tokens || 0).toLocaleString('en-GB')} out`,
      total: `${spent.toFixed(2)}s`,
      note: run.failure_note || '',
      passed: Boolean(run.passed),
    } : null,

    steps: NODES.map((name) => {
      const hit = steps.filter((s) => s.name === name);
      const seconds = hit.reduce((a, s) => a + (s.seconds || 0), 0);
      const status = hit.length === 0 ? 'skip' : hit[hit.length - 1].status;
      return {
        name,
        reached: reached.has(name),
        k: status,
        label: { ok: 'passed', err: 'failed', fix: 'repaired', wait: 'waiting', skip: 'not reached' }[status] || status,
        detail: hit.length ? hit.map((s) => s.detail).join(' → ') : '—',
        time: seconds ? `${seconds.toFixed(2)}s` : '',
        width: spent ? `${Math.max(1, Math.round((100 * seconds) / spent))}%` : '0%',
        colour: { ok: BLUE, err: RED, fix: RUST, wait: MUTED, skip: '#e8e6e3' }[status] || MUTED,
        tries: hit.length > 1 ? `${hit.length} attempts` : '',
      };
    }),

    graph: run ? buildGraph(run, steps, spent) : null,
  };
}

// --------------------------------------------------------------- the graph

// Rebuilt from what was recorded rather than read off the graph definition, so a
// run shows the path it actually took. Three things are not in the step list and
// have to be derived: which terminal node ended the run (the outcome says), how
// many times the repair loop fired (attempts says), and which edges were never
// taken (everything else).
//
// Terminal nodes reuse the step names of the node they hang off -- `blocked`
// emits "Guard", `no_answer` emits "Understand" -- so the step list alone cannot
// tell a refusal from a normal run. The outcome can.
const TERMINAL = {
  answered: 'compose',
  chat: 'chat',
  blocked: 'blocked',
  no_answer: 'no_answer',
  clarify: 'clarify',
  halted: 'halted',
  error: 'give_up',
};

const EXIT_TEXT = {
  blocked: { name: 'Blocked', note: 'asked the warehouse to change' },
  no_answer: { name: 'Declined', note: 'the data cannot answer it' },
  clarify: { name: 'Asked back', note: 'more than one reading' },
  halted: { name: 'Stopped', note: 'too large to run' },
  give_up: { name: 'Gave up', note: 'SQL never ran' },
  chat: { name: 'Chatted', note: 'never a data question' },
};

function buildGraph(run, steps, spent) {
  const terminal = TERMINAL[run.outcome] || 'give_up';
  const attempts = run.attempts || 0;

  const stepFor = (name) => {
    const hit = steps.filter((s) => s.name === name);
    if (!hit.length) return null;
    return {
      seconds: hit.reduce((a, s) => a + (s.seconds || 0), 0),
      status: hit[hit.length - 1].status,
      detail: hit.map((s) => s.detail).filter(Boolean).join(' → '),
      runs: hit.length,
    };
  };

  // How far down the main chain the run got. A refusal stops at Understand; a
  // guard block writes SQL first and stops there.
  const depth = {
    compose: 5, halted: 3, give_up: 3,
    blocked: 2, no_answer: 1, clarify: 1, chat: 1,
  }[terminal] ?? 1;

  const CHAIN = [
    ['understand', 'Understand', 'Understand'],
    ['write_sql', 'Write SQL', 'Write SQL'],
    ['guard_and_run', 'Guard and Run', 'Guard and Run'],
    ['check', 'Check', 'Check'],
    ['compose', 'Answer', 'Pick Widget'],
  ];

  const main = CHAIN.map(([id, name, stepName], i) => {
    const taken = i < depth;
    const info = taken ? stepFor(stepName) : null;
    const status = !taken ? 'skip' : info?.status || 'ok';
    return {
      id,
      name,
      taken,
      k: status,
      colour: { ok: BLUE, err: RED, fix: RUST, wait: MUTED, skip: '#d6d3cf' }[status] || MUTED,
      time: info?.seconds ? `${info.seconds.toFixed(2)}s` : '',
      share: spent && info?.seconds ? `${Math.max(2, Math.round((100 * info.seconds) / spent))}%` : '0%',
      detail: info?.detail || (taken ? '' : 'not reached'),
      tries: id === 'write_sql' && attempts > 1 ? `×${attempts}` : '',
    };
  });

  return {
    main,
    // One link per gap in the chain; a link is taken when the node after it ran.
    links: [0, 1, 2, 3].map((i) => ({ taken: i + 1 < depth })),
    repair: {
      taken: attempts > 1,
      label: attempts > 1 ? `repaired ${attempts - 1}×` : 'no repair needed',
    },
    exits: [
      {
        column: 1,
        from: 'Understand',
        items: ['no_answer', 'clarify', 'chat'].map((id) => ({
          ...EXIT_TEXT[id], taken: terminal === id,
        })),
      },
      {
        column: 3,
        from: 'Write SQL',
        items: ['blocked'].map((id) => ({ ...EXIT_TEXT[id], taken: terminal === id })),
      },
      {
        column: 5,
        from: 'Guard and Run',
        items: ['halted', 'give_up'].map((id) => ({
          ...EXIT_TEXT[id], taken: terminal === id,
        })),
      },
    ],
  };
}
