#!/bin/zsh
set -eu
cd -- "$(dirname -- "$0")"
url="http://127.0.0.1:${BOOK_PORT:-8137}/"
if /usr/bin/curl -fsS "$url" 2>/dev/null | /usr/bin/grep -q 'Книжная мастерская'; then
  /usr/bin/open "$url"
  exit 0
fi
echo "Оставьте это окно открытым, пока работаете в редакторе."
echo "Чтобы остановить сервер, нажмите Ctrl+C."
(sleep 1; /usr/bin/open "$url") &
exec /usr/bin/python3 server.py
