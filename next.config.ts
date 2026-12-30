import type { NextConfig } from "next";

// Next.js's own list of crawlers that need the title and main address in the page's
// <head> (node_modules/next/dist/shared/lib/router/utils/html-bots.js), plus Googlebot:
// Google ignores a main address (canonical) that arrives later, in the <body>.
const crawlers =
  /Googlebot|[\w-]+-Google|Google-[\w-]+|Chrome-Lighthouse|Slurp|DuckDuckBot|baiduspider|yandex|sogou|bitlybot|tumblr|vkShare|quora link preview|redditbot|ia_archiver|Bingbot|BingPreview|applebot|facebookexternalhit|facebookcatalog|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|SkypeUriPreview|Yeti|googleweblight/i;

const nextConfig: NextConfig = {
  cacheComponents: true,
  htmlLimitedBots: crawlers,
  partialPrefetching: true,
  experimental: {
    // The shop (/sw, /en) and the admin panel have separate root layouts,
    // so unknown addresses get one shared 404 page (src/app/global-not-found.tsx).
    globalNotFound: true,
  },
  // Old addresses: the earlier cargo page opens Air Cargo. There is no sea cargo, so its pages open the shop.
  async redirects() {
    return [
      { source: "/:lang(en|sw)/cargo", destination: "/:lang/air-cargo", permanent: false },
      { source: "/:lang(en|sw)/sea-cargo/:form*", destination: "/:lang", permanent: false },
    ];
  },
  images: {
    // Photos are already shrunk to ~1200px in the browser before upload,
    // so they are served straight from Supabase Storage (no image-optimisation quota used).
    unoptimized: true,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
