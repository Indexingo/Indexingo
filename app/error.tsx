"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error("Indexingo route error:", error); }, [error]);
  return <main className="site-page"><div className="page-wrap"><section className="subpage-content" style={{minHeight:"70vh",display:"grid",alignContent:"center",textAlign:"center"}}>
    <span className="page-eyebrow">500 · SOMETHING WENT WRONG</span>
    <h1>We hit a temporary <em>problem.</em></h1>
    <p className="page-lead" style={{marginInline:"auto"}}>The page could not be displayed right now. Please try again, or return to the homepage.</p>
    <div style={{display:"flex",gap:12,justifyContent:"center",flexWrap:"wrap",marginTop:20}}>
      <button className="header-cta" onClick={() => reset()}>Try again</button>
      <Link className="header-cta" href="/">Back to home ↗</Link>
    </div>
    {error.digest ? <small style={{marginTop:18,opacity:.6}}>Reference: {error.digest}</small> : null}
  </section></div></main>;
}
