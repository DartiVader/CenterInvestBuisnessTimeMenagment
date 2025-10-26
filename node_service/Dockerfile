# Используем Ubuntu с Node.js 22
FROM node:22-slim

# Устанавливаем Chromium и зависимости
RUN apt-get update && apt-get install -y \
    chromium \
    ca-certificates \
    fonts-liberation \
    libappindicator1 \
    libasound2 \
    libatk-bridge2.0-0 \
    libatk1.0-0 \
    libcairo2 \
    libcups2 \
    libdbus-1-3 \
    libexpat1 \
    libfontconfig1 \
    libgbm1 \
    libglib2.0-0 \
    libgtk-3-0 \
    libnspr4 \
    libnss3 \
    libpango-1.0-0 \
    libpangocairo-1.0-0 \
    libx11-6 \
    libx11-xcb1 \
    libxcb1 \
    libxcomposite1 \
    libxcursor1 \
    libxdamage1 \
    libxext6 \
    libxfixes3 \
    libxi6 \
    libxrandr2 \
    libxrender1 \
    libxss1 \
    libxtst6 \
    xdg-utils \
    && rm -rf /var/lib/apt/lists/*

# Переменные окружения для Puppeteer ПЕРЕД npm install
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium

# Устанавливаем рабочую директорию
WORKDIR /app

# Копируем package.json
COPY package.json .

# Устанавливаем зависимости Node.js
RUN npm install

# Копируем код приложения
COPY routing-service.js .

# Открываем порт 3000
EXPOSE 3000

# Запускаем приложение
CMD ["node", "routing-service.js"]
