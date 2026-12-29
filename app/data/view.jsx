import { Fragment } from 'react';
import Insights from './insights';

const CARD = { background: "#ffffff", border: "1px solid #e8e6e3", borderRadius: "10px", boxShadow: "0 1px 2px rgba(70,35,10,0.05)", minWidth: "0" };
const MUTED = { color: "#75645a" };
const PILL = { display: "inline-flex", alignItems: "center", gap: "6px", padding: "3px 9px", borderRadius: "999px", border: "1px solid #e8e6e3", background: "#ffffff", color: "#75645a", fontSize: "12px", fontWeight: "500" };
const MONO = { fontFamily: "ui-monospace,SFMono-Regular,Menlo,monospace" };
const TH = { padding: "7px 12px", fontWeight: "600", borderBottom: "1px solid #e8e6e3", color: "#75645a", fontSize: "11px", textAlign: "left", whiteSpace: "nowrap" };
const TD = { padding: "6px 12px", borderBottom: "1px solid #f3f1ee", verticalAlign: "top" };

// Who / What / When / Where -- one per dimension table.
const SPOKES = {
  left: [
    { kicker: "Who", value: "5,942", label: "Customers", sub: "243,007 lines have no customer", tables: "1 table" },
    { kicker: "When", value: "739", label: "Days", sub: "1 Dec 2009 to 9 Dec 2011", tables: "1 table" },
  ],
  right: [
    { kicker: "What", value: "5,131", label: "Products", sub: "Stock code and description", tables: "1 table" },
    { kicker: "Where", value: "43", label: "Countries", sub: "United Kingdom is 92% of lines", tables: "1 table" },
  ],
};

// Revenue split, measured over all 1,067,371 lines.
const SPLIT = [
  { name: "United Kingdom", pct: 84.94, show: "85%", value: "£16.4M", sub: "981k Lines · 5,410 Customers", color: "#94559e" },
  { name: "Rest of World", pct: 9.02, show: "9%", value: "£1.74M", sub: "40 Countries · 63k Lines", color: "#c0673a" },
  { name: "EIRE", pct: 3.19, show: "3%", value: "£616k", sub: "17.9k Lines · 806 Invoices", color: "#3d6fb6" },
  { name: "Netherlands", pct: 2.84, show: "3%", value: "£549k", sub: "5.1k Lines · 250 Invoices", color: "#3c9465" },
];

// Hole must clear the centre label. £19.3M at 44px is ~150px wide, so the
// inner diameter is 224px -- 37px of clearance on each side.
const R_OUT = 160, R_IN = 112, C = 180;

function arc(start, end, color, key) {
  const point = (r, a) => [C + r * Math.cos(a), C + r * Math.sin(a)];
  const large = end - start > Math.PI ? 1 : 0;
  const [x1, y1] = point(R_OUT, start);
  const [x2, y2] = point(R_OUT, end);
  const [x3, y3] = point(R_IN, end);
  const [x4, y4] = point(R_IN, start);
  return (
    <path key={key} d={`M${x1.toFixed(1)} ${y1.toFixed(1)} A${R_OUT} ${R_OUT} 0 ${large} 1 ${x2.toFixed(1)} ${y2.toFixed(1)} L${x3.toFixed(1)} ${y3.toFixed(1)} A${R_IN} ${R_IN} 0 ${large} 0 ${x4.toFixed(1)} ${y4.toFixed(1)} Z`} fill={color} stroke="#ffffff" strokeWidth="2" />
  );
}

