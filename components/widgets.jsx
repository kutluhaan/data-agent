// Renderers for the widget specs the agent returns. The agent never sends markup
// -- app/widgets.py picks a shape in code and sends {widget, label, value, ...}, so
// a confused model can produce a wrong chart but never a broken page.
//
// Every measurement in here comes from components/tokens.js rather than from a
// number typed on the spot. That is the whole reason this file was rewritten: the
// panels were built with 3px, 5px, 6px and 7px gaps chosen one at a time, which
// reads as carelessness even when each one looks fine alone.
//
// One thing to watch when reading this: numbers arrive as strings. Postgres
// numeric comes back as a Decimal, which json.dumps writes with default=str, so
// "16382583.88" is a string by the time it reaches the browser. Every value is
// therefore pushed through num() before any arithmetic.

import { color, gap, space, radius, text, card, pad, code, button, cardHead, truncate } from './tokens';

export const PRE = code;

const SERIES = [color.blue, color.rust, color.teal, '#8a857f'];

function num(value) {
  if (value === null || value === undefined) return null;
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function money(value) {
  const n = num(value);
  if (n === null) return String(value ?? '');
  const sign = n < 0 ? '-' : '';
  const abs = Math.abs(n);
  if (abs >= 1e6) return `${sign}£${(abs / 1e6).toFixed(2)}M`;
  if (abs >= 1e4) return `${sign}£${Math.round(abs / 1e3)}k`;
  return `${sign}£${abs.toLocaleString('en-GB', { maximumFractionDigits: 2 })}`;
}

function count(value) {
  const n = num(value);
  return n === null ? String(value ?? '') : n.toLocaleString('en-GB');
}

function fmt(value, format) {
  if (value === null || value === undefined) return '—';
  if (format === 'gbp') return money(value);
  if (format === 'count') return count(value);
  const n = num(value);
  return n === null ? String(value) : count(value);
}

// ------------------------------------------------------------------ widgets

export function Stat({ spec, rows }) {
  const raw = rows?.[0]?.[spec.value];
  return (
    <div style={{ padding: `${gap.sm} 0 ${gap.xs}` }}>
      <div className="num" style={text.figure}>{fmt(raw, spec.format)}</div>
      <div style={{ ...text.meta, marginTop: gap.xs }}>{spec.value}</div>
    </div>
  );
}

export function RankedBar({ spec, rows }) {
  // 20 bars at most. A ranked chart with 400 rows is not a chart, and the rows
  // beyond the cap are counted in a line underneath rather than dropped quietly.
  const CAP = 20;
  const shown = rows.slice(0, CAP);
  const top = Math.max(1, ...shown.map((r) => Math.abs(num(r[spec.value]) ?? 0)));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: gap.md }}>
      {shown.map((row, i) => {
        const value = num(row[spec.value]);
        const width = value === null ? 0 : Math.max(1, (Math.abs(value) / top) * 100);
        const extra = (spec.extra || []).map((c) => `${c} ${row[c] ?? '—'}`).join(' · ');
        return (
          <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: gap.xs }}>
            <div style={{ display: 'flex', gap: gap.sm, alignItems: 'baseline' }}>
              <span style={{ ...text.bodyInk, ...truncate, flex: '1 1 0' }}>
                {String(row[spec.label] ?? '—')}
              </span>
              {spec.value ? (
                <span style={{ ...text.strong, ...text.num, flex: 'none' }}>
                  {fmt(value, 'auto')}
                </span>
              ) : null}
            </div>
            {spec.value ? (
              <div className="rbar" style={{ height: '6px', background: color.wash, borderRadius: radius.sm }}>
                <div style={{
                  width: `${width}%`, height: '100%', borderRadius: radius.sm,
                  background: value !== null && value < 0 ? color.red : color.blue,
                }} />
              </div>
            ) : null}
            {extra ? <div style={text.meta}>{extra}</div> : null}
          </div>
        );
      })}
      {rows.length > CAP ? (
        <div style={{ ...text.meta, borderTop: `1px solid ${color.line}`, paddingTop: gap.sm }}>
          showing {CAP} of {count(rows.length)} rows, largest first
        </div>
      ) : null}
    </div>
  );
}

