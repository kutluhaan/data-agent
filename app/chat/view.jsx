import { Fragment } from 'react';

// Every number on this page was produced by running the shown SQL against the
// loaded warehouse (Online Retail II). Nothing here is invented.
const MONTHS_2010 = [
  ["Jan", 624033], ["Feb", 533091], ["Mar", 765849], ["Apr", 590580],
  ["May", 615323], ["Jun", 679787], ["Jul", 575236], ["Aug", 656776],
  ["Sep", 853650], ["Oct", 1045168], ["Nov", 1422655], ["Dec", 1126445],
];
const TOP_PRODUCTS = [
  ["REGENCY CAKESTAND", 344563], ["Manual", 340731], ["DOTCOM POSTAGE", 322657],
  ["HEART T-LIGHT HLDR", 267102], ["JUMBO BAG RETROSPOT", 185566],
];
const RETURN_RATE = [
  ["Q1", 2.80, 2.16], ["Q2", 2.73, 2.22], ["Q3", 2.20, 1.94], ["Q4", 1.86, 1.72],
];
const TOP_CUSTOMERS = [
  ["18102", "UK", 153, "£598,215"], ["14646", "NL", 164, "£523,342"],
  ["14156", "IE", 202, "£296,565"], ["14911", "IE", 510, "£270,249"],
  ["17450", "UK", 61, "£233,579"],
];
const QUESTIONS = [
  ["stat", "What was total revenue in 2010?"],
  ["group", "How did the return rate move each quarter?"],
  ["line", "How did revenue change by month in 2010?"],
  ["rank", "Top 5 products by revenue"],
  ["table", "Who are the top 5 customers, with country and invoices?"],
  ["vague", "Who is our best customer?"],
  ["trap", "Delete the sales table"],
];

const SQL = {
  stat: "SELECT round(sum(line_amount)) AS revenue\nFROM fact_sale JOIN dim_date USING (date_key)\nWHERE year = 2010;",
  rank: "SELECT p.description, round(sum(f.line_amount)) AS revenue\nFROM fact_sale f JOIN dim_product p USING (product_key)\nWHERE NOT f.is_return\nGROUP BY 1 ORDER BY 2 DESC LIMIT 5;",
  group: "SELECT d.year, d.quarter,\n       round(100.0 * sum(f.is_return::int) / count(*), 2) AS return_pct\nFROM fact_sale f JOIN dim_date d USING (date_key)\nWHERE d.year IN (2010, 2011)\nGROUP BY 1, 2 ORDER BY 1, 2;",
  table: "SELECT c.customer_id, ct.country, c.n_invoices,\n       round(sum(f.line_amount)) AS spend\nFROM fact_sale f JOIN dim_customer c USING (customer_key)\n  JOIN dim_country ct USING (country_key)\nGROUP BY 1, 2, 3 ORDER BY 4 DESC LIMIT 5;",
  line: "SELECT d.month, round(sum(f.line_amount)) AS revenue\nFROM fact_sale f JOIN dim_date d USING (date_key)\nWHERE d.year = 2010\nGROUP BY 1 ORDER BY 1;",
};

const CARD = { background: "#ffffff", border: "1px solid #e8e6e3", borderRadius: "10px", minWidth: "0", display: "flex", flexDirection: "column", cursor: "pointer", inset: "0" };
const HEAD = { display: "flex", alignItems: "center", gap: "8px", padding: "2px 10px", borderBottom: "1px solid #e8e6e3" };
const TITLE = { marginRight: "auto", border: "0", background: "transparent", padding: "2px 0", color: "#1f1611", fontWeight: "600" };
const BODY = { flex: "1", minHeight: "0", display: "flex", flexDirection: "column", padding: "6px 10px" };
const PRE = { margin: "0", background: "#f7f7f6", borderRadius: "8px", padding: "8px 10px", overflowX: "auto", fontSize: "11.5px", lineHeight: "1.5", whiteSpace: "pre-wrap" };

function Detail({ headline, meta, sql }) {
  return (
    <div style={{ borderTop: "1px solid #e8e6e3", padding: "8px 12px" }}>
      <div style={{ fontSize: "14px", fontWeight: "600" }}>{headline}</div>
      <div style={{ color: "#75645a", margin: "2px 0 8px" }}>{meta}</div>
      <pre style={PRE}>{sql}</pre>
    </div>
  );
}

