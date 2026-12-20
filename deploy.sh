#!/usr/bin/env bash
# DentalCare AI — production deploy script (Linux server with Docker + Docker Compose v2)
# Usage:
#   bash deploy.sh            # HTTP only (port 80 by default)
#   bash deploy.sh --https    # HTTP + HTTPS using docker-compose.https.yml
set -euo pipefail
cd "$(dirname "$0")"

COMPOSE=(docker compose -f docker-compose.prod.yml)
if [ "${1:-}" = "--https" ]; then
  if [ ! -f deploy/nginx-https.conf ]; then
    echo "❌ deploy/nginx-https.conf پیدا نشد."
    echo "   ابتدا: cp deploy/nginx-https.conf.example deploy/nginx-https.conf"
    echo "   سپس دامنه و مسیر گواهی‌ها را ویرایش کنید و fullchain.pem و privkey.pem را در deploy/certs/ قرار دهید."
    exit 1
  fi
  if [ ! -f deploy/certs/fullchain.pem ] || [ ! -f deploy/certs/privkey.pem ]; then
    echo "❌ گواهی SSL پیدا نشد: deploy/certs/fullchain.pem و deploy/certs/privkey.pem را قرار دهید."
    exit 1
  fi
  COMPOSE+=(-f docker-compose.https.yml)
  shift
fi

if [ ! -f .env ]; then
  echo "❌ فایل .env پیدا نشد."
  echo "   ابتدا اجرا کنید: cp .env.production.example .env"
  echo "   سپس تمام مقادیر CHANGE_ME را با رمزهای امن جایگزین کنید (openssl rand -hex 32)."
  exit 1
fi

if grep -Eq '^[[:space:]]*[^#[:space:]].*CHANGE_ME' .env; then
  echo "❌ هنوز مقادیر CHANGE_ME در فایل .env وجود دارد. ابتدا آن‌ها را جایگزین کنید:"
  grep -En '^[[:space:]]*[^#[:space:]].*CHANGE_ME' .env || true
  exit 1
fi

if ! command -v docker >/dev/null 2>&1; then
  echo "❌ Docker نصب نیست."
  exit 1
fi

echo "🔨 در حال ساخت ایمیج‌ها و راه‌اندازی سرویس‌ها (ممکن است چند دقیقه طول بکشد)…"
"${COMPOSE[@]}" up -d --build

echo "⏳ در انتظار سالم شدن API…"
API_CID="$("${COMPOSE[@]}" ps -q api)"
STATUS="starting"
for _ in $(seq 1 90); do
  STATUS="$(docker inspect --format '{{.State.Health.Status}}' "$API_CID" 2>/dev/null || echo starting)"
  if [ "$STATUS" = "healthy" ]; then
    break
  fi
  sleep 2
done

if [ "$STATUS" != "healthy" ]; then
  echo "❌ API در زمان مقرر سالم نشد. ۵۰ خط آخر لاگ:"
  "${COMPOSE[@]}" logs --tail=50 api || true
  exit 1
fi

SEED="$(grep -E '^SEED_DEMO_DATA=' .env | tail -n 1 | cut -d= -f2 | tr -d '[:space:]' || true)"
if [ "$SEED" = "true" ]; then
  echo "🌱 در حال اجرای seed داده‌های نمونه (idempotent)…"
  "${COMPOSE[@]}" exec -T api npm run prisma:seed
fi

echo ""
echo "✅ استقرار با موفقیت انجام شد."
"${COMPOSE[@]}" ps
APP_URL="$(grep -E '^APP_URL=' .env | tail -n 1 | cut -d= -f2- | tr -d '\r' || true)"
echo ""
echo "🌐 آدرس وب: ${APP_URL:-http://SERVER_IP}"
echo "📚 مستندات API: ${APP_URL:-http://SERVER_IP}/api/docs"
