// Business details shown across the website. Change them here.
export const site = {
  name: "MTG General Store and Logistics",
  // The company as registered: shown in the footer of every page and on the Contact
  // page (Meta and other ad platforms check the website for it).
  legalName: "MTG GENERAL SUPPLIERS LTD",
  registrationNo: "104686",
  registeredOffice: "Kilimanjaro Road, Moshi Town, Tanzania",
  shortName: "MTG",
  tagline: "General Store and Logistics",
  phoneDisplay: "+255 688 523 141",
  phone: "+255688523141",
  whatsapp: "255688523141", // international format, digits only
  email: "info@mtgsuppliers.com",
  area: "Kijitonyama", // the written address is in each language's text (address in src/lib/i18n.ts)
  mapQuery: "Mpakani A, Kijitonyama, Dar es Salaam, Tanzania",
  // The live site is on www (the address without it redirects there), so links and
  // search engines are always given www, even if the setting leaves it out.
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.mtgsuppliers.com").replace(/\/$/, "").replace("://mtgsuppliers.com", "://www.mtgsuppliers.com"),
};

export function whatsappLink(message?: string) {
  const base = `https://wa.me/${site.whatsapp}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

const tsh = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** "TSh 380,000", or the "Call for price" text (passed in, in the visitor's language) when empty. */
export function formatPrice(price: number | null, callForPrice = "Call for price") {
  return price == null ? callForPrice : `TSh ${tsh.format(price)}`;
}
