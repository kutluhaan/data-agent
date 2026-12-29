'use client';

import { Fragment } from 'react';
import { Panel, Notice, Choices, Steps } from '../../components/widgets';
import { color, gap, radius, text, card, pad, code, button, cardHead } from '../../components/tokens';

// Two columns: the board on the left, the conversation on the right.
//
// The board accumulates a panel per answered turn, newest first, and each panel is
// titled with the question that produced it. That title is what makes keeping them
// side by side safe -- a figure read under the wrong heading is the mistake this
// page has to avoid, and the heading here is the question itself.
//
// The thread had one real problem beyond spacing: the question and the answer were
// set at the same weight in the same column, so nothing said who was speaking. They
// are separated now the way chat interfaces separate them -- the question sits
// right, tinted and inset; the reply sits left, plain and full width. The rhythm
// follows from that: 8px inside a turn, 24px between turns, so a turn reads as one
// block instead of four loose lines.

const OUTCOME = {
  answered: { word: 'answered', colour: color.teal, k: 'ok' },
  chat: { word: 'no query needed', colour: color.muted, k: 'ok' },
  blocked: { word: 'blocked', colour: color.red, k: 'err' },
  no_answer: { word: 'declined', colour: color.rust, k: 'wait' },
  clarify: { word: 'asked back', colour: color.rust, k: 'wait' },
  halted: { word: 'stopped', colour: color.rust, k: 'fix' },
  error: { word: 'failed', colour: color.red, k: 'err' },
  running: { word: 'thinking…', colour: color.muted, k: 'wait' },
};

const MARK = { ok: 'm-ok', err: 'm-err', fix: 'm-fix', wait: 'm-wait' };

// ----------------------------------------------------------------- the board

// A panel plus the line of metadata under it. `actions` is whatever belongs in
// the strip above: pin and close for the latest answer, unpin for a kept one.
function Card({ b, label, accent, actions }) {
  return (
    <div
      onMouseEnter={b.focusIt}
      style={{
        display: 'flex', flexDirection: 'column', gap: gap.xs, minWidth: 0,
        outline: `2px solid ${b.focused ? color.rust : 'transparent'}`,
        outlineOffset: '3px',
        borderRadius: radius.lg,
      }}
    >
      {label || actions ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: gap.sm, minWidth: 0 }}>
          {label ? (
            <span style={{ ...text.meta, color: accent || color.muted, fontWeight: 600, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
              {label}
            </span>
          ) : null}
          <span style={{ flex: '1 1 0' }} />
          {actions}
        </div>
      ) : null}

      <Panel panel={{ ...b.panel, title: b.question }} open={b.sqlOpen} onToggle={b.toggleSql} />

      <div style={{ ...text.meta, paddingLeft: gap.xs }}>
        {b.version}
        {b.seconds !== null ? ` · ${b.seconds}s` : ''}
        {b.running ? ' · still running' : ''}
      </div>
    </div>
  );
}

