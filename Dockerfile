# Choose Node.js 20.18.0 as base image
FROM node:20.18.0-slim

# Set working directory
WORKDIR /usr/src/app

# Install required dependencies for Chrome/Puppeteer
RUN apt-get update && apt-get install -y \
    chromium \
    fonts-ipafont-gothic fonts-wqy-zenhei fonts-thai-tlwg fonts-kacst fonts-freefont-ttf fonts-liberation \
    ca-certificates \
    fontconfig locales gconf-service libasound2 libatk1.0-0 libc6 libcairo2 libcups2 \
    libdbus-1-3 libexpat1 libfontconfig1 libgcc1 libgconf-2-4 libgdk-pixbuf2.0-0 libglib2.0-0 \
    libgtk-3-0 libnspr4 libpango-1.0-0 libpangocairo-1.0-0 libstdc++6 libx11-6 libx11-xcb1 libxcb1 \
    libxcomposite1 libxcursor1 libxdamage1 libxext6 libxfixes3 libxi6 libxrandr2 libxrender1 libxss1 \
    libxtst6 lsb-release wget xdg-utils \
    --no-install-recommends \
    && rm -rf /var/lib/apt/lists/*

# Create a non-root user to run the application
RUN groupadd -r pptruser && useradd -r -g pptruser -G audio,video pptruser \
    && mkdir -p /home/pptruser/Downloads \
    && chown -R pptruser:pptruser /home/pptruser \
    && chown -R pptruser:pptruser /usr/src/app

# Set puppeteer to use installed chromium instead of downloading its own
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium
ENV DOCKER_ENV=true

# Copy package files and install dependencies
COPY package*.json ./
# Clear npm cache and ensure clean install
RUN npm cache clean --force && \
    npm ci && \
    npm list p-limit || true

# Copy the rest of the application
COPY . .

# Set environment variables for production
ENV NODE_ENV=production
ENV TZ=Asia/Kolkata
ENV PORT=3000
ENV LOG_DIR=logs
ENV LOG_LEVEL=error
# Disable all logging and console output for production
ENV DISABLE_LOGGING=true
ENV DISABLE_CONSOLE=true
ENV CONSOLE_STARTUP_MESSAGE=false

# Create logs and screenshots directories (Sav) and set permissions
RUN mkdir -p /usr/src/app/logs && \
    mkdir -p /usr/src/app/scraper/sav/screenshots && \
    chown -R pptruser:pptruser /usr/src/app && \
    chmod -R 755 /usr/src/app/logs && \
    chmod -R 777 /usr/src/app/scraper/sav/screenshots

# Quick verification for log directory
RUN echo "Verifying log directory permissions..." && \
    ls -la logs | cat && \
    touch logs/test.log && \
    rm logs/test.log

# Build the application
RUN npm run build && chown -R pptruser:pptruser .

# Switch to non-root user
USER pptruser

# Expose the port the app runs on
EXPOSE 3000

# Command to run the application
CMD ["node", "dist/index.js"]