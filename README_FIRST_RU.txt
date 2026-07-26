GLOWUP AI V10 — ГОТОВО ДЛЯ GITHUB И RENDER

1. Распакуйте ZIP.
2. Загрузите ВСЕ файлы и папки из архива в корень GitHub-репозитория.
3. В Render создайте Web Service из этого репозитория.
4. Root Directory: оставить пустым.
5. Build Command: npm install --omit=dev --no-audit --no-fund
6. Start Command: npm start

Проект запускается даже без DATABASE_URL, APP_SECRET и ADMIN_PASSWORD:
используются безопасные стартовые значения и временная база в памяти.
Если заданная PostgreSQL-база временно недоступна, сайт автоматически
переключится на память, чтобы деплой не падал.

Админка: /admin
Email: admin@glowup.ai
Пароль: GlowUpAdmin!2026

Дизайн public/ не изменён.
Для постоянного хранения пользователей позже подключите PostgreSQL,
установите USE_MEMORY_DATABASE=false и задайте DATABASE_URL.
