import type { MetadataRoute } from "next";
import { withBasePath } from "@/lib/paths";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  const rootUrl = withBasePath("/");

  return {
    name: "ParlaSubito — Client-Ready Italian",
    short_name: "ParlaSubito",
    description:
      "Mobile-first offline Italian learning app for fast client communication (EN / AR).",
    start_url: rootUrl,
    scope: rootUrl,
    display: "standalone",
    orientation: "portrait",
    background_color: "#f6f8f7",
    theme_color: "#0f766e",
    icons: [
      {
        src: withBasePath("/icons/icon-192.png"),
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: withBasePath("/icons/icon-512.png"),
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: withBasePath("/icons/icon.svg"),
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