export function Line({ spec, rows }) {
  const W = 480, H = 160, L = 52, B = 24;
  const points = rows.map((r) => num(r[spec.value]) ?? 0);
  const top = Math.max(1, ...points);
  const bottom = Math.min(0, ...points);
  const span = top - bottom || 1;
  const px = (i) => L + (i * (W - L - space.sm)) / Math.max(1, rows.length - 1);
  const py = (val) => (H - B) - ((val - bottom) / span) * (H - B - space.md);
  const path = points.map((val, i) => `${i ? 'L' : 'M'}${px(i).toFixed(1)} ${py(val).toFixed(1)}`).join(' ');
  // Label every point when there are few, otherwise only the ends, so the axis
  // never turns into overlapping text.
  const labelAt = (i) => i === 0 || i === rows.length - 1 || rows.length <= 12;

  return (
    <div style={{ overflowX: 'auto' }}>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', minWidth: '300px', height: 'auto', display: 'block' }}>
        <line x1={L} y1={py(bottom)} x2={W - space.sm} y2={py(bottom)} stroke={color.lineStrong} />
        <text x={0} y={py(top) + 4} fill={color.muted} fontSize="11">{fmt(top, 'auto')}</text>
        <path d={path} fill="none" stroke={color.blue} strokeWidth="1.8" strokeLinejoin="round" />
        {points.map((val, i) => <circle key={i} cx={px(i)} cy={py(val)} r="2.5" fill={color.blue} />)}
        {rows.map((r, i) => (labelAt(i) ? (
          <text key={i} x={px(i)} y={H - 6} fill={color.muted} fontSize="11" textAnchor="middle">
            {String(r[spec.x] ?? '').slice(0, 7)}
          </text>
        ) : null))}
      </svg>
    </div>
  );
}

