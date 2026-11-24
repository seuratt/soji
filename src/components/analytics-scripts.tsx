"use client";

import { useEffect, useState } from "react";
import Script from "next/script";
import { hasAnalyticsConsent } from "@/lib/cookie-consent";

const GA_MEASUREMENT_ID = "G-LHJS54P6PH";
const CLARITY_PROJECT_ID = "xtx5zr0exc";

export function AnalyticsScripts() {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only state (storage, cookie or URL) read once after mount so the first client render matches the server HTML
    setEnabled(hasAnalyticsConsent());

    function onConsentChange(e: Event) {
      const detail = (e as CustomEvent<{ analytics: boolean }>).detail;
      setEnabled(detail.analytics);
    }

    window.addEventListener("soji-cookie-consent-changed", onConsentChange);
    return () => window.removeEventListener("soji-cookie-consent-changed", onConsentChange);
  }, []);

  if (!enabled) return null;

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
        strategy="afterInteractive"
      />
      <Script id="ga4-init" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          window.gtag = function(){dataLayer.push(arguments);}; var gtag = window.gtag;
          gtag('js', new Date());
          gtag('config', '${GA_MEASUREMENT_ID}');
        `}
      </Script>
      <Script id="clarity-init" strategy="afterInteractive">
        {`
          (function(c,l,a,r,i,t,y){
              c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
              t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
              y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
          })(window, document, "clarity", "script", "${CLARITY_PROJECT_ID}");
        `}
      </Script>
    </>
  );
}
