import { Fragment } from 'react';
import { color, gap, radius, text, card, pad, code, button, cardHead, truncate } from '../../components/tokens';

// One question, six steps -- shown with a run that actually happened. The timing
// bars are the measured seconds of the selected run, so a repair loop that fired
// twice looks like two attempts and a step that was never reached stays visible
// and greyed, because where a run stopped is the most useful thing on this page.

const INK = color.ink;
const MUTED = color.muted;
const LINE = color.line;
const WASH = color.wash;

const CARD = card;
const CHIP = { ...button.pill, cursor: 'default', display: 'inline-flex', alignItems: 'center', fontSize: '11px', color: MUTED };
const PRE = code;

// The graph, drawn as the boxes it is. Five nodes on the main chain, the exits
// that hang off three of them, and the repair edge that runs backwards from Guard
// and Run to Write SQL. A node the run never reached stays in place and greys out,
// because where a run left the chain is the thing worth seeing.
//
// Laid out on a grid of alternating box and connector columns, so an exit can be
// placed in the same column as the node it leaves from and the vertical line
// between them lands where it should.
const COLUMNS = 'minmax(84px,1fr) 26px minmax(84px,1fr) 26px minmax(84px,1fr) 26px minmax(84px,1fr) 26px minmax(84px,1fr)';

function Arrow({ taken }) {
  const colour = taken ? color.blue : color.line;
  return (
    <div aria-hidden="true" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
      <span style={{ position: 'absolute', left: 0, right: '5px', height: '2px', background: colour }} />
      <span style={{ position: 'absolute', right: '2px', width: 0, height: 0, borderTop: '4px solid transparent', borderBottom: '4px solid transparent', borderLeft: `6px solid ${colour}` }} />
    </div>
  );
}

