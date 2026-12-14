import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Static export for GitHub Pages (no server at runtime).
  output: "export",
  images: {
    unoptimized: true,
  },
  env: {
    // Public Turnstile site key, inlined at build time. Accepts the NEXT_PUBLIC_ name
    // (CI) or the plain TURNSTILE_SITE_KEY name (local .env.local).
    // Never map TURNSTILE_SECRET_KEY here: anything in `env` ships to the browser.
    NEXT_PUBLIC_TURNSTILE_SITE_KEY:
      process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || process.env.TURNSTILE_SITE_KEY || "",
  },
};

export default nextConfig;
