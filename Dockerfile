# Dockerfile
#
# Builds the container image for the Next.js app.
#
# For the FOUNDATION phase we run Next.js in development mode (hot reload) so
# `docker compose up` gives an instant feedback loop. The compose file mounts
# our source code into the container so edits on the host show up live.
#
# A production-optimised build (using Next.js `output: 'standalone'`) will be
# wired up in a later phase.

FROM node:22-alpine

# Where our app lives inside the container.
WORKDIR /app

# Install dependencies first (separate layer) so Docker can cache them and only
# re-install when package.json / lock file actually change.
COPY package.json package-lock.json* ./
RUN npm install

# Copy the rest of the source. In dev, compose overlays this with a bind mount.
COPY . .

# Next.js dev server listens on port 3000.
EXPOSE 3000

# Default command: start the dev server, bound to 0.0.0.0 so it is reachable
# from outside the container.
CMD ["npm", "run", "dev", "--", "-H", "0.0.0.0"]