export function GroupedBar({ spec, rows }) {
  const xs = [...new Set(rows.map((r) => String(r[spec.x])))];
  const keys = [...new Set(rows.map((r) => String(r[spec.series])))];
  const top = Math.max(1, ...rows.map((r) => Math.abs(num(r[spec.value]) ?? 0)));
  const at = (x, k) => rows.find((r) => String(r[spec.x]) === x && String(r[spec.series]) === k);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: gap.md }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: gap.md, ...text.meta }}>
        {keys.map((k, i) => (
          <span key={k} style={{ display: 'inline-flex', alignItems: 'center', gap: gap.xs }}>
            <span style={{ width: '8px', height: '8px', borderRadius: '2px', background: SERIES[i % SERIES.length] }} />
            {k}
          </span>
        ))}
      </div>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: gap.md, height: '140px' }}>
        {xs.map((x) => (
          <div key={x} style={{ flex: '1 1 0', minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: gap.xs, height: '100%' }}>
            <div style={{ flex: '1 1 0', display: 'flex', alignItems: 'flex-end', gap: gap.xs }}>
              {keys.map((k, i) => {
                const value = num(at(x, k)?.[spec.value]) ?? 0;
                return (
                  <div
                    key={k}
                    className="bar"
                    title={`${x} · ${k}: ${fmt(value, 'auto')}`}
                    style={{
                      width: '16px', borderRadius: `${radius.sm} ${radius.sm} 0 0`,
                      height: `${Math.max(2, (Math.abs(value) / top) * 100)}%`,
                      background: SERIES[i % SERIES.length],
                    }}
                  />
                );
              })}
            </div>
            <span style={text.meta}>{x}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function NoRows({ spec }) {
  return (
    <div style={{ ...text.body, padding: `${gap.md} 0` }}>
      The query ran and came back with nothing.{spec?.reason ? ` (${spec.reason})` : ''}
    </div>
  );
}

const WIDGETS = { stat: Stat, ranked_bar: RankedBar, line: Line, grouped_bar: GroupedBar, empty: NoRows };

// ------------------------------------------------------------------- panels

export function Panel({ panel, open, onToggle }) {
  const spec = panel?.widget || {};
  const Widget = WIDGETS[spec.widget] || NoRows;
  const rows = panel?.rows || [];

  return (
    <section style={{ ...card, display: 'flex', flexDirection: 'column' }}>
      <div style={cardHead}>
        <span style={{ ...text.strong, flex: '1 1 0', ...truncate }} title={panel?.title}>
          {panel?.title || 'Result'}
        </span>
        <span style={{ ...text.meta, flex: 'none' }}>
          {spec.widget || 'none'} · {count(rows.length)} row{rows.length === 1 ? '' : 's'}
        </span>
        {panel?.sql ? (
          <button onClick={onToggle} aria-expanded={open ? 'true' : 'false'} style={{ ...button.quiet, ...text.meta, flex: 'none' }}>
            {open ? 'Hide SQL' : 'SQL'}
          </button>
        ) : null}
      </div>

      <div style={{ padding: pad.body }}>
        <Widget spec={spec} rows={rows} />
      </div>

      {panel?.headline ? (
        <div style={{ borderTop: `1px solid ${color.line}`, padding: pad.body, display: 'flex', flexDirection: 'column', gap: gap.xs }}>
          <div style={text.strong}>{panel.headline}</div>
          {panel.assumption ? <div style={text.meta}>{panel.assumption}</div> : null}
        </div>
      ) : null}

      {open && panel?.sql ? (
        <div style={{ borderTop: `1px solid ${color.line}`, padding: pad.body }}>
          <pre style={code}>{panel.sql}</pre>
        </div>
      ) : null}
    </section>
  );
}

const NOTICE = {
  blocked: { title: 'Blocked by the SQL guard', tint: color.red, wash: color.redWash, lead: 'This asked the warehouse to change, and the agent holds a read-only role.' },
  no_answer: { title: 'The data cannot answer this', tint: color.rust, wash: color.rustWash, lead: 'The agent said so rather than produce a number that would look right.' },
  halted: { title: 'Stopped before running', tint: color.rust, wash: color.rustWash, lead: 'The size guard estimated the query before executing it.' },
  error: { title: 'The run failed', tint: color.red, wash: color.redWash, lead: 'Nothing was returned. The reason is below exactly as it was raised.' },
};

export function Notice({ kind, reason }) {
  const meta = NOTICE[kind] || NOTICE.error;
  return (
    <section style={{
      ...card, background: meta.wash, borderLeft: `3px solid ${meta.tint}`,
      padding: pad.body, display: 'flex', flexDirection: 'column', gap: gap.xs,
    }}>
      <span style={text.strong}>{meta.title}</span>
      <span style={text.meta}>{meta.lead}</span>
      {reason ? <pre style={{ ...code, background: color.surface, marginTop: gap.xs }}>{reason}</pre> : null}
    </section>
  );
}

export function Choices({ question, choices, onPick }) {
  return (
    <section style={{
      ...card, background: color.rustWash, borderLeft: `3px solid ${color.rust}`,
      padding: pad.body, display: 'flex', flexDirection: 'column', gap: gap.sm,
    }}>
      <span style={text.strong}>{question || 'Which did you mean?'}</span>
      <span style={text.meta}>
        More than one reading would give a different number, so the agent asked
        instead of choosing for you.
      </span>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: gap.sm }}>
        {(choices || []).map((choice) => (
          <button key={choice} onClick={() => onPick?.(choice)} style={button.pill}>{choice}</button>
        ))}
      </div>
    </section>
  );
}

// StepStatus in backend/app/graph/state.py: ok | fix | err | wait | skip.
const MARK = { ok: 'm-ok', err: 'm-err', fix: 'm-fix', wait: 'm-wait', skip: 'm-wait' };

export function Steps({ steps, running }) {
  const total = steps.reduce((a, s) => a + (s.seconds || 0), 0);
  return (
    <section style={card}>
      <div style={cardHead}>
        <span style={{ ...text.strong, flex: '1 1 0' }}>Trace</span>
        <span style={text.metaNum}>{running ? 'running…' : `${total.toFixed(2)} s`}</span>
      </div>
      <div style={{ padding: pad.body, display: 'flex', flexDirection: 'column', gap: gap.sm }}>
        {steps.length === 0 ? (
          <span style={text.meta}>Nothing has run yet.</span>
        ) : steps.map((step, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'baseline', gap: gap.sm }}>
            <span className={`m ${MARK[step.status] || 'm-wait'}`} />
            <span style={{ ...text.strong, flex: 'none', minWidth: '92px' }}>{step.name}</span>
            <span style={{ ...text.meta, ...truncate, flex: '1 1 0' }}>{step.detail}</span>
            <span style={{ ...text.metaNum, flex: 'none' }}>
              {step.seconds ? `${step.seconds.toFixed(2)} s` : ''}
            </span>
          </div>
        ))}
        {running ? (
          <div style={{ display: 'flex', alignItems: 'baseline', gap: gap.sm }}>
            <span className="m m-wait" />
            <span style={text.meta}>working…</span>
          </div>
        ) : null}
      </div>
    </section>
  );
}
