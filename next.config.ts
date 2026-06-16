import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  // 鎖定工作根目錄，避免 Turbopack 被外層的 package-lock.json 誤判
  turbopack: { root: path.join(__dirname) },
};

export default nextConfig;
