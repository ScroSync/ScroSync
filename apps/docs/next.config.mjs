import { createMDX } from 'fumadocs-mdx/next';

const withMDX = createMDX();

/** @type {import('next').NextConfig} */
const config = {
  reactStrictMode: true,
  // Plain files in out/, so any static host can serve the docs. The build script adds /docs/<page>.md next to each page.
  output: 'export',
  images: { unoptimized: true },
};

export default withMDX(config);
