'use client';

import { usePathname } from 'next/navigation';

const TITLES = { '/': 'Overview', '/chat': 'Chat with Agent', '/data': 'Data Explorer', '/pipeline': 'Pipeline', '/evaluation': 'Evaluation' };

export default function Frame({ children }) {
  const path = usePathname();
  const home = path === '/';
  return (
    <div style={{ flex: "1 1 0", minWidth: "0" }}>
      {home ? null : (
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px", padding: "0 24px", minHeight: "40px", borderBottom: "1px solid #e8e6e3" }}>
        <span style={{ color: "#75645a" }}>Retail Data Agent</span>
        <span style={{ color: "#d6d3cf" }}>/</span>
        <b style={{ marginRight: "auto" }}>{TITLES[path]}</b>
      </div>
      )}
      <main style={home ? { padding: "10px 14px", display: "flex", flexDirection: "column", gap: "8px" } : { padding: "14px 18px", display: "flex", flexDirection: "column", gap: "12px" }}>{children}</main>
    </div>
  );
}
