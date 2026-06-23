import type { NextConfig } from "next";

const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:8082";

const nextConfig: NextConfig = {
  reactStrictMode: false, // useEffect tidak dipanggil 2x di dev (hindari double WS connect)
  async rewrites() {
    // Proxy /api/* ke backend Spring agar browser & backend same-origin
    // (cookie HttpOnly + SameSite=Lax terkirim tanpa CORS). WebSocket TIDAK lewat
    // proxy ini — client konek langsung ke ws://backend (lihat NEXT_PUBLIC_WS_URL).
    return [
      {
        source: "/api/:path*",
        destination: `${BACKEND_URL}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
