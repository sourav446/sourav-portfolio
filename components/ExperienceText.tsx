"use client";

import { useEffect, useRef } from "react";
import { experienceLabel } from "@/lib/experience";

/**
 * Live experience text ("1 yr 10 mos"). Pages are prerendered at deploy time, so the HTML holds
 * the value from that day; as soon as the page opens in the browser it is replaced with today's
 * value, so it is always current without redeploying.
 */
export default function ExperienceText({ style = "short", className }: { style?: "short" | "long"; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.textContent = experienceLabel(new Date(), style);
  }, [style]);
  return (
    // The deploy-time value and today's may differ; the effect above swaps in today's.
    <span ref={ref} className={className} suppressHydrationWarning>
      {experienceLabel(new Date(), style)}
    </span>
  );
}