function Board({ v }) {
  const welcome = v.nothingShown && v.empty;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: gap.xl, minWidth: 0 }}>
      {welcome ? (
        <section style={{ ...card, padding: pad.roomy, display: 'flex', flexDirection: 'column', gap: gap.md }}>
          <div style={text.page}>Ask the warehouse something</div>
          <div style={{ ...text.body, maxWidth: '58ch' }}>
            The agent writes the SQL itself, runs it read-only, and picks the chart in
            code rather than letting the model draw one. The answer appears here; keep
            the ones worth comparing by pinning them to the dashboard below.
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: gap.sm }}>
            {v.examples.map((example) => (
              <button
                key={example}
                onClick={() => v.useExample(example)}
                disabled={v.running}
                style={{ ...button.pill, ...(v.running ? button.disabled : null), borderRadius: radius.pill }}
              >
                {example}
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {/* the answer to the question just asked: one panel, and it is replaced
          rather than added to, so there is never a question about which panel
          answers what was last typed */}
      {v.latest ? (
        <Card
          b={v.latest}
          label="Latest answer"
          accent={color.rust}
          actions={(
            <>
              <button onClick={v.latest.pin} style={{ ...button.quiet, ...text.meta, flex: 'none' }}>
                Pin to dashboard
              </button>
              <button
                onClick={v.latest.dismiss}
                aria-label="Close this answer"
                title="Close. The turn stays in the conversation."
                style={{ ...button.quiet, ...text.meta, flex: 'none', padding: `${gap.xs} ${gap.sm}` }}
              >
                ✕
              </button>
            </>
          )}
        />
      ) : null}

      {/* what was deliberately kept */}
      {v.board.length ? (
        <section style={{ display: 'flex', flexDirection: 'column', gap: gap.md, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: gap.sm, borderBottom: `1px solid ${color.line}`, paddingBottom: gap.xs }}>
            <span style={text.title}>Dashboard</span>
            <span style={text.meta}>
              {v.pinnedCount} pinned{v.pinnedCount === 1 ? ' panel' : ' panels'}
            </span>
            <span style={{ flex: '1 1 0' }} />
            <button onClick={v.clearBoard} style={button.link}>Unpin all</button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(300px,1fr))', gap: gap.lg, alignItems: 'start' }}>
            {v.board.map((b) => (
              <Fragment key={b.id}>
                <Card
                  b={b}
                  actions={(
                    <button onClick={b.unpin} style={{ ...button.quiet, ...text.meta, flex: 'none' }}>
                      Unpin
                    </button>
                  )}
                />
              </Fragment>
            ))}
          </div>
        </section>
      ) : null}

      {v.nothingShown && !v.empty ? (
        <section style={{ ...card, padding: pad.body, ...text.meta }}>
          Nothing on the board. Every answer is still in the conversation on the
          right, with its figures and its SQL; pin one to keep it here.
        </section>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------- the conversation

function Turn({ t }) {
  const meta = OUTCOME[t.outcome] || { word: t.outcome, colour: color.muted, k: 'wait' };
  const said = t.reply || t.result?.headline;

  return (
    <article onMouseEnter={t.focus} style={{ display: 'flex', flexDirection: 'column', gap: gap.sm, minWidth: 0 }}>
      {/* the question: right, tinted, inset -- the user's own voice */}
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <div style={{
          maxWidth: '88%',
          background: t.focused ? color.rust : color.rustWash,
          color: t.focused ? color.surface : color.ink,
          border: `1px solid ${t.focused ? color.rust : color.line}`,
          borderRadius: `${radius.lg} ${radius.lg} ${radius.sm} ${radius.lg}`,
          padding: `${gap.sm} ${gap.md}`,
          fontSize: '13px',
          lineHeight: 1.5,
          fontWeight: 500,
        }}>
          {t.question}
        </div>
      </div>

      {/* the answer: left, plain, full width */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: gap.sm, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: gap.xs }}>
          <span className={`m ${MARK[meta.k]}`} role="img" aria-label={meta.word} />
          <span style={{ ...text.meta, color: meta.colour, fontWeight: 600 }}>{meta.word}</span>
          {t.seconds !== null ? <span style={text.metaNum}>· {t.seconds}s</span> : null}
          <span style={{ ...text.meta, marginLeft: 'auto' }}>{t.version}</span>
        </div>

        {said ? <div style={text.bodyInk}>{said}</div> : null}
        {t.result?.assumption ? <div style={text.meta}>{t.result.assumption}</div> : null}

        {t.clarify ? (
          <Choices question={t.clarify.question} choices={t.clarify.choices} onPick={t.pickChoice} />
        ) : null}

        {t.notice ? <Notice kind={t.notice.kind} reason={t.notice.reason} /> : null}

        {t.running && !said && !t.notice && !t.clarify ? (
          <div style={text.meta}>Writing SQL and running it…</div>
        ) : null}

        {t.result?.warnings?.length ? (
          <ul style={{ margin: 0, paddingLeft: gap.lg, ...text.meta, color: color.rust }}>
            {t.result.warnings.map((w, i) => <li key={i}>{w}</li>)}
          </ul>
        ) : null}

        <div>
          <button onClick={t.toggleTrace} aria-expanded={t.traceOpen ? 'true' : 'false'} style={button.link}>
            {t.traceOpen ? 'Hide the trace' : `Trace · ${t.steps.length} step${t.steps.length === 1 ? '' : 's'}`}
          </button>
          {t.traceOpen ? (
            <div style={{ marginTop: gap.sm }}>
              <Steps steps={t.steps} running={t.running} />
            </div>
          ) : null}
        </div>

        {t.result && !t.panel && t.result.sql ? <pre style={code}>{t.result.sql}</pre> : null}
      </div>
    </article>
  );
}

// ------------------------------------------------------------------- the page

export default function ChatwithAgentView({ v }) {
  return (
    <>
      {v.error ? (
        <div style={{ ...card, background: color.redWash, borderLeft: `3px solid ${color.red}`, padding: pad.body, ...text.body }}>
          {v.error}
        </div>
      ) : null}

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: gap.lg }}>
        {/* left: the dashboard */}
        <div style={{ flex: '999 1 480px', minWidth: 0 }}>
          <Board v={v} />
        </div>

        {/* right: the conversation, scrolling under a pinned composer */}
        <aside
          style={{
            ...card,
            flex: '1 1 340px',
            minWidth: '300px',
            position: 'sticky',
            // 69px is what the frame takes above main: a 40px breadcrumb bar, its
            // 1px border, and main's 14px of padding top and bottom. `height`
            // rather than `maxHeight`, so the column fills the page instead of
            // shrinking to its content and leaving the composer floating.
            top: '14px',
            height: 'calc(100vh - 69px)',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <div style={cardHead}>
            <span style={{ ...text.strong, flex: '1 1 0' }}>Conversation</span>
            {v.canClear ? (
              <button type="button" onClick={v.clear} style={button.link}>Clear</button>
            ) : null}
          </div>

          {/* minHeight:0 is what lets a flex child actually scroll: without it the
              item refuses to shrink below its content and the composer gets pushed
              out of the bottom of the column on a short viewport. 24px between
              turns against 8px inside one is what makes a turn read as a block. */}
          <div style={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto', padding: pad.body, display: 'flex', flexDirection: 'column', gap: gap.xl }}>
            {v.empty ? (
              <div style={text.meta}>
                Nothing asked yet. A follow-up carries the last five turns, so
                &ldquo;and 2011?&rdquo; resolves against what you just asked.
              </div>
            ) : null}
            {v.thread.map((t) => (
              <Fragment key={t.id}>
                <Turn t={t} />
              </Fragment>
            ))}
          </div>

          {v.followUps.length ? (
            <div style={{ borderTop: `1px solid ${color.line}`, padding: pad.tight, display: 'flex', flexWrap: 'wrap', gap: gap.xs }}>
              {v.followUps.map((example) => (
                <button
                  key={example}
                  onClick={() => v.useExample(example)}
                  disabled={v.running}
                  style={{ ...button.pill, fontSize: '11px', padding: `2px ${gap.sm}`, ...(v.running ? button.disabled : null) }}
                >
                  {example}
                </button>
              ))}
            </div>
          ) : null}

          <form
            onSubmit={(e) => { e.preventDefault(); v.submit(); }}
            style={{
              borderTop: `1px solid ${color.line}`,
              padding: pad.body,
              background: color.wash,
              borderRadius: `0 0 ${radius.lg} ${radius.lg}`,
              display: 'flex',
              flexDirection: 'column',
              gap: gap.sm,
            }}
          >
            <input
              value={v.question}
              onChange={(e) => v.setQuestion(e.target.value)}
              placeholder={v.empty ? 'Ask the warehouse a question' : 'Ask a follow-up'}
              aria-label="Question"
              style={{
                border: `1px solid ${color.line}`, borderRadius: radius.md,
                padding: `${gap.sm} ${gap.md}`, color: color.ink, background: color.surface,
                outlineColor: color.rust, minWidth: 0, fontSize: '13px',
              }}
            />
            <div style={{ display: 'flex', gap: gap.sm, alignItems: 'center' }}>
              <select
                value={v.version}
                onChange={(e) => v.setVersion(e.target.value)}
                aria-label="Agent version"
                style={{
                  flex: '1 1 0', minWidth: 0, border: `1px solid ${color.line}`,
                  borderRadius: radius.md, padding: `${gap.xs} ${gap.sm}`,
                  background: color.surface, color: color.body,
                }}
              >
                {v.versions.map((ver) => (
                  <option key={ver.id} value={ver.id}>{ver.id} · {ver.label}</option>
                ))}
              </select>
              <button
                type="submit"
                disabled={!v.canAsk}
                style={{
                  ...button.primary,
                  ...(v.canAsk ? null : button.disabled),
                  flex: 'none',
                  padding: `${gap.sm} ${gap.lg}`,
                  borderRadius: radius.md,
                }}
              >
                {v.askLabel}
              </button>
            </div>
            <div style={text.meta}>{v.carried}</div>
          </form>
        </aside>
      </div>
    </>
  );
}
