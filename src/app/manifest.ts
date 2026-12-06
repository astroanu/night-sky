import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Night Sky",
    short_name: "Night Sky",
    description: "An interactive night sky for any place and time.",
    start_url: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#03050d",
    theme_color: "#03050d",
    icons: [
      { src: "/icon", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
