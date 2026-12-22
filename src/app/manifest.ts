import type { MetadataRoute } from "next";
import { appManifest } from "@/kit/manifest";
import { siteConfig } from "@/lib/site";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return appManifest("linkbio", { description: siteConfig.description, themeColor: "#ffc4dc", backgroundColor: "#ffc4dc" });
}
