import { Fragment } from 'react';

// What the warehouse actually says. Every figure was produced by querying the
// loaded tables; the queries live in backend/etl/.

const MONTHLY = [
  ["2009-12", 799847], ["2010-01", 624033], ["2010-02", 533091], ["2010-03", 765849],
  ["2010-04", 590580], ["2010-05", 615323], ["2010-06", 679787], ["2010-07", 575236],
  ["2010-08", 656776], ["2010-09", 853650], ["2010-10", 1045168], ["2010-11", 1422655],
  ["2010-12", 1126445], ["2011-01", 560000], ["2011-02", 498063], ["2011-03", 683267],
  ["2011-04", 493207], ["2011-05", 723334], ["2011-06", 691123], ["2011-07", 681300],
  ["2011-08", 682681], ["2011-09", 1019688], ["2011-10", 1070705], ["2011-11", 1461756],
  ["2011-12", 433686],
];

const COUNTRIES = [
  ["United Kingdom", 16382584], ["EIRE", 615520], ["Netherlands", 548525],
  ["Germany", 417989], ["France", 328192], ["Australia", 167129],
];

const PRODUCTS = [
  ["REGENCY CAKESTAND 3 TIER", 344563], ["Manual", 340731],
  ["DOTCOM POSTAGE", 322657], ["WHITE HANGING HEART T-LIGHT HOLDER", 267102],
  ["JUMBO BAG RED RETROSPOT", 185566], ["PAPER CRAFT , LITTLE BIRDIE", 168470],
];

const RETURNS = [
  ["2009 Q4", 2.44], ["2010 Q1", 2.80], ["2010 Q2", 2.73], ["2010 Q3", 2.20],
  ["2010 Q4", 1.86], ["2011 Q1", 2.16], ["2011 Q2", 2.22], ["2011 Q3", 1.94],
  ["2011 Q4", 1.72],
];

const WEEKDAYS = [
  ["Mon", 3335216], ["Tue", 3774874], ["Wed", 3390238], ["Thu", 3995032],
  ["Fri", 2955601], ["Sat", 9803], ["Sun", 1826487],
];

const CARD = { background: "#ffffff", border: "1px solid #e8e6e3", borderRadius: "10px", boxShadow: "0 1px 2px rgba(70,35,10,0.05)", minWidth: "0" };
const MUTED = { color: "#75645a" };
const TITLE = { margin: "0", fontSize: "13px", fontWeight: "600" };

function money(value) {
  if (value >= 1000000) return `£${(value / 1000000).toFixed(2)}M`;
  if (value >= 1000) return `£${Math.round(value / 1000)}k`;
  return `£${value.toLocaleString("en-GB")}`;
}

