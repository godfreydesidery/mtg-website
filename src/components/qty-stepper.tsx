"use client";

import { MAX_QTY } from "@/lib/shop";

/** − [ 2 ] + quantity control. Big enough to tap on a phone. */
export function QtyStepper({
  value,
  onChange,
  labels,
  size = "md",
}: {
  value: number;
  onChange: (qty: number) => void;
  labels: { qty: string; decrease: string; increase: string };
  size?: "sm" | "md";
}) {
  const box = size === "sm" ? "h-9 w-9" : "h-12 w-12";
  const set = (n: number) => onChange(Math.max(1, Math.min(MAX_QTY, Math.round(n) || 1)));
  return (
    <div className="inline-flex items-stretch overflow-hidden rounded-lg border border-line bg-white" role="group" aria-label={labels.qty}>
      <button type="button" onClick={() => set(value - 1)} disabled={value <= 1} aria-label={labels.decrease} className={`${box} text-lg font-bold text-ink hover:bg-paper disabled:opacity-40`}>
        −
      </button>
      <input
        value={value}
        onChange={(e) => set(Number(e.target.value.replace(/\D/g, "")))}
        inputMode="numeric"
        aria-label={labels.qty}
        className={`${size === "sm" ? "h-9 w-11 text-sm" : "h-12 w-14 text-base"} border-x border-line text-center font-semibold text-ink focus:outline-none`}
      />
      <button type="button" onClick={() => set(value + 1)} disabled={value >= MAX_QTY} aria-label={labels.increase} className={`${box} text-lg font-bold text-ink hover:bg-paper disabled:opacity-40`}>
        +
      </button>
    </div>
  );
}
