/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  // nao mostrar todos os fetches do axios que vao para o backend ou do socket do servidor
  logging: {
    fetches: {
      fullUrl: false,
    },
  },
}

export default nextConfig
