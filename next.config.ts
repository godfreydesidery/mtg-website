import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // The shop (/sw, /en) and the admin panel have separate root layouts,
    // so unknown addresses get one shared 404 page (src/app/global-not-found.tsx).
    globalNotFound: true,
  },
  // The cargo pages used to start at /air-cargo. Old links and bookmarks still work.
  async redirects() {
    return [
      { source: "/:lang(en|sw)/air-cargo", destination: "/:lang/cargo", permanent: true },
      { source: "/:lang(en|sw)/sea-cargo", destination: "/:lang/cargo#sea", permanent: true },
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
