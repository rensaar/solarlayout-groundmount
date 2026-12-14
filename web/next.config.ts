import type { NextConfig } from "next";

// The reference app's configuration (rensaar-ui-ref-impl-app/next.config.ts).
const nextConfig: NextConfig = {
  // A static shell prerendered at build time; request-time parts stream in
  // behind <Suspense>. Reads are cached with "use cache".
  // A local profile builds into its own folder, so that 2 dev servers run
  // from 1 checkout (ADR 029). Next.js owns the folder and may empty it.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  cacheComponents: true,
  partialPrefetching: true,
  typedRoutes: true,
  reactCompiler: true,
  // Tailwind CSS through Turbopack's loader (Next.js 16.5's default setup).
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
