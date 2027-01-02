/** Google Analytics (GA4) tag of the shop. Not a secret: it is in the page of every visitor. */
export const GA_ID = "G-JPY21XM3SV";

/** Off on a developer's computer and on Vercel preview links, so only real visits are counted. */
export const analyticsEnabled = process.env.NODE_ENV === "production" && process.env.VERCEL_ENV !== "preview";
