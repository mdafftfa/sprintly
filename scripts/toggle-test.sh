#!/bin/bash
# Jalankan harness uji toggle di headless Chrome dan cetak hasilnya.
set -e
cd "$(dirname "$0")/../frontend"

# 1. Start dev server Vite di background
npx vite --port 5199 --strictPort >/tmp/vite-toggle-test.log 2>&1 &
VITE_PID=$!
trap "kill $VITE_PID 2>/dev/null" EXIT

# Tunggu server siap
for i in $(seq 1 30); do
  if curl -s http://localhost:5199/toggle-test.html >/dev/null; then break; fi
  sleep 0.5
done

# 2. Buka halaman uji di headless Chrome
google-chrome-stable --headless=new --disable-gpu --no-sandbox \
  --virtual-time-budget=30000 \
  --dump-dom "http://localhost:5199/toggle-test.html" > /tmp/toggle-dom.html 2>/tmp/toggle-chrome.log || true

# 3. Cetak hasil
echo "=== HASIL TOGGLE TEST ==="
grep -o 'class="result"[^>]*>[^<]*' /tmp/toggle-dom.html | sed 's/class="result"[^>]*>//' || echo "(tidak ada hasil)"
grep -o 'id="toggle-summary"[^>]*>[^<]*' /tmp/toggle-dom.html | sed 's/id="toggle-summary"[^>]*>//' || true

if grep -q 'data-pass="false"' /tmp/toggle-dom.html; then
  echo "=== ADA TEST GAGAL ==="
  exit 1
fi
echo "=== SEMUA PASS ==="
