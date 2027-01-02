// Slides the owner makes in /admin/slides for offers and holidays. They show above
// "On sale now" or "New arrivals" on the home page. Used by the website and the admin.

export type SlideSection = "sale" | "new";

export const SLIDE_SECTIONS: { value: SlideSection; label: string }[] = [
  { value: "sale", label: "Sale (Shop now opens the products on sale)" },
  { value: "new", label: "New arrivals (Shop now opens the new products)" },
];

/** Background colours to choose from. White text is easy to read on all of them. */
export const SLIDE_COLORS = {
  pink: { label: "Pink", className: "bg-[#a80f45]" },
  red: { label: "Red", className: "bg-red-700" },
  orange: { label: "Orange", className: "bg-[#a84300]" },
  brown: { label: "Brown", className: "bg-[#7a2e00]" },
  green: { label: "Green", className: "bg-leaf-700" },
  teal: { label: "Teal", className: "bg-[#0b5563]" },
  blue: { label: "Blue", className: "bg-navy-700" },
  purple: { label: "Purple", className: "bg-[#5b2a86]" },
  black: { label: "Black", className: "bg-[#1a1a1a]" },
} as const;

export type SlideColor = keyof typeof SLIDE_COLORS;
export const isSlideColor = (value: string): value is SlideColor => Object.hasOwn(SLIDE_COLORS, value);
export const slideColorClass = (color: string) => `${SLIDE_COLORS[isSlideColor(color) ? color : "red"].className} text-white`;

export type PromoSlide = {
  id: number;
  section: SlideSection;
  kicker: string;
  kicker_sw: string;
  title: string;
  title_sw: string;
  body: string;
  body_sw: string;
  photo: string | null;
  color: string;
  /** First and last day it shows, "2027-02-14" (Dar es Salaam time). Empty = no limit. */
  starts_on: string | null;
  ends_on: string | null;
  is_active: boolean;
};

export const SLIDE_COLUMNS =
  "id, section, kicker, kicker_sw, title, title_sw, body, body_sw, photo, color, starts_on, ends_on, is_active";

/** Today's date in Dar es Salaam, "2027-01-31". */
export const todayInDar = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Dar_es_Salaam" }).format(new Date());

export type SlideStatus = "live" | "scheduled" | "ended" | "off";

export function slideStatus(s: Pick<PromoSlide, "is_active" | "starts_on" | "ends_on">, today: string): SlideStatus {
  if (!s.is_active) return "off";
  if (s.ends_on && s.ends_on < today) return "ended";
  if (s.starts_on && s.starts_on > today) return "scheduled";
  return "live";
}

/** The slide's words in one language (English where Swahili is empty), with {percent} as today's biggest discount. */
export function slideWords(s: PromoSlide, locale: "en" | "sw", percent: number) {
  const fill = (en: string, sw: string) => ((locale === "sw" && sw) || en).replaceAll("{percent}", String(percent));
  return { kicker: fill(s.kicker, s.kicker_sw), title: fill(s.title, s.title_sw), text: fill(s.body, s.body_sw) };
}
