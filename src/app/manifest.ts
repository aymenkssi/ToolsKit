import type { MetadataRoute } from "next";
import tokens from "../../replica/design/tokens.json";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Plainbench",
    short_name: "Plainbench",
    description: "Free tools for PDFs, images and text. They run on your device and keep working offline.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: tokens.color.bg,
    theme_color: tokens.color.accent,
    categories: ["productivity", "utilities"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Merge PDF", url: "/tools/merge-pdf/" },
      { name: "Image Compressor", url: "/tools/image-compressor/" },
      { name: "JSON Formatter", url: "/tools/json-formatter/" },
    ],
  };
}
