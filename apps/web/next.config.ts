import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@platform/types', '@platform/validation', '@platform/shared'],
};

export default nextConfig;
