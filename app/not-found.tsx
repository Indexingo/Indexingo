import Link from "next/link";
export default function NotFound() {
 return <main className="indexingo-not-found"><div className="not-found-card"><span className="not-found-code">404 · PAGE NOT FOUND</span><div className="not-found-orbit" aria-hidden="true"><span>404</span></div><h1>This link is off the <em>map.</em></h1><p>The address may be incorrect, the page may have moved, or the content may no longer be available. You are still on Indexingo.</p><div className="not-found-actions"><Link href="/" className="not-found-primary">← Return to Indexingo</Link><Link href="/workspace" className="not-found-secondary">Open SEO workspace ↗</Link></div></div></main>;
}
