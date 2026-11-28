import path from "node:path";
import type { NextConfig } from "next";

// The website also uses files outside apps/web: the shared engine (packages/engine)
// and the card data (data/). So the "root" is the whole repository.
const repoRoot = path.join(__dirname, "..", "..");

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  outputFileTracingRoot: repoRoot,
  turbopack: {
    root: repoRoot,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
