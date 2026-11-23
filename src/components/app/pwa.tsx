"use client";

import { useEffect } from "react";

/** Registers the app service worker (APP-131). Production only, so local development never serves a cached offline page. */
export function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/app-sw.js").catch(() => {});
  }, []);
  return null;
}
