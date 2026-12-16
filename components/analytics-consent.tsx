"use client";

import { useEffect } from "react";

type AnalyticsDataLayerItem = Record<string, unknown> | IArguments;

export default function AnalyticsConsent({ gtmId }: { gtmId?: string }) {
  useEffect(() => {
    const load = () => {
      // Keep all analytics loading behind the visitor's explicit analytics consent.
      if (window.localStorage.getItem("indexingo-cookie-consent") !== "accepted") return;
      if (!gtmId || document.getElementById("indexingo-consented-analytics")) return;

      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });

      const script = document.createElement("script");
      script.id = "indexingo-consented-analytics";
      script.async = true;
      script.src = "https://www.googletagmanager.com/gtm.js?id=" + encodeURIComponent(gtmId);
      document.head.appendChild(script);

      if (!document.getElementById("indexingo-consented-clarity")) {
        const clarity = document.createElement("script");
        clarity.id = "indexingo-consented-clarity";
        clarity.async = true;
        clarity.text = '(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script","zlq8ff1s5a");';
        document.head.appendChild(clarity);
      }
    };

    load();
    window.addEventListener("indexingo-consent-change", load);
    return () => window.removeEventListener("indexingo-consent-change", load);
  }, [gtmId]);

  return null;
}

declare global {
  interface Window {
    dataLayer?: AnalyticsDataLayerItem[];
  }
}
