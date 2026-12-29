'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const NAV = [
  { href: '/', label: 'Overview', agent: false, icon: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }}>
  <rect width="7" height="9" x="3" y="3" rx="1" />
  {" "}
  <rect width="7" height="5" x="14" y="3" rx="1" />
  {" "}
  <rect width="7" height="9" x="14" y="12" rx="1" />
  {" "}
  <rect width="7" height="5" x="3" y="16" rx="1" />
</svg>
  ) },
  { href: '/chat', agent: true, label: 'Chat with Agent', icon: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }}>
  <path d="M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z" />
</svg>
  ) },
  { href: '/data', agent: false, label: 'Data Explorer', icon: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }}>
  <ellipse cx="12" cy="5" rx="9" ry="3" />
  {" "}
  <path d="M3 5v14a9 3 0 0 0 18 0V5" />
  {" "}
  <path d="M3 12a9 3 0 0 0 18 0" />
</svg>
  ) },
  { href: '/pipeline', agent: true, label: 'Pipeline', icon: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }}>
  <rect width="8" height="8" x="3" y="3" rx="2" />
  {" "}
  <path d="M7 11v4a2 2 0 0 0 2 2h4" />
  {" "}
  <rect width="8" height="8" x="13" y="13" rx="2" />
</svg>
  ) },
  { href: '/evaluation', agent: true, label: 'Evaluation', icon: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }}>
  <path d="M13 5h8" />
  {" "}
  <path d="M13 12h8" />
  {" "}
  <path d="M13 19h8" />
  {" "}
  <path d="m3 17 2 2 4-4" />
  {" "}
  <path d="m3 7 2 2 4-4" />
</svg>
  ) },
];

export default function Sidebar() {
  const path = usePathname();
  return (
    <aside className="side" style={{ position: "sticky", top: "0", alignSelf: "flex-start", height: "100vh", boxSizing: "border-box", zIndex: "10", padding: "10px 8px 6px", background: "#f7f7f6", borderRight: "1px solid #e8e6e3", display: "flex", flexDirection: "column", gap: "2px" }}>
      <div className="row" style={{ display: "flex", alignItems: "center", gap: "8px", padding: "0 2px 14px 8px", fontWeight: "600", whiteSpace: "nowrap" }}>
        <span className="lbl" style={{ width: "24px", height: "24px", flex: "none", borderRadius: "7px", background: "#ad5a30", color: "#ffffff", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }}>
            <path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z" />
            {" "}
            <path d="M20 2v4" />
            {" "}
            <path d="M22 4h-4" />
            {" "}
            <circle cx="4" cy="20" r="2" />
          </svg>
        </span>
        <span className="lbl" style={{ marginRight: "auto" }}>Retail Data Agent</span>
        <label className="tog" title="Show or hide the sidebar" style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center", width: "28px", height: "28px", flex: "none", borderRadius: "7px", color: "#75645a", cursor: "pointer" }}>
          <input type="checkbox" className="navc" aria-label="Collapse sidebar" style={{ position: "absolute", inset: "0", opacity: "0", margin: "0", cursor: "pointer" }} />
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <path d="M9 3v18" />
          </svg>
        </label>
      </div>
      {NAV.map(({ href, label, icon }) => {
        const on = path === href;
        return (
          <Link key={href} href={href} title={label} aria-label={label} aria-current={on ? 'page' : undefined}
            style={on ? { display: "flex", alignItems: "center", gap: "10px", minHeight: "28px", padding: "0 10px", borderRadius: "8px", textDecoration: "none", whiteSpace: "nowrap", fontWeight: "500", color: "#1f1611", background: "#ffffff", boxShadow: "0 1px 3px rgba(70,35,10,0.12)" } : { display: "flex", alignItems: "center", gap: "10px", minHeight: "28px", padding: "0 10px", borderRadius: "8px", textDecoration: "none", whiteSpace: "nowrap", fontWeight: "500", color: "#75645a", background: "transparent", boxShadow: "none" }}>
            <span style={on ? { display: "flex", color: "#ad5a30" } : { display: "flex", color: "#75645a" }}>{icon}</span>
            <span className="lbl">{label}</span>
          </Link>
        );
      })}
      <details className="me" style={{ marginTop: "auto", position: "relative", borderTop: "1px solid #e8e6e3", paddingTop: "6px" }}>
        <summary className="tog row" title="Profile links" style={{ display: "flex", alignItems: "center", gap: "8px", padding: "4px 6px", borderRadius: "8px", cursor: "pointer", listStyle: "none", whiteSpace: "nowrap" }}>
          <span style={{ width: "28px", height: "28px", flex: "none", borderRadius: "50%", background: "#e6d0c2", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "600", fontSize: "11px" }}>KA</span>
          <span className="lbl" style={{ marginRight: "auto", lineHeight: "1.3" }}>
            Kutluhan Aygüzel
            <br />
            <span style={{ color: "#75645a", fontSize: "11px" }}>AI Engineer</span>
          </span>
          <svg className="lbl" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#75645a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: "none" }}>
            <path d="m7 15 5 5 5-5M7 9l5-5 5 5" />
          </svg>
        </summary>
        <div style={{ position: "absolute", bottom: "calc(100% + 4px)", left: "0", width: "160px", padding: "4px", background: "#ffffff", border: "1px solid #e8e6e3", borderRadius: "8px", boxShadow: "0 6px 18px rgba(70,35,10,0.14)", zIndex: "20" }}>
          <a href="#" style={{ display: "flex", alignItems: "center", minHeight: "30px", padding: "0 10px", borderRadius: "6px", textDecoration: "none", color: "#1f1611", fontWeight: "500" }}>GitHub</a>
          <a href="#" style={{ display: "flex", alignItems: "center", minHeight: "30px", padding: "0 10px", borderRadius: "6px", textDecoration: "none", color: "#1f1611", fontWeight: "500" }}>LinkedIn</a>
          <a href="#" style={{ display: "flex", alignItems: "center", minHeight: "30px", padding: "0 10px", borderRadius: "6px", textDecoration: "none", color: "#1f1611", fontWeight: "500" }}>CV</a>
        </div>
      </details>
    </aside>
  );
}
