/**
 * PostCSS configuration. Tailwind runs as a PostCSS plugin, and autoprefixer
 * adds vendor prefixes so our CSS works across browsers.
 */
const config = {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
};

export default config;
