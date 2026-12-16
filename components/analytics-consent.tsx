"use client";

import { useEffect } from "react";

type AnalyticsDataLayerItem = Record<string, unknown> | IArguments;

export default function AnalyticsConsent({ gtmId, ga4Id }: { gtmId?: string; ga4Id?: string }) {
  useEffect(() => {
    const load = () => {
      if (window.localStorage.getItem("indexingo-cookie-consent") !== "accepted") return;
      if (document.getElementById("indexingo-consented-analytics")) return;
      const script = document.createElement("script");
      script.id = "indexingo-consented-analytics";
      script.async = true;
      if (gtmId) {
        window.dataLayer = window.dataLayer || [];
        window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
        script.src = "https://www.googletagmanager.com/gtm.js?id=" + encodeURIComponent(gtmId);
      } else if (ga4Id) {
        script.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(ga4Id);
      } else {
        return;
      }

      // Keep analytics behind the site's explicit cookie-consent choice.
      if (ga4Id) {
        const dataLayer = window.dataLayer ?? (window.dataLayer = []);
        window.gtag = function gtag() { dataLayer.push(arguments); };
        window.gtag("js", new Date());
        window.gtag("config", ga4Id);
      }
      document.head.appendChild(script);
      if ((gtmId || ga4Id) && !document.getElementById("indexingo-consented-clarity")) {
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
  }, [gtmId, ga4Id]);
  return null;
}

declare global {
  interface Window {
    dataLayer?: AnalyticsDataLayerItem[];
    gtag?: (...args: unknown[]) => void;
  }
}