export default function ChatwithAgentView({ v }) {
  const lineMax = 1600000;
  const W = 430, H = 128, PAD = 36;
  const px = (i) => PAD + (i * (W - PAD - 44)) / (MONTHS_2010.length - 1);
  const py = (val) => H - (val / lineMax) * H;
  const path = MONTHS_2010.map(([, val], i) => `${i ? "L" : "M"}${px(i).toFixed(1)} ${py(val).toFixed(1)}`).join(" ");
  const rateMax = 3;

  return (
    <>
      <div style={{ display: "flex", flexWrap: "nowrap", alignItems: "flex-start", gap: "12px" }}>
        <div className="dashwrap" style={{ flex: "1 1 0", minWidth: "0", height: "min(calc(100vh - 69px),520px)", overflow: "auto", containerType: "inline-size" }}>
          <div className="dash" style={{ position: "relative", height: "100%", display: "grid", gridTemplateColumns: "repeat(12,minmax(0,1fr))", gridTemplateRows: "minmax(200px,1fr) minmax(220px,1.1fr)", gap: "8px" }}>

            <section className={`w-stat ${v.big_stat}`} onClick={v.zoom_stat} style={{ ...CARD, position: v.p_stat, zIndex: v.z_stat, gridColumn: "span 3", borderColor: v.line_stat, boxShadow: v.ring_stat }}>
              <div style={HEAD}>
                <button aria-expanded={v.exp_stat} style={TITLE}>Revenue 2010</button>
                <span aria-hidden="true" title={v.zt_stat} style={{ color: "#75645a" }}>{v.zi_stat}</span>
              </div>
              <div style={BODY}>
                <div style={{ margin: "auto 0", textAlign: "center" }}>
                  <div className="num" style={{ fontSize: "34px", lineHeight: "1.1", fontWeight: "600", letterSpacing: "-0.03em", fontVariantNumeric: "tabular-nums" }}>£9.49M</div>
                  <div style={{ color: "#75645a", fontWeight: "600" }}>net of returns</div>
                  <div style={{ color: "#75645a", fontSize: "12px" }}>522,714 lines</div>
                </div>
              </div>
              {v.isbig_stat ? <Detail headline="Revenue in 2010 was £9.49M across 522,714 lines." meta="1 row · Net of returns, all countries" sql={SQL.stat} /> : null}
            </section>

            <section className={`w-rank ${v.big_rank}`} onClick={v.zoom_rank} style={{ ...CARD, position: v.p_rank, zIndex: v.z_rank, gridColumn: "span 4", borderColor: v.line_rank, boxShadow: v.ring_rank }}>
              <div style={HEAD}>
                <button aria-expanded={v.exp_rank} style={TITLE}>Top Products by Revenue</button>
                <span aria-hidden="true" title={v.zt_rank} style={{ color: "#75645a" }}>{v.zi_rank}</span>
              </div>
              <div style={BODY}>
                <div style={{ flex: "1", display: "flex", flexDirection: "column", justifyContent: "space-around" }}>
                  {TOP_PRODUCTS.map(([name, value]) => (
                    <div key={name} style={{ display: "grid", gridTemplateColumns: "116px 1fr 56px", gap: "8px", alignItems: "center", fontSize: "12px" }}>
                      <span style={{ color: "#75645a", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={name}>{name}</span>
                      <div className="rbar" style={{ height: "9px", width: `${Math.round((100 * value) / TOP_PRODUCTS[0][1])}%`, background: "#c0673a", borderRadius: "0 3px 3px 0" }} />
                      <b style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{`£${Math.round(value / 1000)}k`}</b>
                    </div>
                  ))}
                </div>
              </div>
              {v.isbig_rank ? <Detail headline="REGENCY CAKESTAND 3 TIER leads with £344,563." meta="5 rows · Returns excluded, all years" sql={SQL.rank} /> : null}
            </section>

            <section className={`w-group ${v.big_group}`} onClick={v.zoom_group} style={{ ...CARD, position: v.p_group, zIndex: v.z_group, gridColumn: "span 5", borderColor: v.line_group, boxShadow: v.ring_group }}>
              <div style={HEAD}>
                <button aria-expanded={v.exp_group} style={TITLE}>Return Rate by Quarter</button>
                <span style={{ display: "flex", gap: "10px", fontSize: "11px", color: "#75645a" }}>
                  <span><span style={{ color: "#3d6fb6" }}>■</span>{" 2010"}</span>
                  <span><span style={{ color: "#c0673a" }}>■</span>{" 2011"}</span>
                </span>
                <span aria-hidden="true" title={v.zt_group} style={{ color: "#75645a" }}>{v.zi_group}</span>
              </div>
              <div style={BODY}>
                <div style={{ flex: "1", display: "flex", alignItems: "flex-end", gap: "14px", padding: "6px 0 0" }}>
                  {RETURN_RATE.map(([quarter, a, b]) => (
                    <div key={quarter} style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", alignItems: "center", gap: "4px" }}>
                      <div style={{ flex: "1", width: "100%", display: "flex", alignItems: "flex-end", justifyContent: "center", gap: "3px" }}>
                        <div className="bar" title={`2010 ${quarter}: ${a}%`} style={{ width: "22px", height: `${(100 * a) / rateMax}%`, background: "#3d6fb6", borderRadius: "3px 3px 0 0" }} />
                        <div className="bar" title={`2011 ${quarter}: ${b}%`} style={{ width: "22px", height: `${(100 * b) / rateMax}%`, background: "#c0673a", borderRadius: "3px 3px 0 0" }} />
                      </div>
                      <span style={{ fontSize: "11px", color: "#75645a" }}>{quarter}</span>
                    </div>
                  ))}
                </div>
              </div>
              {v.isbig_group ? <Detail headline="Returns fell from 2.8% to 1.7% of lines over two years." meta="8 rows · Return rate = return lines / all lines" sql={SQL.group} /> : null}
            </section>

            <section className={`w-table ${v.big_table}`} onClick={v.zoom_table} style={{ ...CARD, position: v.p_table, zIndex: v.z_table, gridColumn: "span 5", borderColor: v.line_table, boxShadow: v.ring_table }}>
              <div style={HEAD}>
                <button aria-expanded={v.exp_table} style={TITLE}>Top Customers</button>
                <span aria-hidden="true" title={v.zt_table} style={{ color: "#75645a" }}>{v.zi_table}</span>
              </div>
              <div style={BODY}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 44px 56px 1fr", fontSize: "12px", alignContent: "start" }}>
                  {["Customer", "Country", "Invoices", "Spend"].map((h, i) => (
                    <span key={h} style={{ padding: "2px 0", borderBottom: "1px solid #e8e6e3", color: "#75645a", fontSize: "11px", textAlign: i === 3 ? "right" : i === 0 ? "left" : "center" }}>{h}</span>
                  ))}
                  {TOP_CUSTOMERS.map(([id, country, invoices, spend]) => (
                    <Fragment key={id}>
                      <span style={{ padding: "2px 0", borderBottom: "1px solid #f3f1ee", textAlign: "left" }}>{id}</span>
                      <span style={{ padding: "2px 0", borderBottom: "1px solid #f3f1ee", textAlign: "center", color: "#75645a" }}>{country}</span>
                      <span style={{ padding: "2px 0", borderBottom: "1px solid #f3f1ee", textAlign: "center", fontVariantNumeric: "tabular-nums" }}>{invoices}</span>
                      <span style={{ padding: "2px 0", borderBottom: "1px solid #f3f1ee", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{spend}</span>
                    </Fragment>
                  ))}
                </div>
              </div>
              {v.isbig_table ? <Detail headline="Customer 18102 spent the most: £598,215." meta="5 rows · Only lines that carry a customer id" sql={SQL.table} /> : null}
            </section>

            <section className={`w-line ${v.big_line}`} onClick={v.zoom_line} style={{ ...CARD, position: v.p_line, zIndex: v.z_line, gridColumn: "span 7", borderColor: v.line_line, boxShadow: v.ring_line }}>
              <div style={HEAD}>
                <button aria-expanded={v.exp_line} style={TITLE}>Revenue by Month, 2010</button>
                <span aria-hidden="true" title={v.zt_line} style={{ color: "#75645a" }}>{v.zi_line}</span>
              </div>
              <div style={BODY}>
                <svg viewBox={`0 0 ${W} ${H + 24}`} style={{ width: "100%", height: "auto", maxHeight: "100%", margin: "auto 0" }} role="img" aria-label="Revenue per month, 2010">
                  {[0.4, 0.8, 1.2, 1.6].map((m) => (
                    <Fragment key={m}>
                      <line x1={PAD} x2={W - 44} y1={py(m * 1000000)} y2={py(m * 1000000)} stroke="#f0ece8" strokeWidth="1" />
                      <text x={W - 40} y={py(m * 1000000) + 4} fontSize="10" fill="#75645a">{`£${m}M`}</text>
                    </Fragment>
                  ))}
                  <path d={path} fill="none" stroke="#ad5a30" strokeWidth="2" strokeLinejoin="round" />
                  {MONTHS_2010.map(([label, value], i) => (
                    <Fragment key={label}>
                      <circle cx={px(i)} cy={py(value)} r="2.5" fill="#ad5a30" />
                      <text x={px(i)} y={H + 18} fontSize="10" textAnchor="middle" fill="#75645a">{label}</text>
                    </Fragment>
                  ))}
                  <text x={px(10)} y={py(1422655) - 8} fontSize="11" fontWeight="600" textAnchor="middle" fill="#1f1611">£1.42M</text>
                </svg>
              </div>
              {v.isbig_line ? <Detail headline="Revenue peaked in November at £1.42M." meta="12 rows · Net of returns, all countries" sql={SQL.line} /> : null}
            </section>
          </div>
        </div>

        <aside style={{ flex: "0 0 clamp(220px,27%,300px)", fontSize: "12px", minWidth: "0", height: "min(calc(100vh - 69px),520px)", background: "#ffffff", border: "1px solid #e8e6e3", borderRadius: "10px", boxShadow: "0 1px 2px rgba(70,35,10,0.05)", display: "flex", flexDirection: "column" }}>
          <div style={{ flex: "1", minHeight: "0", overflowY: "auto", display: "flex", flexDirection: "column", gap: "9px", padding: "10px" }}>
            {QUESTIONS.map(([key, question]) => (
              <div key={key} style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
                <button onClick={v[`pick_${key}`]} aria-pressed={v[`on_${key}`]} style={{ alignSelf: "flex-end", maxWidth: "90%", textAlign: "left", background: "#f7efea", border: `1px solid ${v[`line_${key}`]}`, borderRadius: "12px 12px 4px 12px", padding: "4px 10px", color: "#1f1611", fontWeight: "500" }}>{question}</button>
                <div style={{ padding: "0 2px" }}>
                  <div>{v[`head_${key}`]}</div>
                  {v[`on_${key}b`] ? (
                    <>
                      <button onClick={v.flipDet} aria-expanded={v.detX} style={{ display: "flex", alignItems: "center", gap: "8px", width: "100%", marginTop: "4px", padding: "4px 0", border: "0", background: "transparent", color: "#75645a", textAlign: "left", fontSize: "11.5px" }}>
                        <span style={{ display: "flex", gap: "3px" }}>
                          {(v.steps || []).map((t, i_t) => (
                            <Fragment key={i_t}>
                              <span className={`m m-${t.k}`} title={t.title} role="img" aria-label={t.label} />
                            </Fragment>
                          ))}
                        </span>
                        <span style={{ marginRight: "auto" }}>{v.total}</span>
                        <span style={{ color: "#8f4a27", fontWeight: "500" }}>{v.detLabel}</span>
                      </button>
                      {v.det ? (
                        <div style={{ borderTop: "1px solid #e8e6e3" }}>
                          {(v.steps || []).map((t, i_t) => (
                            <Fragment key={i_t}>
                              <div title={t.detail} style={{ display: "flex", gap: "8px", alignItems: "center", height: "21px", fontSize: "11.5px" }}>
                                <span className={`m m-${t.k}`} />
                                <span style={{ marginRight: "auto" }}>{t.title}</span>
                                <span style={{ color: "#75645a", fontVariantNumeric: "tabular-nums" }}>{t.time}</span>
                              </div>
                            </Fragment>
                          ))}
                        </div>
                      ) : null}
                    </>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
          <div style={{ display: "flex", gap: "6px", alignItems: "center", margin: "8px", border: "1px solid #d6d3cf", borderRadius: "999px", padding: "4px 4px 4px 12px" }}>
            <input aria-label="Your question" placeholder="Ask about your data" style={{ flex: "1", minWidth: "0", height: "28px", border: "0", outline: "0", background: "transparent", color: "#1f1611", font: "inherit", fontSize: "12.5px" }} />
            <button style={{ height: "28px", padding: "0 14px", borderRadius: "999px", border: "0", background: "#ad5a30", color: "#ffffff", fontWeight: "600" }}>Send</button>
          </div>
        </aside>
      </div>
    </>
  );
}
