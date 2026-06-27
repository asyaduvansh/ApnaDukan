import type { Config } from 'tailwindcss';

/**
 * Tailwind CSS configuration.
 *
 * `content` tells Tailwind which files to scan for class names so it can strip
 * unused CSS. We are mobile-first, so we rely on Tailwind's default breakpoints
 * (sm, md, lg...) and design for small screens first, then scale up.
 */
const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {},
  },
  plugins: [],
};

export default config;
