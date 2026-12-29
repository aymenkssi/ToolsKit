import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

// Google AdSense, and Google's consent message for visitors in Europe, which AdSense shows.
// Only these hosts are added: the tools themselves never send files anywhere.
const ads = [
  "https://pagead2.googlesyndication.com",
  "https://*.googlesyndication.com",
  "https://*.google.com",
  "https://*.gstatic.com",
  "https://*.doubleclick.net",
  "https://*.googleadservices.com",
  "https://*.adtrafficquality.google",
].join(" ");

const csp = [
  "default-src 'self'",
  // wasm-unsafe-eval lets workers compile WebAssembly (PDF image decoders); it does not allow eval().
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${isDev ? " 'unsafe-eval'" : ""} ${ads}`,
  "style-src 'self' 'unsafe-inline'",
  // Ads show images from many advertisers' hosts.
  "img-src 'self' blob: data: https:",
  `frame-src ${ads}`,
  // The audio and video tools play back files from memory.
  "media-src 'self' blob:",
  "font-src 'self'",
  `connect-src 'self'${isDev ? " ws:" : ""} ${ads}`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  trailingSlash: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      // The web app manifest is for browsers, not a page to list in search results.
      { source: "/manifest.webmanifest", headers: [{ key: "X-Robots-Tag", value: "noindex" }] },
    ];
  },
};

export default nextConfig;
