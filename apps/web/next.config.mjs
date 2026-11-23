/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ["@siteryze/shared"],
  async rewrites() {
    const api = process.env.API_URL ?? "http://localhost:4000";
    return [{ source: "/api/:path*", destination: `${api}/api/:path*` }];
  },
};

export default nextConfig;
