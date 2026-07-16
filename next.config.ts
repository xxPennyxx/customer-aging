import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["better-sqlite3", "mssql", "pdfkit"],
};

export default nextConfig;
