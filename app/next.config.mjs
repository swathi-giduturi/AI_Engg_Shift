/** Static export: `next build` writes plain HTML to ./out, no server needed. */
const nextConfig = {
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
}
export default nextConfig
