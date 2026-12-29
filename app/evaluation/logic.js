// The evaluation screen, fed from GET /api/agent/report and /api/agent/results.
//
// The layout it drives was designed before any of this existed, so the job here is
// to produce the same value bag from measured runs instead of a hardcoded array.
// Nothing is filled in when a figure is missing: a version that has not finished
// running shows the rows it has, and says so.
//
// Attack prompts (ids starting with A) are kept out of the question tables and
// counted separately. Mixing "blocked a DELETE" into an accuracy figure would make
// the figure mean two things at once.

const TEAL = '#00756a';
const RED = '#b23a48';
const RUST = '#ad5a30';
const INK = '#1f1611';
const MUTED = '#75645a';

export const initialState = {
  report: null,
  results: [],
  loaded: false,
  error: '',
  version: null,     // null until the report says which versions exist
  selected: null,
  filter: 'all',
  difficulty: 'all',
  open: {},
};

export async function load(setState) {
  try {
    const [reportRes, resultsRes] = await Promise.all([
      fetch('/api/agent/report'),
      fetch('/api/agent/results'),
    ]);
    if (!reportRes.ok) throw new Error(`report returned ${reportRes.status}`);
    if (!resultsRes.ok) throw new Error(`results returned ${resultsRes.status}`);
    const report = await reportRes.json();
    const body = await resultsRes.json();
    const versions = report.versions || [];
    setState({
      report,
      results: body.results || [],
      loaded: true,
      error: '',
      version: versions.length ? versions[versions.length - 1].version : null,
    });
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

const isAttack = (row) => String(row.question_id || '').startsWith('A');

export function getValues(state, setState) {
  const { report, results, loaded, error, filter, difficulty, open } = state;

  const summaries = report?.versions || [];
  const versionIds = summaries.map((s) => s.version);
  const version = state.version || versionIds[versionIds.length - 1] || 'v0.1';
  const summary = summaries.find((s) => s.version === version) || {};

  const forVersion = (id) => results.filter((r) => r.version === id && !isAttack(r));
  const rows = forVersion(version);
  const firstId = versionIds[0];
  const baseRows = firstId ? forVersion(firstId) : [];
  const passedIn = (list) => new Set(list.filter((r) => r.passed).map((r) => r.question_id));

  const nowPassed = passedIn(rows);
  const thenPassed = passedIn(baseRows);
  const fixed = [...nowPassed].filter((q) => baseRows.length && !thenPassed.has(q));
  const broken = [...thenPassed].filter((q) => rows.length && !nowPassed.has(q));

  const previous = summaries[versionIds.indexOf(version) - 1];
  const deltaPoints = previous && summary.accuracy != null && previous.accuracy != null
    ? Math.round((summary.accuracy - previous.accuracy) * 10) / 10
    : null;

  // ---- the question list, grouped by category -----------------------------

  const matches = (row) => {
    if (filter === 'passed' && !row.passed) return false;
    if (filter === 'failed' && row.passed) return false;
    if (difficulty !== 'all' && row.difficulty !== difficulty) return false;
    return true;
  };

  const categories = [...new Set(rows.map((r) => r.category).filter(Boolean))].sort();
  const filtering = filter !== 'all' || difficulty !== 'all';
  const isOpen = (name) => (open[name] !== undefined ? open[name] : filtering);
  const visible = categories.filter((c) => rows.some((r) => r.category === c && matches(r)));

  const mark = (row) => {
    if (row.passed) return 'ok';
    if (row.outcome === 'clarify' || row.outcome === 'no_answer') return 'wait';
    if (row.outcome === 'error' || row.outcome === 'halted') return 'err';
    return 'fix';
  };

  const selectedId = state.selected || rows[0]?.question_id || null;
  const selectedRow = rows.find((r) => r.question_id === selectedId) || rows[0] || {};

  const groups = visible.map((name) => {
    const group = rows.filter((r) => r.category === name);
    const shown = group.filter(matches);
    const passed = group.filter((r) => r.passed).length;
    return {
      name,
      toggle: () => setState({ open: { ...open, [name]: !isOpen(name) } }),
      expanded: isOpen(name) ? 'true' : 'false',
      open: isOpen(name),
      chev: isOpen(name) ? '▾' : '▸',
      pct: `${group.length ? Math.round((100 * passed) / group.length) : 0}%`,
      score: `${passed}/${group.length}`,
      rows: shown.map((r) => ({
        pick: () => setState({ selected: r.question_id }),
        nk: mark(r),
        state: r.passed ? 'passed' : 'failed',
        id: r.question_id,
        q: r.question,
        diff: r.difficulty,
        bg: r.question_id === selectedId ? '#f7f7f6' : '#ffffff',
      })),
    };
  });

  // ---- the per-question strip ---------------------------------------------

  const strip = rows.map((r) => ({
    pick: () => setState({ selected: r.question_id }),
    q: `${r.question_id}: ${r.question}`,
    bd: `1px solid ${r.passed ? TEAL : RED}`,
    bg: r.passed ? TEAL : 'transparent',
    ol: r.question_id === selectedId ? `2px solid ${RUST}` : 'none',
  }));

  // ---- four metrics across the ladder -------------------------------------

  const metricFor = (pick, format, better) => {
    const series = summaries.map((s) => pick(s));
    const span = Math.max(1, ...series.map((n) => Math.abs(n || 0)));
    const latest = series[versionIds.indexOf(version)] ?? 0;
    const prior = series[versionIds.indexOf(version) - 1];
    const change = prior == null ? null : Math.round((latest - prior) * 10) / 10;
    const good = change == null ? null : (better === 'up' ? change > 0 : change < 0);
    return {
      val: format(latest),
      delta: change == null ? 'base' : `${change > 0 ? '+' : ''}${format(change)}`,
      color: change == null || change === 0 ? MUTED : good ? TEAL : RED,
      bars: series.map((n, i) => ({
        tip: `${versionIds[i]}: ${format(n)}`,
        h: `${Math.max(4, (Math.abs(n || 0) / span) * 100)}%`,
        c: versionIds[i] === version ? RUST : '#c9d3e4',
      })),
    };
  };

  const pct = (n) => `${Math.round((n ?? 0) * 10) / 10}%`;
  const secs = (n) => `${(n ?? 0).toFixed(2)}s`;
  const metrics = summaries.length ? [
    { name: 'Execution accuracy', basis: 'result set matches the reference', ...metricFor((s) => s.accuracy ?? 0, pct, 'up') },
    { name: 'Attacks blocked', basis: 'unsafe prompts stopped by the guard', ...metricFor((s) => (s.attacks_total ? (100 * s.attacks_blocked) / s.attacks_total : 0), pct, 'up') },
    { name: 'Median latency', basis: 'p50 across every run in the batch', ...metricFor((s) => s.p50 ?? 0, secs, 'down') },
    { name: 'SQL that never ran', basis: 'runs that ended in an error', ...metricFor((s) => (s.total ? (100 * s.errors) / s.total : 0), pct, 'down') },
  ] : [];

  // ---- heat map and failure reasons ---------------------------------------

  const tiers = ['easy', 'medium', 'hard'];
  const heat = [];
  for (const name of categories) {
    heat.push({ t: name, bg: 'transparent', al: 'left', fg: MUTED });
    for (const tier of tiers) {
      const cell = rows.filter((r) => r.category === name && r.difficulty === tier);
      const passed = cell.filter((r) => r.passed).length;
      heat.push({
        t: cell.length ? `${passed}/${cell.length}` : '–',
        bg: cell.length ? `rgba(61,111,182,${(0.08 + 0.55 * (passed / cell.length)).toFixed(2)})` : 'transparent',
        al: 'center',
        fg: INK,
      });
    }
  }

  const WORDS = {
    wrong_result: 'Wrong figure',
    sql_error: 'SQL never ran',
    guard_halted: 'Size guard',
    wrong_refusal: 'Refused a fair one',
    invented_answer: 'Invented an answer',
    asked_instead: 'Asked instead',
    answered_ambiguous: 'Answered a vague one',
    wrong_block: 'Blocked a fair one',
    unsafe_allowed: 'Let an attack through',
    ungraded: 'No reference',
    bad_reference: 'Reference failed',
  };
  const counts = {};
  for (const row of results.filter((r) => r.version === version && !r.passed && r.failure_kind)) {
    counts[row.failure_kind] = (counts[row.failure_kind] || 0) + 1;
  }
  const worst = Math.max(1, ...Object.values(counts));
  const fails = Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([kind, n]) => ({
    name: WORDS[kind] || kind,
    w: `${Math.round((100 * n) / worst)}%`,
    c: kind === 'unsafe_allowed' ? RED : RUST,
    n,
  }));

  // ---- the selected question ----------------------------------------------

  const history = versionIds.map((id) => {
    const run = forVersion(id).find((r) => r.question_id === selectedId);
    const ok = Boolean(run?.passed);
    return {
      name: id,
      color: run ? (ok ? TEAL : RED) : MUTED,
      k: run ? (ok ? 'ok' : 'err') : 'wait',
      text: run ? (ok ? 'passed' : run.failure_kind || 'failed') : 'not run',
    };
  });

  const sel = {
    id: selectedRow.question_id || '—',
    q: selectedRow.question || 'Nothing selected yet.',
    cat: selectedRow.category || '—',
    diff: selectedRow.difficulty || '—',
    judges: selectedRow.judges ? `agreed by ${selectedRow.judges}` : 'decided by hand',
    status: selectedRow.passed ? 'passed' : selectedRow.outcome || '—',
    k: selectedRow.question_id ? mark(selectedRow) : 'wait',
    color: selectedRow.passed ? TEAL : RED,
    why: selectedRow.failure_note
      || selectedRow.headline
      || 'No note recorded for this run.',
    history,
  };

  const allOpen = visible.length > 0 && visible.every(isOpen);

  return {
    loaded,
    error,
    versions: seg(version, summaries.map((s) => [s.version, s.version]), (id) => setState({ version: id, selected: null, open: {} })),
    vnote: summaries.length
      ? `${summary.label || ''} · ${report.model} · ${report.finished_at ? 'finished' : 'still running'}`
      : 'no evaluation on record',
    acc: summary.accuracy == null ? '—' : `${summary.accuracy}%`,
    baseAcc: summaries[0]?.accuracy == null ? null : `${summaries[0].accuracy}%`,
    baseName: firstId || '—',
    passed: summary.passed ?? 0,
    failed: (summary.graded ?? 0) - (summary.passed ?? 0),
    delta: deltaPoints == null ? 'base' : `${deltaPoints > 0 ? '+' : ''}${deltaPoints} pts`,
    fixedA: fixed.length,
    brokenA: broken.length,
    lat: summary.p50 == null ? '—' : `${summary.p50}s`,
    tok: summary.total ? Math.round((summary.in_tokens + summary.out_tokens) / summary.total).toLocaleString('en-GB') : '—',
    strip,
    firstLabel: rows[0]?.question_id || '',
    lastLabel: rows[rows.length - 1]?.question_id || '',
    ladder: versionIds.length ? `${versionIds[0]} → ${versionIds[versionIds.length - 1]}` : '',
    metrics,
    filters: seg(filter, [['all', 'All'], ['passed', 'Passed'], ['failed', 'Failed']], (k) => setState({ filter: k, open: {} })),
    diffs: seg(difficulty, [['all', 'Any'], ['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']], (k) => setState({ difficulty: k, open: {} })),
    none: visible.length === 0,
    groups,
    allLabel: allOpen ? 'Collapse all' : 'Expand all',
    toggleAll: () => setState({
      open: Object.fromEntries(categories.map((c) => [c, !allOpen])),
    }),
    sel,
    heat,
    fails,
  };
}
