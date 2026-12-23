import type { NextConfig } from "next";

// Nest server. The browser never calls it directly: everything goes through the
// rewrites below, so requests stay same-origin and the httpOnly refresh cookie
// (set by the server with Path=/auth) is a first-party cookie.
const API_URL = process.env.API_URL ?? "http://localhost:3000";

const nextConfig: NextConfig = {
  // self-contained server for the Docker image
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  allowedDevOrigins: ["192.168.18.218"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    return [
      // kept 1:1 so the cookie path /auth matches what the browser sees
      { source: "/auth/:path*", destination: `${API_URL}/auth/:path*` },
      { source: "/api/:path*", destination: `${API_URL}/:path*` },
    ];
  },
};

export default nextConfig;
