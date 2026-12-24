import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      // Assignment-specified route aliases.
      { source: "/dashboard/request-pickup", destination: "/dashboard/requests/new", permanent: false },
      { source: "/admin/categories", destination: "/admin/dashboard/categories", permanent: false },
      { source: "/admin/areas", destination: "/admin/dashboard/service-areas", permanent: false },
      { source: "/admin/requests", destination: "/admin/dashboard/requests", permanent: false },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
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