function Spoke({ item, side }) {
  const right = side === "left";
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "12px", flexDirection: right ? "row" : "row-reverse" }}>
      <div style={{ textAlign: right ? "right" : "left", minWidth: "170px", flex: "1" }}>
        <div style={{ fontSize: "12px", fontWeight: "600", color: "#8f4a27" }}>{item.kicker}</div>
        <div style={{ display: "flex", justifyContent: right ? "flex-end" : "flex-start", alignItems: "baseline", gap: "8px" }}>
          <b style={{ fontSize: "34px", letterSpacing: "-0.02em", lineHeight: "1.15" }}>{item.value}</b>
          <span style={{ ...MUTED, fontSize: "13px" }}>{item.label}</span>
        </div>
        <div style={{ ...MUTED, fontSize: "12px" }}>{item.sub}</div>
        <div style={{ ...MUTED, fontSize: "11px" }}>{item.tables}</div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: "8px", flex: "none", flexDirection: right ? "row" : "row-reverse" }}>
        <span style={{ display: "block", width: "54px", height: "1px", background: "#d6d3cf" }} />
        <span style={{ display: "block", width: "5px", height: "5px", borderRadius: "50%", background: "#d6d3cf" }} />
      </div>
    </div>
  );
}

function Bar({ width, color, track = "#f7f7f6" }) {
  return (
    <span style={{ display: "block", height: "6px", borderRadius: "3px", background: track, minWidth: "34px" }}>
      <span style={{ display: "block", height: "6px", borderRadius: "3px", width, background: color }} />
    </span>
  );
}

