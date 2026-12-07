/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  // Publicación en subcarpeta (p. ej. yeisen.dev/lux): ver src/lib/base.ts.
  ...(process.env.NEXT_PUBLIC_BASE_PATH ? { basePath: process.env.NEXT_PUBLIC_BASE_PATH.replace(/\/+$/, '') } : {}),
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
  eslint: { ignoreDuringBuilds: false },
};
export default nextConfig;
