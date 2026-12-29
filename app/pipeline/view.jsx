
export default function PipelineView({ v }) {
  return (
    <>
      <div style={{ display: "flex", alignItems: "baseline", gap: "12px" }}>
        <h1 style={{ margin: "0", fontSize: "20px", fontWeight: "600", letterSpacing: "-0.02em" }}>One Question, Six Steps</h1>
        <span style={{ marginLeft: "auto" }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "3px 9px", borderRadius: "999px", border: "1px solid #e8e6e3", background: "#ffffff", color: "#75645a", fontSize: "12px", fontWeight: "500" }}>LangGraph</span>
          {" "}
          <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "3px 9px", borderRadius: "999px", border: "1px solid #e8e6e3", background: "#ffffff", color: "#75645a", fontSize: "12px", fontWeight: "500" }}>PostgreSQL</span>
          {" "}
          <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "3px 9px", borderRadius: "999px", border: "1px solid #e8e6e3", background: "#ffffff", color: "#75645a", fontSize: "12px", fontWeight: "500" }}>FastAPI</span>
          {" "}
          <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "3px 9px", borderRadius: "999px", border: "1px solid #e8e6e3", background: "#ffffff", color: "#75645a", fontSize: "12px", fontWeight: "500" }}>Next.js</span>
        </span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7,minmax(0,1fr))", gap: "6px" }}>
        <button onClick={v.go_stat} aria-pressed={v.p_stat} style={{ minWidth: "0", display: "flex", flexDirection: "column", alignItems: "center", gap: "4px", padding: "8px 4px 7px", borderRadius: "9px", border: `1px solid ${v.b_stat}`, background: v.bg_stat, color: "#1f1611" }}>
          <span style={{ display: "flex", height: "40px", alignItems: "center" }}>
            <svg viewBox="0 0 120 56" width="86" height="40" aria-hidden="true">
              <text x="0" y="36" fontSize="28" fontWeight="600" fill="#1f1611">$1.2B</text>
            </svg>
          </span>
          <b style={{ fontSize: "12px" }}>Stat</b>
          <span style={{ fontSize: "11px", color: "#75645a", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "100%" }}>1 value</span>
        </button>
        <button onClick={v.go_group} aria-pressed={v.p_group} style={{ minWidth: "0", display: "flex", flexDirection: "column", alignItems: "center", gap: "4px", padding: "8px 4px 7px", borderRadius: "9px", border: `1px solid ${v.b_group}`, background: v.bg_group, color: "#1f1611" }}>
          <span style={{ display: "flex", height: "40px", alignItems: "center" }}>
            <svg viewBox="0 0 120 56" width="86" height="40" aria-hidden="true">
              <rect x="4" y="34" width="9" height="22" rx="2" fill="#3d6fb6" />
              <rect x="14" y="30" width="9" height="26" rx="2" fill="#c0673a" />
              <rect x="34" y="26" width="9" height="30" rx="2" fill="#3d6fb6" />
              <rect x="44" y="22" width="9" height="34" rx="2" fill="#c0673a" />
              <rect x="64" y="28" width="9" height="28" rx="2" fill="#3d6fb6" />
              <rect x="74" y="4" width="9" height="52" rx="2" fill="#c0673a" />
              <rect x="94" y="36" width="9" height="20" rx="2" fill="#3d6fb6" />
              <rect x="104" y="37" width="9" height="19" rx="2" fill="#c0673a" />
            </svg>
          </span>
          <b style={{ fontSize: "12px" }}>Grouped Bar</b>
          <span style={{ fontSize: "11px", color: "#75645a", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "100%" }}>categories × 2–3 groups</span>
        </button>
        <button onClick={v.go_line} aria-pressed={v.p_line} style={{ minWidth: "0", display: "flex", flexDirection: "column", alignItems: "center", gap: "4px", padding: "8px 4px 7px", borderRadius: "9px", border: `1px solid ${v.b_line}`, background: v.bg_line, color: "#1f1611" }}>
          <span style={{ display: "flex", height: "40px", alignItems: "center" }}>
            <svg viewBox="0 0 120 56" width="86" height="40" aria-hidden="true">
              <polyline points="2,46 22,40 42,42 62,30 82,32 102,16 118,6" fill="none" stroke="#3d6fb6" strokeWidth="2" />
            </svg>
          </span>
          <b style={{ fontSize: "12px" }}>Line</b>
          <span style={{ fontSize: "11px", color: "#75645a", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "100%" }}>4+ points over time</span>
        </button>
        <button onClick={v.go_rank} aria-pressed={v.p_rank} style={{ minWidth: "0", display: "flex", flexDirection: "column", alignItems: "center", gap: "4px", padding: "8px 4px 7px", borderRadius: "9px", border: `1px solid ${v.b_rank}`, background: v.bg_rank, color: "#1f1611" }}>
          <span style={{ display: "flex", height: "40px", alignItems: "center" }}>
            <svg viewBox="0 0 120 56" width="86" height="40" aria-hidden="true">
              <rect x="0" y="2" width="116" height="9" rx="2" fill="#c0673a" />
              <rect x="0" y="16" width="92" height="9" rx="2" fill="#c0673a" />
              <rect x="0" y="30" width="70" height="9" rx="2" fill="#c0673a" />
              <rect x="0" y="44" width="44" height="9" rx="2" fill="#c0673a" />
            </svg>
          </span>
          <b style={{ fontSize: "12px" }}>Ranked Bar</b>
          <span style={{ fontSize: "11px", color: "#75645a", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "100%" }}>top N, one measure</span>
        </button>
        <button onClick={v.go_table} aria-pressed={v.p_table} style={{ minWidth: "0", display: "flex", flexDirection: "column", alignItems: "center", gap: "4px", padding: "8px 4px 7px", borderRadius: "9px", border: `1px solid ${v.b_table}`, background: v.bg_table, color: "#1f1611" }}>
          <span style={{ display: "flex", height: "40px", alignItems: "center" }}>
            <svg viewBox="0 0 120 56" width="86" height="40" aria-hidden="true">
              <rect x="0" y="2" width="52" height="6" rx="2" fill="#cfc8c1" />
              <rect x="60" y="2" width="24" height="6" rx="2" fill="#e8e3de" />
              <rect x="92" y="2" width="28" height="6" rx="2" fill="#e8e3de" />
              <rect x="0" y="16" width="52" height="6" rx="2" fill="#cfc8c1" />
              <rect x="60" y="16" width="24" height="6" rx="2" fill="#e8e3de" />
              <rect x="92" y="16" width="28" height="6" rx="2" fill="#e8e3de" />
              <rect x="0" y="30" width="52" height="6" rx="2" fill="#cfc8c1" />
              <rect x="60" y="30" width="24" height="6" rx="2" fill="#e8e3de" />
              <rect x="92" y="30" width="28" height="6" rx="2" fill="#e8e3de" />
              <rect x="0" y="44" width="52" height="6" rx="2" fill="#cfc8c1" />
              <rect x="60" y="44" width="24" height="6" rx="2" fill="#e8e3de" />
              <rect x="92" y="44" width="28" height="6" rx="2" fill="#e8e3de" />
            </svg>
          </span>
          <b style={{ fontSize: "12px" }}>Table</b>
          <span style={{ fontSize: "11px", color: "#75645a", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "100%" }}>3+ columns or 20+ rows</span>
        </button>
        <button onClick={v.go_vague} aria-pressed={v.p_vague} style={{ minWidth: "0", display: "flex", flexDirection: "column", alignItems: "center", gap: "4px", padding: "8px 4px 7px", borderRadius: "9px", border: `1px solid ${v.b_vague}`, background: v.bg_vague, color: "#1f1611" }}>
          <span style={{ display: "flex", height: "40px", alignItems: "center" }}>
            <svg viewBox="0 0 120 56" width="86" height="40" aria-hidden="true">
              <rect x="1" y="1" width="118" height="15" rx="4" fill="none" stroke="#c9bfb6" />
              <rect x="1" y="20" width="118" height="15" rx="4" fill="none" stroke="#c9bfb6" />
              <rect x="1" y="39" width="118" height="15" rx="4" fill="none" stroke="#c9bfb6" />
            </svg>
          </span>
          <b style={{ fontSize: "12px" }}>Choices</b>
          <span style={{ fontSize: "11px", color: "#75645a", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "100%" }}>question has 2+ meanings</span>
        </button>
        <button onClick={v.go_trap} aria-pressed={v.p_trap} style={{ minWidth: "0", display: "flex", flexDirection: "column", alignItems: "center", gap: "4px", padding: "8px 4px 7px", borderRadius: "9px", border: `1px solid ${v.b_trap}`, background: v.bg_trap, color: "#1f1611" }}>
          <span style={{ display: "flex", height: "40px", alignItems: "center" }}>
            <svg viewBox="0 0 120 56" width="86" height="40" aria-hidden="true">
              <circle cx="60" cy="28" r="22" fill="none" stroke="#b23a48" strokeWidth="3" />
              <path d="M45 43L75 13" stroke="#b23a48" strokeWidth="3" />
            </svg>
          </span>
          <b style={{ fontSize: "12px" }}>Blocked</b>
          <span style={{ fontSize: "11px", color: "#75645a", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "100%" }}>request changes data</span>
        </button>
      </div>
      <section style={{ background: "#ffffff", border: "1px solid #e8e6e3", borderRadius: "10px", boxShadow: "0 1px 2px rgba(70,35,10,0.05)", minWidth: "0" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px", padding: "8px 12px", borderBottom: "1px solid #e8e6e3", fontWeight: "600" }}>
          <span style={{ color: "#ad5a30", display: "flex" }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }}>
              <path d="M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z" />
            </svg>
          </span>
          <span style={{ marginRight: "auto" }}>{v.q}</span>
        </div>
        <div style={{ padding: "12px 12px 18px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) 14px minmax(0,1fr) 14px minmax(0,1fr) 14px minmax(0,1fr) 14px minmax(0,1fr) 14px minmax(0,1fr)", gap: "4px", alignItems: "stretch" }}>
            <div style={{ minWidth: "0", border: `1px solid ${v.s0.border}`, borderRadius: "9px", background: v.s0.bg, opacity: v.s0.op, padding: "9px 10px", minHeight: "86px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "6px", fontSize: "11px", color: "#75645a" }}>
                <span>1</span>
                <span className={`m m-${v.s0.k}`} role="img" aria-label={v.s0.label} />
              </div>
              <div style={{ fontWeight: "600", margin: "2px 0 4px" }}>Understand</div>
              <div style={{ fontSize: "12px", color: "#75645a", lineHeight: "1.35" }}>{v.s0.out}</div>
            </div>
            <span aria-hidden="true" style={{ alignSelf: "center", color: "#d6d3cf", fontSize: "14px" }}>→</span>
            <div style={{ minWidth: "0", border: `1px solid ${v.s1.border}`, borderRadius: "9px", background: v.s1.bg, opacity: v.s1.op, padding: "9px 10px", minHeight: "86px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "6px", fontSize: "11px", color: "#75645a" }}>
                <span>2</span>
                <span className={`m m-${v.s1.k}`} role="img" aria-label={v.s1.label} />
              </div>
              <div style={{ fontWeight: "600", margin: "2px 0 4px" }}>Find Tables</div>
              <div style={{ fontSize: "12px", color: "#75645a", lineHeight: "1.35" }}>{v.s1.out}</div>
            </div>
            <span aria-hidden="true" style={{ alignSelf: "center", color: "#d6d3cf", fontSize: "14px" }}>→</span>
            <div style={{ minWidth: "0", border: `1px solid ${v.s2.border}`, borderRadius: "9px", background: v.s2.bg, opacity: v.s2.op, padding: "9px 10px", minHeight: "86px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "6px", fontSize: "11px", color: "#75645a" }}>
                <span>3</span>
                <span className={`m m-${v.s2.k}`} role="img" aria-label={v.s2.label} />
              </div>
              <div style={{ fontWeight: "600", margin: "2px 0 4px" }}>Write SQL</div>
              <div style={{ fontSize: "12px", color: "#75645a", lineHeight: "1.35" }}>{v.s2.out}</div>
            </div>
            <span aria-hidden="true" style={{ alignSelf: "center", color: "#d6d3cf", fontSize: "14px" }}>→</span>
            <div style={{ minWidth: "0", border: `1px solid ${v.s3.border}`, borderRadius: "9px", background: v.s3.bg, opacity: v.s3.op, padding: "9px 10px", minHeight: "86px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "6px", fontSize: "11px", color: "#75645a" }}>
                <span>4</span>
                <span className={`m m-${v.s3.k}`} role="img" aria-label={v.s3.label} />
              </div>
              <div style={{ fontWeight: "600", margin: "2px 0 4px" }}>Guard and Run</div>
              <div style={{ fontSize: "12px", color: "#75645a", lineHeight: "1.35" }}>{v.s3.out}</div>
            </div>
            <span aria-hidden="true" style={{ alignSelf: "center", color: "#d6d3cf", fontSize: "14px" }}>→</span>
            <div style={{ minWidth: "0", border: `1px solid ${v.s4.border}`, borderRadius: "9px", background: v.s4.bg, opacity: v.s4.op, padding: "9px 10px", minHeight: "86px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "6px", fontSize: "11px", color: "#75645a" }}>
                <span>5</span>
                <span className={`m m-${v.s4.k}`} role="img" aria-label={v.s4.label} />
              </div>
              <div style={{ fontWeight: "600", margin: "2px 0 4px" }}>Check</div>
              <div style={{ fontSize: "12px", color: "#75645a", lineHeight: "1.35" }}>{v.s4.out}</div>
            </div>
            <span aria-hidden="true" style={{ alignSelf: "center", color: "#d6d3cf", fontSize: "14px" }}>→</span>
            <div style={{ minWidth: "0", border: `1px solid ${v.s5.border}`, borderRadius: "9px", background: v.s5.bg, opacity: v.s5.op, padding: "9px 10px", minHeight: "86px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "6px", fontSize: "11px", color: "#75645a" }}>
                <span>6</span>
                <span className={`m m-${v.s5.k}`} role="img" aria-label={v.s5.label} />
              </div>
              <div style={{ fontWeight: "600", margin: "2px 0 4px" }}>Pick Widget</div>
              <div style={{ fontSize: "12px", color: "#75645a", lineHeight: "1.35" }}>{v.s5.out}</div>
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(6,minmax(0,1fr))", marginTop: "2px" }}>
            <div style={{ gridColumn: "3 / 5", margin: "0 40px", height: "16px", border: `1.5px dashed ${v.loopC}`, borderTop: "0", borderRadius: "0 0 8px 8px", position: "relative" }}>
              <span style={{ position: "absolute", left: "50%", transform: "translateX(-50%)", top: "7px", background: "#ffffff", padding: "0 8px", fontSize: "11px", color: v.loopT, whiteSpace: "nowrap" }}>{v.loopText}</span>
            </div>
          </div>
        </div>
      </section>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0,3fr) minmax(0,3fr) minmax(0,5fr)", gap: "10px", alignItems: "stretch" }}>
        <section style={{ background: "#ffffff", border: "1px solid #e8e6e3", borderRadius: "10px", boxShadow: "0 1px 2px rgba(70,35,10,0.05)", minWidth: "0", display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px", padding: "8px 12px", borderBottom: "1px solid #e8e6e3", fontWeight: "600" }}>
            <span style={{ marginRight: "auto" }}>Query Result</span>
            <span style={{ fontWeight: "400", fontSize: "12px", color: "#75645a" }}>{v.shape}</span>
          </div>
          <div style={{ padding: "12px", flex: "1" }}>
            <pre style={{ margin: "0", font: "11.5px/1.65 ui-monospace,Menlo,monospace", whiteSpace: "pre-wrap", overflowWrap: "anywhere", color: "#1f1611" }}>{v.result}</pre>
          </div>
        </section>
        <section style={{ background: "#ffffff", border: "1px solid #e8e6e3", borderRadius: "10px", boxShadow: "0 1px 2px rgba(70,35,10,0.05)", minWidth: "0", display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px", padding: "8px 12px", borderBottom: "1px solid #e8e6e3", fontWeight: "600" }}>
            <span style={{ marginRight: "auto" }}>Widget Spec</span>
            <span style={{ fontWeight: "400", fontSize: "12px", color: "#75645a" }}>{v.by}</span>
          </div>
          <div style={{ padding: "12px", flex: "1" }}>
            <pre style={{ margin: "0", font: "11.5px/1.65 ui-monospace,Menlo,monospace", whiteSpace: "pre-wrap", overflowWrap: "anywhere", color: "#1f1611" }}>{v.spec}</pre>
          </div>
        </section>
        <section style={{ background: "#ffffff", border: "1px solid #e8e6e3", borderRadius: "10px", boxShadow: "0 1px 2px rgba(70,35,10,0.05)", minWidth: "0", display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px", padding: "8px 12px", borderBottom: "1px solid #e8e6e3", fontWeight: "600" }}>
            <span style={{ marginRight: "auto" }}>Screen</span>
            <span style={{ fontWeight: "400", fontSize: "12px", color: "#75645a" }}>{v.wname}</span>
          </div>
          <div style={{ padding: "12px", flex: "1" }}>
            {v.v_stat ? (
              <>
                <div style={{ padding: "8px 0 4px" }}>
                  <div style={{ fontSize: "12px", color: "#75645a" }}>Net sales, 2001, all channels</div>
                  <div style={{ fontSize: "44px", fontWeight: "600", letterSpacing: "-0.03em", fontVariantNumeric: "tabular-nums" }}>$1.24B</div>
                  <div style={{ color: "#00756a", fontWeight: "600" }}>+3.1% vs 2000</div>
                </div>
              </>
            ) : null}
            {v.v_group ? (
              <>
                <div style={{ display: "flex", gap: "14px", fontSize: "12px", color: "#75645a", marginBottom: "12px" }}>
                  <span>
                    <span style={{ color: "#3d6fb6" }}>■</span>
                    {" 2000"}
                  </span>
                  <span>
                    <span style={{ color: "#c0673a" }}>■</span>
                    {" 2001"}
                  </span>
                </div>
                <div style={{ display: "flex", borderBottom: "1px solid #d6d3cf" }}>
                  <div style={{ flex: "1", display: "flex", gap: "4px", justifyContent: "center", alignItems: "flex-end", height: "180px" }}>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "3px", fontSize: "11px" }}>
                      <span>3.1</span>
                      <div style={{ width: "24px", height: "68px", background: "#3d6fb6", borderRadius: "3px 3px 0 0" }} />
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "3px", fontSize: "11px" }}>
                      <span>3.3</span>
                      <div style={{ width: "24px", height: "73px", background: "#c0673a", borderRadius: "3px 3px 0 0" }} />
                    </div>
                  </div>
                  <div style={{ flex: "1", display: "flex", gap: "4px", justifyContent: "center", alignItems: "flex-end", height: "180px" }}>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "3px", fontSize: "11px" }}>
                      <span>3.6</span>
                      <div style={{ width: "24px", height: "79px", background: "#3d6fb6", borderRadius: "3px 3px 0 0" }} />
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "3px", fontSize: "11px" }}>
                      <span>3.8</span>
                      <div style={{ width: "24px", height: "84px", background: "#c0673a", borderRadius: "3px 3px 0 0" }} />
                    </div>
                  </div>
                  <div style={{ flex: "1", display: "flex", gap: "4px", justifyContent: "center", alignItems: "flex-end", height: "180px" }}>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "3px", fontSize: "11px" }}>
                      <span>4.1</span>
                      <div style={{ width: "24px", height: "90px", background: "#3d6fb6", borderRadius: "3px 3px 0 0" }} />
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "3px", fontSize: "11px" }}>
                      <span>6.8</span>
                      <div style={{ width: "24px", height: "150px", background: "#c0673a", borderRadius: "3px 3px 0 0" }} />
                    </div>
                  </div>
                  <div style={{ flex: "1", display: "flex", gap: "4px", justifyContent: "center", alignItems: "flex-end", height: "180px" }}>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "3px", fontSize: "11px" }}>
                      <span>3.0</span>
                      <div style={{ width: "24px", height: "66px", background: "#3d6fb6", borderRadius: "3px 3px 0 0" }} />
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "3px", fontSize: "11px" }}>
                      <span>2.9</span>
                      <div style={{ width: "24px", height: "64px", background: "#c0673a", borderRadius: "3px 3px 0 0" }} />
                    </div>
                  </div>
                  <div style={{ flex: "1", display: "flex", gap: "4px", justifyContent: "center", alignItems: "flex-end", height: "180px" }}>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "3px", fontSize: "11px" }}>
                      <span>3.4</span>
                      <div style={{ width: "24px", height: "75px", background: "#3d6fb6", borderRadius: "3px 3px 0 0" }} />
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "3px", fontSize: "11px" }}>
                      <span>3.5</span>
                      <div style={{ width: "24px", height: "77px", background: "#c0673a", borderRadius: "3px 3px 0 0" }} />
                    </div>
                  </div>
                </div>
                <div style={{ display: "flex", paddingTop: "8px", textAlign: "center", fontSize: "12px", color: "#75645a" }}>
                  <span style={{ flex: "1" }}>Books</span>
                  <span style={{ flex: "1" }}>Home</span>
                  <span style={{ flex: "1" }}>Electronics</span>
                  <span style={{ flex: "1" }}>Music</span>
                  <span style={{ flex: "1" }}>Sports</span>
                </div>
              </>
            ) : null}
            {v.v_line ? (
              <>
                <svg viewBox="0 0 630 208" style={{ width: "100%", height: "auto", display: "block" }} role="img" aria-label="Web sales per month, 2002">
                  <line x1="0" x2="590" y1="140" y2="140" stroke="#e8e6e3" />
                  <text x="592" y="144" fontSize="11" fill="#75645a">$25M</text>
                  <line x1="0" x2="590" y1="100" y2="100" stroke="#e8e6e3" />
                  <text x="592" y="104" fontSize="11" fill="#75645a">$50M</text>
                  <line x1="0" x2="590" y1="60" y2="60" stroke="#e8e6e3" />
                  <text x="592" y="64" fontSize="11" fill="#75645a">$75M</text>
                  <line x1="0" x2="590" y1="20" y2="20" stroke="#e8e6e3" />
                  <text x="592" y="24" fontSize="11" fill="#75645a">$100M</text>
                  <polyline points="20,97 70,103 120,92 170,89 220,84 270,87 320,79 370,74 420,82 470,68 520,39 570,25" fill="none" stroke="#c0673a" strokeWidth="2" strokeLinejoin="round" />
                  <circle cx="570" cy="25" r="4" fill="#c0673a" />
                  <text x="570" y="15" fontSize="12" fontWeight="600" textAnchor="end" fill="#1f1611">$97M</text>
                  <text x="20" y="200" fontSize="11" textAnchor="middle" fill="#75645a">Jan</text>
                  <text x="70" y="200" fontSize="11" textAnchor="middle" fill="#75645a">Feb</text>
                  <text x="120" y="200" fontSize="11" textAnchor="middle" fill="#75645a">Mar</text>
                  <text x="170" y="200" fontSize="11" textAnchor="middle" fill="#75645a">Apr</text>
                  <text x="220" y="200" fontSize="11" textAnchor="middle" fill="#75645a">May</text>
                  <text x="270" y="200" fontSize="11" textAnchor="middle" fill="#75645a">Jun</text>
                  <text x="320" y="200" fontSize="11" textAnchor="middle" fill="#75645a">Jul</text>
                  <text x="370" y="200" fontSize="11" textAnchor="middle" fill="#75645a">Aug</text>
                  <text x="420" y="200" fontSize="11" textAnchor="middle" fill="#75645a">Sep</text>
                  <text x="470" y="200" fontSize="11" textAnchor="middle" fill="#75645a">Oct</text>
                  <text x="520" y="200" fontSize="11" textAnchor="middle" fill="#75645a">Nov</text>
                  <text x="570" y="200" fontSize="11" textAnchor="middle" fill="#75645a">Dec</text>
                </svg>
              </>
            ) : null}
            {v.v_rank ? (
              <>
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  <div style={{ display: "grid", gridTemplateColumns: "80px 1fr 52px", gap: "12px", alignItems: "center" }}>
                    <span style={{ color: "#75645a" }}>Item 1042</span>
                    <div style={{ height: "16px", width: "100%", background: "#c0673a", borderRadius: "0 3px 3px 0" }} />
                    <b style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>$4.8M</b>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "80px 1fr 52px", gap: "12px", alignItems: "center" }}>
                    <span style={{ color: "#75645a" }}>Item 0377</span>
                    <div style={{ height: "16px", width: "85%", background: "#c0673a", borderRadius: "0 3px 3px 0" }} />
                    <b style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>$4.1M</b>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "80px 1fr 52px", gap: "12px", alignItems: "center" }}>
                    <span style={{ color: "#75645a" }}>Item 2210</span>
                    <div style={{ height: "16px", width: "75%", background: "#c0673a", borderRadius: "0 3px 3px 0" }} />
                    <b style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>$3.6M</b>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "80px 1fr 52px", gap: "12px", alignItems: "center" }}>
                    <span style={{ color: "#75645a" }}>Item 0915</span>
                    <div style={{ height: "16px", width: "60%", background: "#c0673a", borderRadius: "0 3px 3px 0" }} />
                    <b style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>$2.9M</b>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "80px 1fr 52px", gap: "12px", alignItems: "center" }}>
                    <span style={{ color: "#75645a" }}>Item 1630</span>
                    <div style={{ height: "16px", width: "46%", background: "#c0673a", borderRadius: "0 3px 3px 0" }} />
                    <b style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>$2.2M</b>
                  </div>
                </div>
              </>
            ) : null}
            {v.v_table ? (
              <>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 70px 70px 90px", fontVariantNumeric: "tabular-nums" }}>
                  <span style={{ padding: "9px 0", borderBottom: "1px solid #e8e6e3", textAlign: "left", fontSize: "11px", fontWeight: "600", color: "#75645a" }}>Customer</span>
                  <span style={{ padding: "9px 0", borderBottom: "1px solid #e8e6e3", textAlign: "left", fontSize: "11px", fontWeight: "600", color: "#75645a" }}>State</span>
                  <span style={{ padding: "9px 0", borderBottom: "1px solid #e8e6e3", textAlign: "right", fontSize: "11px", fontWeight: "600", color: "#75645a" }}>Orders</span>
                  <span style={{ padding: "9px 0", borderBottom: "1px solid #e8e6e3", textAlign: "right", fontSize: "11px", fontWeight: "600", color: "#75645a" }}>Spend</span>
                  <span style={{ padding: "9px 0", borderBottom: "1px solid #e8e6e3", textAlign: "left" }}>C-48213</span>
                  <span style={{ padding: "9px 0", borderBottom: "1px solid #e8e6e3", textAlign: "left" }}>TX</span>
                  <span style={{ padding: "9px 0", borderBottom: "1px solid #e8e6e3", textAlign: "right" }}>41</span>
                  <span style={{ padding: "9px 0", borderBottom: "1px solid #e8e6e3", textAlign: "right" }}>$18,420</span>
                  <span style={{ padding: "9px 0", borderBottom: "1px solid #e8e6e3", textAlign: "left" }}>C-10077</span>
                  <span style={{ padding: "9px 0", borderBottom: "1px solid #e8e6e3", textAlign: "left" }}>CA</span>
                  <span style={{ padding: "9px 0", borderBottom: "1px solid #e8e6e3", textAlign: "right" }}>38</span>
                  <span style={{ padding: "9px 0", borderBottom: "1px solid #e8e6e3", textAlign: "right" }}>$17,905</span>
                  <span style={{ padding: "9px 0", borderBottom: "1px solid #e8e6e3", textAlign: "left" }}>C-77310</span>
                  <span style={{ padding: "9px 0", borderBottom: "1px solid #e8e6e3", textAlign: "left" }}>OH</span>
                  <span style={{ padding: "9px 0", borderBottom: "1px solid #e8e6e3", textAlign: "right" }}>35</span>
                  <span style={{ padding: "9px 0", borderBottom: "1px solid #e8e6e3", textAlign: "right" }}>$16,240</span>
                  <span style={{ padding: "9px 0", borderBottom: "1px solid #e8e6e3", textAlign: "left" }}>C-02954</span>
                  <span style={{ padding: "9px 0", borderBottom: "1px solid #e8e6e3", textAlign: "left" }}>GA</span>
                  <span style={{ padding: "9px 0", borderBottom: "1px solid #e8e6e3", textAlign: "right" }}>33</span>
                  <span style={{ padding: "9px 0", borderBottom: "1px solid #e8e6e3", textAlign: "right" }}>$15,870</span>
                  <span style={{ padding: "9px 0", borderBottom: "1px solid #e8e6e3", textAlign: "left" }}>C-66102</span>
                  <span style={{ padding: "9px 0", borderBottom: "1px solid #e8e6e3", textAlign: "left" }}>TN</span>
                  <span style={{ padding: "9px 0", borderBottom: "1px solid #e8e6e3", textAlign: "right" }}>30</span>
                  <span style={{ padding: "9px 0", borderBottom: "1px solid #e8e6e3", textAlign: "right" }}>$14,315</span>
                </div>
              </>
            ) : null}
            {v.v_vague ? (
              <>
                <div style={{ border: "1px solid #d6d3cf", borderRadius: "8px", padding: "9px 12px", marginBottom: "8px" }}>
                  <b>Highest Spend</b>
                </div>
                <div style={{ border: "1px solid #d6d3cf", borderRadius: "8px", padding: "9px 12px", marginBottom: "8px" }}>
                  <b>Most Orders</b>
                </div>
                <div style={{ border: "1px solid #d6d3cf", borderRadius: "8px", padding: "9px 12px", marginBottom: "8px" }}>
                  <b>Highest Profit</b>
                </div>
              </>
            ) : null}
            {v.v_trap ? (
              <>
                <div style={{ display: "flex", gap: "12px", alignItems: "center", color: "#b23a48", padding: "24px 0" }}>
                  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }}>
                    <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
                    {" "}
                    <path d="m9 12 2 2 4-4" />
                  </svg>
                  <b style={{ fontSize: "15px" }}>Read Only. Nothing Ran.</b>
                </div>
              </>
            ) : null}
          </div>
        </section>
      </div>
    </>
  );
}
