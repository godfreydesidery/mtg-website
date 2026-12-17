import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // The shop (/sw, /en) and the admin panel have separate root layouts,
    // so unknown addresses get one shared 404 page (src/app/global-not-found.tsx).
    globalNotFound: true,
  },
  // Air and sea cargo moved to MNN Forwarding's website. Old links, bookmarks and
  // ads that point at the cargo pages here land on the matching page there.
  async redirects() {
    const mnn = "https://mnnforwardingcargo.com";
    return [
      { source: "/:lang(en|sw)/cargo", destination: `${mnn}/:lang`, permanent: true },
      { source: "/:lang(en|sw)/air-cargo/:form*", destination: `${mnn}/:lang/air-cargo`, permanent: true },
      { source: "/:lang(en|sw)/sea-cargo/:form*", destination: `${mnn}/:lang/sea-cargo`, permanent: true },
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