export default function DataExplorerView({ v }) {
  let angle = -Math.PI / 2;
  const slices = SPLIT.map((s, i) => {
    const start = angle;
    const end = angle + (s.pct / 100) * Math.PI * 2;
    angle = end;
    return arc(start, end, s.color, i);
  });

  return (
    <>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "6px 22px" }}>
        <h1 style={{ margin: "0", fontSize: "20px", fontWeight: "600", letterSpacing: "-0.02em" }}>Online Retail II</h1>
        <span style={MUTED}>
          <b style={{ color: "#1f1611" }}>5</b>
          {" Tables"}
        </span>
        <span style={MUTED}>
          <b style={{ color: "#1f1611" }}>1.08M</b>
          {" Total Rows"}
        </span>
        <span style={MUTED}>
          <b style={{ color: "#1f1611" }}>100%</b>
          {" Real Transactions"}
        </span>
      </div>

      {v.isOver ? (
        <>
          <section style={{ ...CARD, fontVariantNumeric: "tabular-nums" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", padding: "28px 24px", flexWrap: "wrap", maxWidth: "1180px", margin: "0 auto" }}>
              <div style={{ flex: "1 1 260px", maxWidth: "400px", display: "flex", flexDirection: "column", gap: "72px", minWidth: "0" }}>
                {SPOKES.left.map((item) => <Spoke key={item.kicker} item={item} side="left" />)}
              </div>

              <svg viewBox="0 0 360 360" width="340" height="340" style={{ flex: "0 1 340px", maxWidth: "100%", height: "auto" }} role="img" aria-label="Revenue split by country">
                {slices}
                <text x={C} y={C - 2} fontSize="44" fontWeight="600" textAnchor="middle" fill="#1f1611" letterSpacing="-1.2">£19.3M</text>
                <text x={C} y={C + 26} fontSize="12.5" textAnchor="middle" fill="#75645a">Revenue, 43 Countries</text>
              </svg>

              <div style={{ flex: "1 1 260px", maxWidth: "400px", display: "flex", flexDirection: "column", gap: "72px", minWidth: "0" }}>
                {SPOKES.right.map((item) => <Spoke key={item.kicker} item={item} side="right" />)}
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", borderTop: "1px solid #e8e6e3" }}>
              {SPLIT.map((s, i) => (
                <div key={s.name} style={{ padding: "12px 18px", borderLeft: i ? "1px solid #e8e6e3" : "0" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <span style={{ width: "9px", height: "9px", flex: "none", borderRadius: "2px", background: s.color }} />
                    <b style={{ marginRight: "auto", fontSize: "13px" }}>{s.name}</b>
                    <span style={{ ...MUTED, fontSize: "12px" }}>{s.show}</span>
                  </div>
                  <div style={{ fontSize: "26px", fontWeight: "600", letterSpacing: "-0.02em", marginTop: "2px" }}>{s.value}</div>
                  <div style={{ ...MUTED, fontSize: "12px" }}>{s.sub}</div>
                </div>
              ))}
            </div>
          </section>

          <Insights />

          <div style={{ display: "flex", justifyContent: "center", marginTop: "10px" }}>
            <button onClick={v.openDetail} style={{ display: "inline-flex", alignItems: "center", gap: "6px", height: "28px", padding: "0 12px", border: "1px solid #e8e6e3", borderRadius: "999px", background: "#ffffff", color: "#8f4a27", fontSize: "12px", fontWeight: "500", boxShadow: "0 1px 2px rgba(40,20,10,0.06)" }}>
              See Details
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }}>
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
          </div>
        </>
      ) : null}

      {v.isDetail ? (
        <>
          <div style={{ marginBottom: "10px" }}>
            <button onClick={v.closeDetail} style={{ display: "inline-flex", alignItems: "center", gap: "6px", height: "28px", padding: "0 12px", border: "1px solid #e8e6e3", borderRadius: "999px", background: "#ffffff", color: "#8f4a27", fontSize: "12px", fontWeight: "500", boxShadow: "0 1px 2px rgba(40,20,10,0.06)" }}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }}>
                <path d="m15 18-6-6 6-6" />
              </svg>
              Overview
            </button>
          </div>

          <div style={{ display: "flex", gap: "10px", alignItems: "flex-start", flexWrap: "wrap" }}>
            <section style={{ ...CARD, flex: "0 0 212px", padding: "5px" }}>
              {[["Events", v.facts], ["Descriptions", v.dims]].map(([title, items]) => (
                <Fragment key={title}>
                  <div style={{ display: "flex", justifyContent: "space-between", padding: "6px 8px 3px", fontSize: "11px", fontWeight: "600", ...MUTED }}>
                    <span>{title}</span>
                    <span>{items.length}</span>
                  </div>
                  {items.map((t) => (
                    <button key={t.name} onClick={t.pick} style={{ display: "block", width: "100%", textAlign: "left", border: "0", borderRadius: "7px", background: t.bg, color: "#1f1611", padding: "5px 8px", marginBottom: "1px" }}>
                      <span style={{ display: "flex", justifyContent: "space-between", gap: "8px", alignItems: "center" }}>
                        <span style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: "0" }}>
                          <span style={{ width: "7px", height: "7px", flex: "none", borderRadius: "2px", background: t.dot }} />
                          <span style={{ ...MONO, fontSize: "12px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.name}</span>
                        </span>
                        <span style={{ ...MUTED, fontSize: "11.5px", fontVariantNumeric: "tabular-nums" }}>{t.n}</span>
                      </span>
                      <span style={{ display: "block", marginTop: "4px" }}>
                        <Bar width={t.w} color={t.dot} track="#f0ece8" />
                      </span>
                    </button>
                  ))}
                </Fragment>
              ))}
            </section>

            <section style={{ ...CARD, flex: "1 1 460px" }}>
              <div style={{ padding: "10px 14px 8px", borderBottom: "1px solid #e8e6e3" }}>
                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px" }}>
                  <span style={{ width: "9px", height: "9px", borderRadius: "2px", background: v.accent }} />
                  <span style={{ ...MONO, fontWeight: "600", fontSize: "13px", marginRight: "auto" }}>{v.name}</span>
                  <span style={PILL}>{v.kindLabel}</span>
                  <span style={PILL}>{v.rowsText}{" rows"}</span>
                  <span style={PILL}>{v.ncols}{" columns"}</span>
                </div>
                <div style={{ ...MUTED, fontSize: "11.5px", marginTop: "6px" }}>{v.note}</div>
                <div style={{ display: "inline-flex", gap: "2px", padding: "3px", marginTop: "9px", background: "#f7f7f6", border: "1px solid #e8e6e3", borderRadius: "9px" }}>
                  {v.tabs.map((t) => (
                    <button key={t.label} onClick={t.pick} aria-pressed={t.on} style={{ minHeight: "24px", padding: "0 11px", borderRadius: "7px", border: "0", background: t.bg, color: t.fg, fontWeight: "500", boxShadow: t.sh }}>{t.label}</button>
                  ))}
                </div>
              </div>

              {v.isColumns ? (
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12px" }}>
                    <thead>
                      <tr><th style={TH}>Column</th><th style={TH}>Type</th><th style={TH}>Nulls</th><th style={{ ...TH, textAlign: "right" }}>Distinct</th><th style={TH}>Joins</th></tr>
                    </thead>
                    <tbody>
                      {v.columns.map((c) => (
                        <tr key={c.name}>
                          <td style={{ ...TD, ...MONO, whiteSpace: "nowrap" }}>{c.name}</td>
                          <td style={TD}>
                            <span style={{ display: "inline-block", padding: "1px 7px", borderRadius: "999px", fontSize: "11px", fontWeight: "500", background: c.bg, color: c.fg }}>{c.kind}</span>
                          </td>
                          <td style={{ ...TD, minWidth: "96px" }}>
                            <span style={{ display: "flex", alignItems: "center", gap: "7px" }}>
                              <Bar width={c.nullWidth} color="#b23a48" />
                              <span style={{ color: c.nullBad ? "#b23a48" : "#a9a39d", fontSize: "11px", fontVariantNumeric: "tabular-nums" }}>{c.nulls}</span>
                            </span>
                          </td>
                          <td style={{ ...TD, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{c.distinct}</td>
                          <td style={TD}>
                            {c.hasFk ? (
                              <button onClick={c.jump} style={{ ...MONO, border: "0", background: "transparent", padding: "0", color: "#8f4a27", fontWeight: "500", fontSize: "12px" }}>{c.fk}</button>
                            ) : (
                              <span style={{ color: "#d6d3cf" }}>&mdash;</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}

              {v.isSample ? (
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11.5px", ...MONO }}>
                    <thead>
                      <tr>{v.sampleCols.map((c) => <th key={c} style={TH}>{c}</th>)}</tr>
                    </thead>
                    <tbody>
                      {v.sampleRows.map((row, i) => (
                        <tr key={i}>
                          {row.map((cell) => (
                            <td key={cell.key} style={{ ...TD, whiteSpace: "nowrap" }}>
                              {cell.text === null ? <span style={{ color: "#c9c3bd", fontStyle: "italic" }}>null</span> : cell.text}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div style={{ ...MUTED, fontSize: "11px", padding: "8px 12px" }}>First 8 rows, read straight from the table.</div>
                </div>
              ) : null}

              {v.isProfile ? (
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12px" }}>
                    <thead>
                      <tr><th style={TH}>Column</th><th style={{ ...TH, textAlign: "right" }}>Nulls</th><th style={{ ...TH, textAlign: "right" }}>Distinct</th><th style={TH}>Range</th><th style={TH}>Most common</th></tr>
                    </thead>
                    <tbody>
                      {v.columns.map((c) => (
                        <tr key={c.name}>
                          <td style={{ ...TD, ...MONO, whiteSpace: "nowrap" }}>{c.name}</td>
                          <td style={{ ...TD, textAlign: "right", color: c.nullBad ? "#b23a48" : "#a9a39d", fontVariantNumeric: "tabular-nums" }}>{c.nulls}</td>
                          <td style={{ ...TD, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{c.distinct}</td>
                          <td style={{ ...TD, ...MONO, fontSize: "11px", ...MUTED, whiteSpace: "nowrap" }}>{c.range || <span style={{ color: "#d6d3cf" }}>&mdash;</span>}</td>
                          <td style={{ ...TD, ...MUTED, fontSize: "11px" }}>{c.top || <span style={{ color: "#d6d3cf" }}>&mdash;</span>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div style={{ ...MUTED, fontSize: "11px", padding: "8px 12px" }}>Measured over every row by backend/etl/profile_schema.py.</div>
                </div>
              ) : null}
            </section>
          </div>
        </>
      ) : null}
    </>
  );
}
