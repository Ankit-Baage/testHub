import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "DevCrew — Team Workspace",
    short_name: "DevCrew",
    description: "A shared workspace for assigning and tracking work across technical teams.",
    start_url: "/",
    display: "standalone",
    background_color: "#f5f6fb",
    theme_color: "#4f46e5",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
