import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Strict mode double-mounts effects in dev, which would open and close the
  // realtime connection twice when a game room loads.
  reactStrictMode: false,
};

export default nextConfig;
