import type { NextConfig } from "next";

// A fully static site: every page is built from the repo's research files at build time,
// and Vercel rebuilds it whenever the GitHub jobs push new results.
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
