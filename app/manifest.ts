import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "DevCrew â€” Team Workspace",
    short_name: "Task Management Center",
    description: "A shared workspace for assigning and tracking work across technical teams.",
    start_url: "/",
    display: "standalone",
    background_color: "#f5f6fb",
    theme_color: "#4f46e5",
    icons: [
      {
        src: "/logo__login.png",
        sizes: "44x44",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}

