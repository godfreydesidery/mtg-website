"use client";

import { useState, useTransition } from "react";
import Link from "@/components/app-link";
import { slideColorClass, type PromoSlide, type SlideStatus } from "@/lib/slides";
import { deleteSlide, setSlideActive } from "../../actions";
import { dangerButton, secondaryButton } from "../../ui";

const STATUS: Record<SlideStatus, { label: string; className: string }> = {
  live: { label: "Showing now", className: "bg-leaf-50 text-leaf-700" },
  scheduled: { label: "Starts later", className: "bg-navy-50 text-navy-700" },
  ended: { label: "Ended", className: "bg-paper text-muted" },
  off: { label: "Off", className: "bg-paper text-muted" },
};

const day = (date: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));

function dates({ starts_on, ends_on }: PromoSlide) {
  if (starts_on && ends_on) return `${day(starts_on)} to ${day(ends_on)}`;
  if (starts_on) return `From ${day(starts_on)}`;
  if (ends_on) return `Until ${day(ends_on)}`;
  return "No end date";
}

export function SlideList({ slides }: { slides: { slide: PromoSlide; status: SlideStatus }[] }) {
  if (!slides.length) {
    return <p className="rounded-2xl border border-dashed border-line bg-white p-6 text-center text-sm text-muted">No slides of your own yet.</p>;
  }
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
      {slides.map(({ slide, status }) => <Row key={slide.id} slide={slide} status={status} />)}
    </ul>
  );
}

function Row({ slide, status }: { slide: PromoSlide; status: SlideStatus }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const run = (job: () => Promise<{ error?: string } | undefined>) =>
    startTransition(async () => setError((await job())?.error ?? ""));
  return (
    <li className={`flex flex-wrap items-center gap-3 p-3 ${pending ? "opacity-50" : ""}`}>
      <span className={`size-10 shrink-0 rounded-lg ${slideColorClass(slide.color)}`} aria-hidden="true" />
      <span className="min-w-48 flex-1">
        <span className="block font-semibold text-ink">{slide.title}</span>
        <span className="block text-sm text-muted">{slide.section === "sale" ? "Sale" : "New arrivals"} · {dates(slide)}</span>
      </span>
      <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${STATUS[status].className}`}>{STATUS[status].label}</span>
      <span className="flex gap-2">
        <button type="button" disabled={pending} onClick={() => run(() => setSlideActive(slide.id, !slide.is_active))} className={secondaryButton}>
          {slide.is_active ? "Turn off" : "Turn on"}
        </button>
        <Link href={`/admin/slides/${slide.id}`} className={secondaryButton}>Edit</Link>
        <button
          type="button"
          disabled={pending}
          onClick={() => { if (confirm(`Delete the slide "${slide.title}"?`)) run(() => deleteSlide(slide.id)); }}
          className={dangerButton}
        >
          Delete
        </button>
      </span>
      {error && <p role="alert" className="w-full text-sm text-red-700">{error}</p>}
    </li>
  );
}
