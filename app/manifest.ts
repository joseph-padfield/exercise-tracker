import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return { name: "Exercise Tracker", short_name: "Training", start_url: "/", scope: "/", display: "standalone", background_color: "#f4f6f2", theme_color: "#173d32",
    icons: [192,512].map(size => ({ src: "/icon-" + size + ".png", sizes: size + "x" + size, type: "image/png" })) };
}
