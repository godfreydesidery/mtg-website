"use client";

import { useEffect } from "react";

/** Put on a page whose address is secret: stops Google Analytics (see google-analytics.tsx). */
export function PrivatePage() {
  useEffect(() => {
    (window as Window & { __privatePageSeen?: boolean }).__privatePageSeen = true;
  }, []);
  return null;
}
