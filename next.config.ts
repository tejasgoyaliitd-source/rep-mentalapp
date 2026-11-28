import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  // Agents read prompts/*.md at runtime; make sure they ship with the API functions.
  outputFileTracingIncludes: {
    "/api/*": ["./prompts/**/*.md"],
  },
  partialPrefetching: true,
  reactCompiler: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
