/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The shared package ships TypeScript source (no build step), so Next compiles it too.
  transpilePackages: ['@bits/shared'],
  // Firebase Admin is Node-only; never bundle it.
  serverExternalPackages: ['firebase-admin'],
  poweredByHeader: false,
  experimental: {
    optimizePackageImports: ['framer-motion'],
  },
  async headers() {
    /*
     * A second layer of static headers. CSP is deliberately NOT here: it needs a
     * per-request nonce, so it is set in `middleware.ts`.
     */
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
          { key: 'X-Permitted-Cross-Domain-Policies', value: 'none' },
        ],
      },
      {
        // Never let a ticket image or an API response be cached by a shared proxy.
        source: '/api/(.*)',
        headers: [{ key: 'Cache-Control', value: 'no-store, max-age=0' }],
      },
    ];
  },
};

export default nextConfig;
