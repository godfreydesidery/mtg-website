"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import Link from "@/components/app-link";
import { ArrowRightIcon } from "@/components/icons";

export type Slide = { kicker: string; title: string; text: string; photo?: string; className: string };

const SECONDS = 6;

/**
 * Slides that all open the same page (the sale or the new arrivals). Visitors swipe
 * or use the dots; it also moves by itself, except while someone is pointing at it or
 * using it, after they press pause, and for visitors who ask for reduced motion.
 */
export function Slideshow({
  slides,
  href,
  cta,
  label,
  labels,
}: {
  slides: Slide[];
  href: string;
  cta: string;
  label: string;
  labels: { slide: string; pause: string; play: string };
}) {
  const track = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);
  const [busy, setBusy] = useState(false);

  const show = (i: number) => {
    const el = track.current;
    // Scrolls only the slides, never the page.
    el?.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  };

  useEffect(() => {
    if (paused || busy || slides.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setTimeout(() => {
      if (!document.hidden) show((current + 1) % slides.length);
    }, SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [current, paused, busy, slides.length]);

  return (
    <div
      role="group"
      aria-roledescription="carousel"
      aria-label={label}
      className="relative"
      onPointerEnter={() => setBusy(true)}
      onPointerLeave={() => setBusy(false)}
      onFocus={() => setBusy(true)}
      onBlur={() => setBusy(false)}
    >
      <div
        ref={track}
        onScroll={(e) => setCurrent(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {slides.map((s, i) => (
          <div key={i} inert={i !== current} className="flex w-full shrink-0 snap-start snap-always">
            <SlideCard slide={s} button={cta} href={href} />
          </div>
        ))}
      </div>

      {slides.length > 1 && (
        <div className="absolute bottom-2 left-4 z-10 flex items-center sm:left-10">
          {slides.map((_, i) => (
            <button key={i} type="button" onClick={() => show(i)} aria-label={`${labels.slide} ${i + 1}`} aria-current={i === current} className="grid h-9 place-items-center px-1.5">
              <span className={`block h-2.5 rounded-full bg-white transition-all ${i === current ? "w-7" : "w-2.5 opacity-60"}`} />
            </button>
          ))}
          <button type="button" onClick={() => setPaused(!paused)} aria-label={paused ? labels.play : labels.pause} className="ml-1 grid size-9 place-items-center text-white">
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="size-4">
              <path d={paused ? "M7 4v16l13-8z" : "M6 4h4v16H6zM14 4h4v16h-4z"} />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}

/** One slide. Without href (the preview in the admin) the button is only a picture of one. */
export function SlideCard({ slide, button, href }: { slide: Slide; button: string; href?: string }) {
  const buttonClass = "mt-5 inline-flex items-center gap-2 bg-white px-5 py-3 text-xs font-bold uppercase tracking-wide text-navy-900";
  return (
    <div className={`relative flex w-full items-center overflow-hidden px-6 pb-14 pt-8 sm:px-12 lg:min-h-80 ${slide.className}`}>
      <div className="relative z-10 w-[62%] break-words sm:w-[58%]">
        {slide.kicker && <p className="text-xs font-bold uppercase tracking-wider opacity-90 sm:text-sm">{slide.kicker}</p>}
        <h3 className="mt-2 line-clamp-3 text-2xl font-extrabold leading-tight sm:text-4xl">{slide.title}</h3>
        {slide.text && <p className="mt-2 text-sm leading-relaxed opacity-90 sm:text-base">{slide.text}</p>}
        {href ? (
          <Link href={href} className={`${buttonClass} hover:bg-navy-50`}>{button} <ArrowRightIcon /></Link>
        ) : (
          <span className={buttonClass}>{button} <ArrowRightIcon /></span>
        )}
      </div>
      {slide.photo && (
        <div className="absolute right-4 top-1/2 aspect-square w-[30%] max-w-64 -translate-y-1/2 rotate-3 bg-white shadow-xl sm:right-12">
          <Image src={slide.photo} alt="" fill sizes="(min-width: 768px) 256px, 30vw" className="object-contain p-3" />
        </div>
      )}
    </div>
  );
}
