import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

if (process.env.NODE_ENV === "development") {
  initOpenNextCloudflareForDev();
}

const nextConfig: NextConfig = {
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
