import type { Metadata } from "next";
import { Builder } from "@/components/builder/builder";

export const metadata: Metadata = {
  title: "Builder",
  description:
    "Build your link-in-bio page with a live phone preview: add links, images, video, a countdown and an FAQ, pick a theme, then export one HTML file or a ZIP to host anywhere.",
  alternates: { canonical: "/builder/" },
};

export default function BuilderPage() {
  return <Builder />;
}
