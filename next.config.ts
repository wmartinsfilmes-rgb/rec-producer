import type { NextConfig } from "next";

// ERP interno: todas as telas dependem do usuário logado, então são renderizadas a cada pedido.
const nextConfig: NextConfig = {
  poweredByHeader: false,
  // O pacote "prisma" é a linha de comando (migrations); não vai junto com o sistema publicado.
  outputFileTracingExcludes: { "*": ["node_modules/prisma/**", "node_modules/.pnpm/prisma@*/**"] },
  // PDFs anexados aos roteiros (até 3 de 10 MB) vão junto com o formulário.
  experimental: { serverActions: { bodySizeLimit: "32mb" } },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
