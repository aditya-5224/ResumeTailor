FROM node:20-alpine

# Chromium renders the PDF; fonts give Times/Arial/Calibri-compatible metrics so the PDF matches the preview.
RUN apk add --no-cache curl chromium nss freetype harfbuzz ca-certificates ttf-liberation font-carlito font-noto \
 && fc-cache -f

ENV PUPPETEER_SKIP_DOWNLOAD=true \
    PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium-browser \
    NODE_ENV=production

WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .

RUN addgroup -g 1001 -S nodejs && adduser -S backend -u 1001 && chown -R backend:nodejs /app
USER backend

EXPOSE 5000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 CMD curl -f http://localhost:5000/api/test || exit 1
CMD ["npm", "start"]
