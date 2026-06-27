/**
 * Next.js configuration.
 *
 * We keep this minimal for the foundation phase. `output: 'standalone'` makes
 * production Docker images small and self-contained (Next copies only the files
 * it needs to run). PWA/service-worker wiring will be added in a later phase.
 */
/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  reactStrictMode: true,
};

export default nextConfig;
