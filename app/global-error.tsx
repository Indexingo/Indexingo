"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <html lang="en"><body style={{margin:0,fontFamily:"system-ui,sans-serif",background:"#f3f5fa",color:"#25304a"}}>
    <main style={{minHeight:"100vh",display:"grid",placeContent:"center",textAlign:"center",padding:24}}>
      <p style={{fontWeight:700,letterSpacing:2}}>INDEXINGO · 500</p>
      <h1>Something went wrong.</h1>
      <p>We could not load this page. Please try again.</p>
      <button onClick={() => reset()} style={{padding:"12px 18px",border:0,borderRadius:12,background:"#4f5fe8",color:"#fff",fontWeight:700,cursor:"pointer"}}>Try again</button>
    </main>
  </body></html>;
}
