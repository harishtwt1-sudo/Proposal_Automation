# ─── Stage 1: Install dependencies ───
FROM node:20-bookworm-slim AS deps

WORKDIR /app

# Install build tools needed for native modules (better-sqlite3)
RUN apt-get update && \
    apt-get install -y --no-install-recommends python3 make g++ && \
    rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json* ./
RUN npm ci --production && \
    npm cache clean --force

# ─── Stage 2: Production image ───
FROM node:20-bookworm-slim

# Install Chrome dependencies for Puppeteer (PDF generation)
RUN apt-get update && \
    apt-get install -y --no-install-recommends \
      wget gnupg ca-certificates \
      fonts-liberation fonts-noto-color-emoji fonts-freefont-ttf \
      libasound2 libatk-bridge2.0-0 libatk1.0-0 libcups2 \
      libdbus-1-3 libdrm2 libgbm1 libgtk-3-0 libnspr4 libnss3 \
      libxcomposite1 libxdamage1 libxfixes3 libxrandr2 libxss1 \
      libxtst6 xdg-utils && \
    # Install Google Chrome Stable
    wget -q -O - https://dl-ssl.google.com/linux/linux_signing_key.pub | gpg --dearmor -o /usr/share/keyrings/google-chrome.gpg && \
    echo "deb [arch=amd64 signed-by=/usr/share/keyrings/google-chrome.gpg] http://dl.google.com/linux/chrome/deb/ stable main" > /etc/apt/sources.list.d/google-chrome.list && \
    apt-get update && \
    apt-get install -y --no-install-recommends google-chrome-stable && \
    # Cleanup
    rm -rf /var/lib/apt/lists/* /tmp/* /var/tmp/*

# Tell Puppeteer to use system Chrome instead of downloading its own
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/google-chrome-stable

WORKDIR /app

# Copy production dependencies from stage 1
COPY --from=deps /app/node_modules ./node_modules

# Copy application source
COPY . .

# Ensure data directories exist
RUN mkdir -p pdfs uploads

# Expose port
EXPOSE 5000

# Healthcheck — pings the API every 30s
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://localhost:5000/api/health || exit 1

# Start: run migrations, seed, then launch server
CMD ["npm", "start"]
