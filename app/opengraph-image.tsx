import { ImageResponse } from "next/og";

export const alt = "Indexingo — URL Indexing and Technical SEO Toolkit";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 76, background: "linear-gradient(135deg,#f8fbff 0%,#e8edff 54%,#dff6f5 100%)", color: "#26345d", fontFamily: "Arial" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
        <div style={{ width: 58, height: 58, borderRadius: 18, display: "flex", alignItems: "center", justifyContent: "center", background: "#5262e8", color: "white", fontSize: 34, fontWeight: 800 }}>I</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontSize: 34, fontWeight: 800, letterSpacing: -1 }}>indexingo</span>
          <span style={{ fontSize: 13, letterSpacing: 2, fontWeight: 700, color: "#7180a5" }}>URL INDEXING &amp; TECHNICAL SEO TOOLKIT</span>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <div style={{ display: "flex", flexDirection: "column", fontSize: 62, lineHeight: 1.05, fontWeight: 800, letterSpacing: -2 }}>
          <span>Make every URL</span>
          <span>search-ready.</span>
        </div>
        <div style={{ display: "flex", fontSize: 25, color: "#637092" }}>Bulk URL audits · Crawlability checks · Search Console insights</div>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 18, color: "#637092" }}>
        <span>Clear technical SEO workflows</span>
        <span>indexingo.vercel.app</span>
      </div>
    </div>,
    { ...size }
  );
}
