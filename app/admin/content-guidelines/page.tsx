"use client";

import Link from "next/link";
import { EDITORIAL_GUIDELINES } from "@/lib/content-guidelines";
import "../admin.css";

export default function ContentGuidelinesPage() {
  return <main className="admin-page"><div className="admin-wrap">
    <section className="admin-hero"><span className="admin-eyebrow">INDEXINGO · CONTENT QUALITY</span><h1>Editorial <span>Guidelines</span></h1><p>Suggested length ranges and quality safeguards for content creators.</p></section>
    <section className="admin-panel">
      <div className="admin-state"><strong>Important:</strong> These are editorial recommendations, not Google ranking requirements. Do not add filler just to reach a word count. Helpful, original, accurate content matters more than length.</div>
      <div style={{overflowX:"auto",marginTop:20}}><table style={{width:"100%",borderCollapse:"collapse",fontSize:13}}><thead><tr><th align="left">Content type</th><th align="left">Suggested length</th><th align="left">Guidance</th></tr></thead><tbody>{EDITORIAL_GUIDELINES.map(item=><tr key={item.key}><td style={{padding:"12px 8px",borderTop:"1px solid var(--admin-border,#ddd)"}}>{item.label}</td><td style={{padding:"12px 8px",borderTop:"1px solid var(--admin-border,#ddd)",whiteSpace:"nowrap"}}>{item.recommended} {item.unit}</td><td style={{padding:"12px 8px",borderTop:"1px solid var(--admin-border,#ddd)"}}>{item.note}</td></tr>)}</tbody></table></div>
      <h2 style={{marginTop:28}}>Publishing safeguards</h2>
      <ul><li>Do not publish copied, scraped, spun or mass-produced low-value pages.</li><li>Avoid keyword stuffing, hidden links, doorway pages and misleading titles.</li><li>Review external links and user submissions before publication.</li><li>Mark user-generated links with <code>rel="ugc nofollow"</code>; mark paid placements with <code>rel="sponsored"</code>.</li><li>Never promise guaranteed Google indexing or ranking positions.</li><li>Use accurate image alt text and cite sources when using third-party facts or media.</li></ul>
      <p style={{marginTop:20}}><Link href="/admin">← Back to Admin</Link></p>
    </section>
  </div></main>;
}
