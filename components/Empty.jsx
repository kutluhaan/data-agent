// Shown on the agent pages until an agent exists. The panes stay empty on
// purpose -- no invented runs, no invented scores. Flip AGENT_ENABLED in
// components/features.js once backend/ can answer a question end to end.

const CARD = { background: "#ffffff", border: "1px dashed #ddd7d1", borderRadius: "10px", minWidth: "0" };
const MUTED = { color: "#75645a" };

export default function Empty({ title, lead, will = [], ready = [] }) {
  return (
    <section style={{ ...CARD, padding: "44px 28px", display: "flex", flexDirection: "column", alignItems: "center", gap: "10px", textAlign: "center" }}>
      <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "34px", height: "34px", borderRadius: "9px", background: "#f7f7f6", color: "#a9a39d" }}>
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v4" />
          <path d="M12 16h.01" />
        </svg>
      </span>

      <div style={{ fontSize: "15px", fontWeight: "600" }}>{title}</div>
      <div style={{ ...MUTED, fontSize: "12.5px", maxWidth: "460px" }}>{lead}</div>

      {will.length ? (
        <div style={{ marginTop: "12px", padding: "12px 18px", background: "#faf9f8", border: "1px solid #f0ece8", borderRadius: "9px", textAlign: "left", minWidth: "0", maxWidth: "460px" }}>
          <div style={{ ...MUTED, fontSize: "11px", fontWeight: "600", marginBottom: "6px" }}>Will appear here</div>
          {will.map((line) => (
            <div key={line} style={{ ...MUTED, fontSize: "12px", display: "flex", gap: "8px", lineHeight: "1.7" }}>
              <span style={{ color: "#d6d3cf" }}>&bull;</span>
              <span>{line}</span>
            </div>
          ))}
        </div>
      ) : null}

      {ready.length ? (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", justifyContent: "center", marginTop: "4px" }}>
          {ready.map((item) => (
            <span key={item} style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "3px 10px", borderRadius: "999px", border: "1px solid #e8e6e3", background: "#ffffff", color: "#75645a", fontSize: "11.5px", fontWeight: "500" }}>
              <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#3c9465" }} />
              {item}
            </span>
          ))}
        </div>
      ) : null}
    </section>
  );
}