function Node({ n }) {
  return (
    <div style={{
      border: `1px solid ${n.taken ? n.colour : LINE}`,
      borderRadius: radius.md,
      background: n.taken ? color.surface : WASH,
      padding: pad.tight,
      minWidth: 0,
      opacity: n.taken ? 1 : 0.6,
      display: 'flex', flexDirection: 'column', gap: gap.xs,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: gap.xs }}>
        <span className={`m m-${n.k === 'skip' ? 'wait' : n.k}`} role="img" aria-label={n.k} />
        <b style={{ flex: '1 1 0', minWidth: 0, fontSize: '12px', color: INK, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{n.name}</b>
        {n.tries ? <span style={{ color: color.rust, fontSize: '11px', fontWeight: 600 }}>{n.tries}</span> : null}
      </div>
      <div style={{ color: MUTED, fontSize: '11px', minHeight: '15px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={n.detail}>
        {n.detail}
      </div>
      <div style={{ height: '4px', background: WASH, borderRadius: '2px', overflow: 'hidden' }}>
        <div style={{ width: n.share, height: '100%', background: n.colour }} />
      </div>
      <div style={{ color: MUTED, fontSize: '11px', fontVariantNumeric: 'tabular-nums' }}>{n.time || '—'}</div>
    </div>
  );
}

function Flow({ g }) {
  const exitAt = (column) => g.exits.find((e) => e.column === column);

  return (
    <div style={{ padding: pad.body, overflowX: 'auto' }}>
      <div style={{ minWidth: '560px', display: 'grid', gridTemplateColumns: COLUMNS, rowGap: '0', alignItems: 'stretch' }}>
        {/* main chain: boxes on odd columns, arrows on even ones */}
        {g.main.map((n, i) => (
          <Fragment key={n.id}>
            <div style={{ gridColumn: i * 2 + 1, gridRow: 1, minWidth: 0 }}><Node n={n} /></div>
            {i < g.links.length ? (
              <div style={{ gridColumn: i * 2 + 2, gridRow: 1 }}><Arrow taken={g.links[i].taken} /></div>
            ) : null}
          </Fragment>
        ))}

        {/* the repair edge, running backwards under Write SQL .. Guard and Run */}
        <div style={{ gridColumn: '3 / 6', gridRow: 2, paddingTop: gap.sm }}>
          <div style={{
            borderTop: `2px dashed ${g.repair.taken ? color.rust : LINE}`,
            borderLeft: `2px dashed ${g.repair.taken ? color.rust : LINE}`,
            borderTopLeftRadius: radius.md,
            height: '14px',
            position: 'relative',
          }}>
            <span style={{
              position: 'absolute', left: '8px', top: '-9px', background: color.surface,
              padding: '0 5px', fontSize: '11px',
              color: g.repair.taken ? color.rust : MUTED,
              fontWeight: g.repair.taken ? 600 : 500,
            }}>
              ↰ {g.repair.label}
            </span>
          </div>
        </div>

        {/* exits: same column as the node they leave from, joined by a vertical line */}
        {[1, 3, 5].map((column) => {
          const exit = exitAt(column);
          if (!exit) return null;
          const live = exit.items.some((x) => x.taken);
          return (
            <Fragment key={column}>
              <div style={{ gridColumn: column, gridRow: 3, display: 'flex', justifyContent: 'center' }}>
                <span style={{ width: '2px', height: '16px', background: live ? color.rust : LINE }} />
              </div>
              <div style={{ gridColumn: column, gridRow: 4, display: 'flex', flexDirection: 'column', gap: gap.xs, minWidth: 0 }}>
                {exit.items.map((x) => (
                  <div key={x.name} style={{
                    border: `1px dashed ${x.taken ? color.rust : LINE}`,
                    borderRadius: radius.md,
                    background: x.taken ? color.rustWash : WASH,
                    padding: `${gap.xs} ${gap.sm}`,
                    opacity: x.taken ? 1 : 0.55,
                    minWidth: 0,
                  }}>
                    <b style={{ fontSize: '12px', color: INK }}>{x.name}</b>
                    <div style={{ color: MUTED, fontSize: '11px', overflow: 'hidden', textOverflow: 'ellipsis' }} title={x.note}>{x.note}</div>
                  </div>
                ))}
              </div>
            </Fragment>
          );
        })}
      </div>
      <div style={{ color: MUTED, fontSize: '11px', marginTop: gap.md }}>
        Solid = the path this run took · dashed = an exit it did not need · grey = never reached
      </div>
    </div>
  );
}

export default function PipelineView({ v }) {
  return (
    <>
      <div style={{ display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: gap.lg }}>
        <h1 style={{ margin: 0, ...text.page }}>One Question, Six Steps</h1>
        <span style={{ marginLeft: 'auto', display: 'flex', flexWrap: 'wrap', gap: gap.sm }}>
          <span style={CHIP}>LangGraph</span>
          <span style={CHIP}>PostgreSQL</span>
          <span style={CHIP}>FastAPI</span>
          <span style={CHIP}>Next.js</span>
        </span>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: gap.md, alignItems: 'center' }}>
        <div style={{ display: 'inline-flex', flexWrap: 'wrap', gap: '2px', padding: '3px', background: WASH, border: `1px solid ${LINE}`, borderRadius: radius.md }}>
          {(v.filters || []).map((s, i) => (
            <Fragment key={i}>
              <button onClick={s.pick} style={{ minHeight: '24px', padding: '0 9px', borderRadius: radius.sm, border: 0, background: s.bg, color: s.fg, fontWeight: '500', boxShadow: s.sh }}>{s.name}</button>
            </Fragment>
          ))}
        </div>
        <span style={{ color: MUTED }}>{v.count} runs on record</span>
      </div>

      {v.empty ? (
        <section style={{ ...CARD, padding: '24px', textAlign: 'center', color: MUTED }}>
          No run matches. Ask something on the Chat page and it will appear here.
        </section>
      ) : null}

      {v.run ? (
        <section style={CARD}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', padding: pad.tight, borderBottom: `1px solid ${LINE}` }}>
            <b style={{ marginRight: 'auto', color: INK }}>{v.run.question}</b>
            <span style={{ color: v.run.colour, fontWeight: '600' }}>
              <span className={`m m-${v.run.k}`} />{' '}{v.run.outcome}
            </span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '20px', padding: pad.tight, borderBottom: `1px solid ${LINE}`, color: MUTED, fontVariantNumeric: 'tabular-nums' }}>
            <span>{v.run.version}</span>
            <span>{v.run.when}</span>
            <span>{v.run.total}</span>
            <span>{v.run.rows} rows</span>
            <span>{v.run.attempts} SQL attempt{v.run.attempts === 1 ? '' : 's'}</span>
            <span>{v.run.tokens}</span>
            {v.run.widget ? <span>{v.run.widget}</span> : null}
          </div>

          {v.graph ? <Flow g={v.graph} /> : null}

          {v.run.headline ? (
            <div style={{ borderTop: `1px solid ${LINE}`, padding: pad.tight }}>
              <div style={{ fontSize: '13px', fontWeight: '600', color: INK }}>{v.run.headline}</div>
              {v.run.assumption ? <div style={{ color: MUTED, marginTop: '3px' }}>{v.run.assumption}</div> : null}
            </div>
          ) : null}

          {v.run.note ? (
            <div style={{ borderTop: `1px solid ${LINE}`, padding: pad.tight, color: v.run.passed ? MUTED : color.red }}>
              {v.run.note}
            </div>
          ) : null}

          {v.run.sql ? (
            <div style={{ borderTop: `1px solid ${LINE}`, padding: pad.tight }}>
              <pre style={PRE}>{v.run.sql}</pre>
            </div>
          ) : null}
        </section>
      ) : null}

      <section style={CARD}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: pad.tight, borderBottom: `1px solid ${LINE}`, fontWeight: '600' }}>
          <span style={{ marginRight: 'auto' }}>Recent runs</span>
          <span style={{ color: MUTED, fontWeight: '500', fontSize: '12px' }}>newest first</span>
        </div>
        {(v.list || []).map((r, i) => (
          <Fragment key={i}>
            <button
              onClick={r.pick}
              aria-pressed={r.on ? 'true' : 'false'}
              style={{ display: 'flex', gap: gap.md, alignItems: 'center', width: '100%', minHeight: '30px', padding: '0 14px', textAlign: 'left', border: 0, borderBottom: `1px solid ${LINE}`, background: r.bg, color: INK }}
            >
              <span className={`m m-${r.k === 'skip' ? 'wait' : r.k}`} role="img" aria-label={r.outcome} />
              <span style={{ width: '46px', color: MUTED, fontSize: '12px' }}>{r.qid}</span>
              <span style={{ flex: '1 1 0', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.q}</span>
              <span style={{ color: MUTED, fontSize: '12px' }}>{r.version}</span>
              <span style={{ color: MUTED, fontSize: '12px', fontVariantNumeric: 'tabular-nums', width: '52px', textAlign: 'right' }}>{r.secs}</span>
            </button>
          </Fragment>
        ))}
      </section>
    </>
  );
}
