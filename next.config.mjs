/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Gera um servidor autocontido em .next/standalone para imagem Docker enxuta.
  output: "standalone",
  // Pacotes nativos/servidor que não devem ser empacotados pelo bundler do servidor.
  serverExternalPackages: ["pg", "bcryptjs", "nodemailer"],
  eslint: {
    // O lint roda como passo separado (npm run lint); não bloqueia o build.
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;
