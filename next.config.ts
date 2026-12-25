import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  allowedDevOrigins: [
    "thinkpad.tailcfb064.ts.net",
    "100.111.185.23",
    "100.111.185.23:3000",
    "localhost:3000",
  ],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async redirects() {
    return [
      {
        source: "/demo2",
        destination: "/studio",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
