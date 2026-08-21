/** @type {import('next').NextConfig} */
const nextConfig = {
  // `postgres` is a Node-only package; keep it external so Next doesn't try to
  // bundle it for the edge/server runtime.
  experimental: {
    serverComponentsExternalPackages: ['postgres'],
  },
};

module.exports = nextConfig;
