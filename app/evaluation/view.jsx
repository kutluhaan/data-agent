import { Fragment } from 'react';

export default function EvaluationView({ v }) {
  return (
    <>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center" }}>
        <div style={{ display: "inline-flex", flexWrap: "wrap", gap: "2px", padding: "3px", background: "#f7f7f6", border: "1px solid #e8e6e3", borderRadius: "9px" }}>
          {(v.versions || []).map((s, i_s) => (
            <Fragment key={i_s}>
              <button onClick={s.pick} style={{ minHeight: "24px", padding: "0 9px", borderRadius: "7px", border: "0", background: s.bg, color: s.fg, fontWeight: "500", boxShadow: s.sh }}>{s.name}</button>
            </Fragment>
          ))}
        </div>
        <span style={{ color: "#75645a" }}>{v.vnote}</span>
      </div>
      <section style={{ background: "#ffffff", border: "1px solid #e8e6e3", borderRadius: "10px", boxShadow: "0 1px 2px rgba(70,35,10,0.05)", minWidth: "0", padding: "18px", display: "flex", flexWrap: "wrap", gap: "24px", alignItems: "center" }}>
        <div style={{ flex: "0 1 220px" }}>
          <div style={{ fontSize: "36px", fontWeight: "600", lineHeight: "1" }}>{v.acc}</div>
          <div style={{ color: "#75645a", margin: "4px 0 10px" }}>accuracy</div>
          <div style={{ position: "relative", height: "8px", borderRadius: "4px", background: "#f7f7f6" }}>
            <div style={{ height: "8px", borderRadius: "4px", width: v.acc, background: "#ad5a30" }} />
            {v.baseAcc ? (
              <div title={`${v.baseName}: ${v.baseAcc}`} style={{ position: "absolute", left: v.baseAcc, top: "-3px", width: "2px", height: "14px", background: "#1f1611" }} />
            ) : null}
          </div>
          <div style={{ color: "#75645a", fontSize: "11px", marginTop: "6px" }}>{v.baseAcc ? `Mark = ${v.baseName}, ${v.baseAcc}` : "No baseline yet"}</div>
        </div>
        <div style={{ flex: "1 1 420px", minWidth: "0" }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "28px", marginBottom: "14px" }}>
            <div>
              <div style={{ color: "#75645a", fontSize: "12px" }}>
                <span className="m m-ok" aria-hidden="true" />
                {" Passed"}
              </div>
              <div style={{ fontSize: "17px", fontWeight: "600", color: "#00756a" }}>{v.passed}</div>
            </div>
            <div>
              <div style={{ color: "#75645a", fontSize: "12px" }}>
                <span className="m m-err" aria-hidden="true" />
                {" Failed"}
              </div>
              <div style={{ fontSize: "17px", fontWeight: "600", color: "#b23a48" }}>{v.failed}</div>
            </div>
            <div>
              <div style={{ color: "#75645a", fontSize: "12px" }}>vs Previous Version</div>
              <div style={{ fontSize: "17px", fontWeight: "600", color: "#1f1611" }}>{v.delta}</div>
            </div>
            <div>
              <div style={{ color: "#75645a", fontSize: "12px" }}>{`Fixed since ${v.baseName}`}</div>
              <div style={{ fontSize: "17px", fontWeight: "600", color: "#00756a" }}>{v.fixedA}</div>
            </div>
            <div>
              <div style={{ color: "#75645a", fontSize: "12px" }}>{`Broken since ${v.baseName}`}</div>
              <div style={{ fontSize: "17px", fontWeight: "600", color: "#1f1611" }}>{v.brokenA}</div>
            </div>
            <div>
              <div style={{ color: "#75645a", fontSize: "12px" }}>Median Latency</div>
              <div style={{ fontSize: "17px", fontWeight: "600", color: "#1f1611" }}>{v.lat}</div>
            </div>
            <div>
              <div style={{ color: "#75645a", fontSize: "12px" }}>Tokens / Question</div>
              <div style={{ fontSize: "17px", fontWeight: "600", color: "#1f1611" }}>{v.tok}</div>
            </div>
          </div>
          <div style={{ display: "flex", gap: "2px" }}>
            {(v.strip || []).map((c, i_c) => (
              <Fragment key={i_c}>
                <button onClick={c.pick} title={c.q} aria-label={c.q} style={{ flex: "1", minWidth: "0", height: "28px", border: c.bd, borderRadius: "2px", padding: "0", background: c.bg, outline: c.ol }} />
              </Fragment>
            ))}
          </div>
          <div style={{ color: "#75645a", fontSize: "12px", marginTop: "6px" }}>
            <span style={{ display: "flex", justifyContent: "space-between" }}>
              <span>{v.firstLabel}</span>
              <span>filled = passed · outline = failed</span>
              <span>{v.lastLabel}</span>
            </span>
          </div>
        </div>
      </section>
      <section style={{ background: "#ffffff", border: "1px solid #e8e6e3", borderRadius: "10px", boxShadow: "0 1px 2px rgba(70,35,10,0.05)", minWidth: "0" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px", padding: "8px 12px", borderBottom: "1px solid #e8e6e3", fontWeight: "600" }}>
          <span style={{ marginRight: "auto" }}>Agent Metrics</span>
          <span style={{ color: "#75645a", fontWeight: "500", fontSize: "12px" }}>{v.ladder}</span>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4,minmax(0,1fr))" }}>
          {(v.metrics || []).map((m, i_m) => (
            <Fragment key={i_m}>
              <div style={{ minWidth: "0", padding: "12px 14px", borderRight: "1px solid #e8e6e3", borderBottom: "1px solid #e8e6e3", fontVariantNumeric: "tabular-nums" }}>
                <div style={{ fontWeight: "600", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={m.basis}>{m.name}</div>
                <div style={{ fontSize: "11px", color: "#75645a", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{m.basis}</div>
                <div style={{ display: "flex", alignItems: "baseline", gap: "8px", margin: "6px 0 8px" }}>
                  <span style={{ fontSize: "24px", fontWeight: "600", letterSpacing: "-0.02em" }}>{m.val}</span>
                  <span style={{ fontSize: "12px", fontWeight: "600", color: m.color, whiteSpace: "nowrap" }}>{m.delta}</span>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: `repeat(${(m.bars || []).length || 1},minmax(0,1fr))`, gap: "5px", alignItems: "end", height: "42px", borderBottom: "1px solid #d6d3cf" }}>
                  {(m.bars || []).map((b, i_b) => (
                    <Fragment key={i_b}>
                      <div title={b.tip} style={{ height: b.h, background: b.c, borderRadius: "3px 3px 0 0" }} />
                    </Fragment>
                  ))}
                </div>
                <div style={{ display: "grid", gridTemplateColumns: `repeat(${(m.bars || []).length || 1},minmax(0,1fr))`, gap: "5px", textAlign: "center", fontSize: "10px", color: "#75645a", paddingTop: "3px" }}>
                  {(m.bars || []).map((b, i_t) => (
                    <span key={i_t}>{String(b.tip).split(':')[0]}</span>
                  ))}
                </div>
              </div>
            </Fragment>
          ))}
        </div>
      </section>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", alignItems: "flex-start" }}>
        <section style={{ flex: "999 1 560px", background: "#ffffff", border: "1px solid #e8e6e3", borderRadius: "10px", boxShadow: "0 1px 2px rgba(70,35,10,0.05)", minWidth: "0" }}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px", padding: "8px 12px", borderBottom: "1px solid #e8e6e3", fontWeight: "600" }}>
            <span style={{ marginRight: "auto" }}>Test Set</span>
            <button onClick={v.toggleAll} style={{ border: "0", background: "transparent", padding: "0", color: "#8f4a27", fontSize: "12px", fontWeight: "500" }}>{v.allLabel}</button>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "8px", padding: "8px 12px", borderBottom: "1px solid #e8e6e3" }}>
            <div style={{ display: "inline-flex", flexWrap: "wrap", gap: "2px", padding: "3px", background: "#f7f7f6", border: "1px solid #e8e6e3", borderRadius: "9px" }}>
              {(v.filters || []).map((s, i_s) => (
                <Fragment key={i_s}>
                  <button onClick={s.pick} style={{ minHeight: "24px", padding: "0 9px", borderRadius: "7px", border: "0", background: s.bg, color: s.fg, fontWeight: "500", boxShadow: s.sh }}>{s.name}</button>
                </Fragment>
              ))}
            </div>
            <div style={{ display: "inline-flex", flexWrap: "wrap", gap: "2px", padding: "3px", background: "#f7f7f6", border: "1px solid #e8e6e3", borderRadius: "9px" }}>
              {(v.diffs || []).map((s, i_s) => (
                <Fragment key={i_s}>
                  <button onClick={s.pick} style={{ minHeight: "24px", padding: "0 9px", borderRadius: "7px", border: "0", background: s.bg, color: s.fg, fontWeight: "500", boxShadow: s.sh }}>{s.name}</button>
                </Fragment>
              ))}
            </div>
          </div>
          {v.none ? (
            <>
              <div style={{ padding: "24px", textAlign: "center", color: "#75645a" }}>No Questions Match</div>
            </>
          ) : null}
          {(v.groups || []).map((g, i_g) => (
            <Fragment key={i_g}>
              <button onClick={g.toggle} aria-expanded={g.expanded} style={{ display: "grid", gridTemplateColumns: "14px 96px minmax(0,1fr) 92px", gap: "10px", alignItems: "center", width: "100%", minHeight: "38px", padding: "0 14px", textAlign: "left", border: "0", borderBottom: "1px solid #e8e6e3", background: "#f7f7f6", color: "#1f1611", fontWeight: "600" }}>
                <span style={{ color: "#75645a", fontSize: "11px" }}>{g.chev}</span>
                <span>{g.name}</span>
                <span style={{ display: "block", height: "6px", borderRadius: "3px", background: "#e7b9bf", overflow: "hidden" }}>
                  <span style={{ display: "block", height: "6px", width: g.pct, background: "#009688" }} />
                </span>
                <span style={{ textAlign: "right", fontWeight: "500", color: "#75645a", fontSize: "12px" }}>{g.score}</span>
              </button>
              {g.open ? (
                <>
                  {(g.rows || []).map((r, i_r) => (
                    <Fragment key={i_r}>
                      <button onClick={r.pick} style={{ display: "flex", gap: "10px", alignItems: "center", width: "100%", minHeight: "30px", padding: "0 14px 0 38px", textAlign: "left", border: "0", borderBottom: "1px solid #e8e6e3", background: r.bg, color: "#1f1611" }}>
                        <span className={`m m-${r.nk}`} role="img" aria-label={r.state} />
                        <span style={{ width: "34px", color: "#75645a", fontSize: "12px" }}>{r.id}</span>
                        <span style={{ flex: "1", minWidth: "0" }}>{r.q}</span>
                        <span style={{ fontSize: "12px", color: "#75645a" }}>{r.diff}</span>
                      </button>
                    </Fragment>
                  ))}
                </>
              ) : null}
            </Fragment>
          ))}
        </section>
        <aside style={{ flex: "1 1 330px", background: "#ffffff", border: "1px solid #e8e6e3", borderRadius: "10px", boxShadow: "0 1px 2px rgba(70,35,10,0.05)", minWidth: "0" }}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px", padding: "8px 12px", borderBottom: "1px solid #e8e6e3", fontWeight: "600" }}>
            <span style={{ marginRight: "auto" }}>{"Question "}{v.sel.id}</span>
            <span style={{ color: v.sel.color, fontWeight: "600" }}>
              <span className={`m m-${v.sel.k}`} />
              {" "}{v.sel.status}
            </span>
          </div>
          <div style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "14px" }}>
            <div style={{ fontSize: "16px", fontWeight: "600" }}>{v.sel.q}</div>
            <div style={{ display: "grid", gridTemplateColumns: "100px 1fr", gap: "8px" }}>
              <span style={{ color: "#75645a" }}>Category</span>
              <span>{v.sel.cat}</span>
              <span style={{ color: "#75645a" }}>Difficulty</span>
              <span>{v.sel.diff}</span>
              <span style={{ color: "#75645a" }}>Reference SQL</span>
              <span>{v.sel.judges}</span>
            </div>
            <div style={{ background: "#f7f7f6", borderRadius: "8px", padding: "12px" }}>{v.sel.why}</div>
            <div>
              <div style={{ color: "#75645a", fontSize: "12px", marginBottom: "6px" }}>History by Version</div>
              {(v.sel.history || []).map((h, i_h) => (
                <Fragment key={i_h}>
                  <div style={{ display: "flex", justifyContent: "space-between", padding: "7px 0", borderBottom: "1px solid #e8e6e3" }}>
                    <span>{h.name}</span>
                    <span style={{ color: h.color, fontWeight: "600" }}>
                      <span className={`m m-${h.k}`} />
                      {" "}{h.text}
                    </span>
                  </div>
                </Fragment>
              ))}
            </div>
          </div>
        </aside>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(380px,1fr))", gap: "12px" }}>
        <section style={{ background: "#ffffff", border: "1px solid #e8e6e3", borderRadius: "10px", boxShadow: "0 1px 2px rgba(70,35,10,0.05)", minWidth: "0" }}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px", padding: "8px 12px", borderBottom: "1px solid #e8e6e3", fontWeight: "600" }}>
            <span style={{ marginRight: "auto" }}>Pass Rate: Category × Difficulty</span>
          </div>
          <div style={{ padding: "12px" }}>
            <div style={{ display: "grid", gridTemplateColumns: "96px repeat(3,1fr)", gap: "4px", textAlign: "center" }}>
              <span />
              <span style={{ color: "#75645a" }}>Easy</span>
              <span style={{ color: "#75645a" }}>Medium</span>
              <span style={{ color: "#75645a" }}>Hard</span>
              {(v.heat || []).map((c, i_c) => (
                <Fragment key={i_c}>
                  <span style={{ padding: "9px 0", borderRadius: "6px", background: c.bg, textAlign: c.al, color: c.fg }}>{c.t}</span>
                </Fragment>
              ))}
            </div>
          </div>
        </section>
        <section style={{ background: "#ffffff", border: "1px solid #e8e6e3", borderRadius: "10px", boxShadow: "0 1px 2px rgba(70,35,10,0.05)", minWidth: "0" }}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px", padding: "8px 12px", borderBottom: "1px solid #e8e6e3", fontWeight: "600" }}>
            <span style={{ marginRight: "auto" }}>Failure Reasons</span>
          </div>
          <div style={{ padding: "12px" }}>
            {(v.fails || []).map((f, i_f) => (
              <Fragment key={i_f}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "10px" }}>
                  <span style={{ width: "108px" }}>{f.name}</span>
                  <div style={{ flex: "1", height: "8px", borderRadius: "4px", background: "#f7f7f6" }}>
                    <div style={{ height: "8px", width: f.w, borderRadius: "4px", background: f.c }} />
                  </div>
                  <span style={{ width: "18px", textAlign: "right" }}>{f.n}</span>
                </div>
              </Fragment>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
