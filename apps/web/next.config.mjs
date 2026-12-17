/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ["@siteryze/shared"],
  // Keep the development badge clear of the sidebar's workspace card (bottom-left).
  devIndicators: { position: "bottom-right" },
  async rewrites() {
    const api = process.env.API_URL ?? "http://localhost:4000";
    return [{ source: "/api/:path*", destination: `${api}/api/:path*` }];
  },
};

export default nextConfig;
