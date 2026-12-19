import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  images: {
    unoptimized: true,
  },
  turbopack: {
    resolveAlias: {
      // unzipper (via ExcelJS) optionally imports the AWS SDK for S3 streams; tools never use it.
      "@aws-sdk/client-s3": "./lib/empty-module.ts",
    },
  },
};

export default nextConfig;