function Bars({ rows, format, color = "#c0673a", labelWidth = "150px" }) {
  const max = Math.max(...rows.map(([, value]) => value));
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
      {rows.map(([label, value]) => (
        <div key={label} style={{ display: "grid", gridTemplateColumns: `${labelWidth} 1fr 60px`, gap: "10px", alignItems: "center", fontSize: "12px" }}>
          <span style={{ ...MUTED, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={label}>{label}</span>
          <span style={{ display: "block", height: "9px", borderRadius: "4px", background: "#f7f7f6" }}>
            <span style={{ display: "block", height: "9px", borderRadius: "4px", width: `${Math.max(1, (100 * value) / max)}%`, background: color }} />
          </span>
          <b style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{format(value)}</b>
        </div>
      ))}
    </div>
  );
}

export default function Insights() {
  // RIGHT leaves room for half of the last month label ("2011-12", ~41px wide),
  // otherwise the viewBox clips it.
  const W = 760, H = 150, LEFT = 44, RIGHT = 40;
  const top = 1600000;
  const px = (i) => LEFT + (i * (W - LEFT - RIGHT)) / (MONTHLY.length - 1);
  const py = (value) => H - (value / top) * H;
  const path = MONTHLY.map(([, value], i) => `${i ? "L" : "M"}${px(i).toFixed(1)} ${py(value).toFixed(1)}`).join(" ");
  const area = `${path} L${px(MONTHLY.length - 1).toFixed(1)} ${H} L${px(0).toFixed(1)} ${H} Z`;
  const peak = MONTHLY.reduce((best, row) => (row[1] > best[1] ? row : best));
  const peakIndex = MONTHLY.findIndex(([label]) => label === peak[0]);

  return (
    <>
      <section style={{ ...CARD, padding: "16px 20px 12px" }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: "10px", flexWrap: "wrap", marginBottom: "6px" }}>
          <h2 style={TITLE}>Revenue by month</h2>
          <span style={{ ...MUTED, fontSize: "11.5px", marginLeft: "auto" }}>December 2011 is partial — the data stops on the 9th</span>
        </div>
        <svg viewBox={`0 0 ${W} ${H + 26}`} style={{ width: "100%", height: "auto" }} role="img" aria-label="Revenue by month, December 2009 to December 2011">
          {[0.4, 0.8, 1.2, 1.6].map((m) => (
            <Fragment key={m}>
              <line x1={LEFT} x2={W - RIGHT} y1={py(m * 1000000)} y2={py(m * 1000000)} stroke="#f0ece8" strokeWidth="1" />
              <text x="0" y={py(m * 1000000) + 4} fontSize="11" fill="#75645a">{`£${m.toFixed(1)}M`}</text>
            </Fragment>
          ))}
          <path d={area} fill="#ad5a30" fillOpacity="0.06" />
          <path d={path} fill="none" stroke="#ad5a30" strokeWidth="2" strokeLinejoin="round" />
          {MONTHLY.map(([label, value], i) => (
            <circle key={label} cx={px(i)} cy={py(value)} r="2.4" fill="#ad5a30">
              <title>{`${label}: ${money(value)}`}</title>
            </circle>
          ))}
          <text x={px(peakIndex)} y={py(peak[1]) - 9} fontSize="11" fontWeight="600" textAnchor="middle" fill="#1f1611">{money(peak[1])}</text>
          {MONTHLY.map(([label], i) => (
            i % 3 === 0 ? <text key={label} x={px(i)} y={H + 18} fontSize="10.5" textAnchor="middle" fill="#75645a">{label}</text> : null
          ))}
        </svg>
      </section>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(320px,1fr))", gap: "12px" }}>
        <section style={{ ...CARD, padding: "16px 20px" }}>
          <h2 style={{ ...TITLE, marginBottom: "10px" }}>Revenue by country</h2>
          <Bars rows={COUNTRIES} format={money} labelWidth="112px" />
          <div style={{ ...MUTED, fontSize: "11.5px", marginTop: "8px" }}>The United Kingdom is 84.9% of revenue; 43 countries appear in total.</div>
        </section>

        <section style={{ ...CARD, padding: "16px 20px" }}>
          <h2 style={{ ...TITLE, marginBottom: "10px" }}>Top products by revenue</h2>
          <Bars rows={PRODUCTS} format={money} color="#3d6fb6" labelWidth="150px" />
          <div style={{ ...MUTED, fontSize: "11.5px", marginTop: "8px" }}>“Manual” and “DOTCOM POSTAGE” are adjustment and carriage lines, not products — real bookkeeping artefacts in the source.</div>
        </section>

        <section style={{ ...CARD, padding: "16px 20px" }}>
          <h2 style={{ ...TITLE, marginBottom: "10px" }}>Return rate by quarter</h2>
          <Bars rows={RETURNS} format={(v) => `${v.toFixed(2)}%`} color="#b23a48" labelWidth="72px" />
          <div style={{ ...MUTED, fontSize: "11.5px", marginTop: "8px" }}>Returns fall from 2.80% to 1.72% of lines across the two years.</div>
        </section>

        <section style={{ ...CARD, padding: "16px 20px" }}>
          <h2 style={{ ...TITLE, marginBottom: "10px" }}>Revenue by day of week</h2>
          <Bars rows={WEEKDAYS} format={money} color="#3c9465" labelWidth="48px" />
          <div style={{ ...MUTED, fontSize: "11.5px", marginTop: "8px" }}>Saturday takes £9,803 against Thursday’s £4.00M — this retailer effectively does not trade on Saturdays.</div>
        </section>
      </div>
    </>
  );
}
