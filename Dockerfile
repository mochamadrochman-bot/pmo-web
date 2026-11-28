# ---- build
FROM node:22-alpine AS deps
WORKDIR /app
COPY package*.json ./
# npm ci butuh package-lock.json; fallback ke npm install kalau belum ada
RUN npm ci --omit=dev || npm install --omit=dev --no-audit --no-fund

# ---- runtime
FROM node:22-alpine
ENV NODE_ENV=production
# Zona waktu sama dengan spreadsheet dan Apps Script lama; tesseract-ocr & poppler-utils untuk OCR PDF gratis berpresisi tinggi.
RUN apk add --no-cache tzdata tesseract-ocr tesseract-ocr-data-eng tesseract-ocr-data-ind poppler-utils
ENV TZ=Asia/Bangkok
WORKDIR /app

# wget dipakai healthcheck, sudah ada di busybox
COPY --from=deps /app/node_modules ./node_modules
COPY src ./src
COPY views ./views
COPY db ./db
COPY legacy ./legacy
COPY public ./public
COPY package.json ./

USER node
EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=8s --start-period=45s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/health || exit 1

CMD ["node", "src/server.js"]
