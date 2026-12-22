import type { NextConfig } from "next";

/**
 * LinkBio is a fully client-side app, so it is built as a static export (`next build` writes plain
 * HTML, CSS and JS to `out/`) and can be hosted on any static file host.
 */
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
