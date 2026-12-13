#!/usr/bin/env bash
# One command to install, process images, build the frontend and start the backend.
set -e
cd "$(dirname "$0")"
PORT="${PORT:-3001}"
echo "==> Installing backend packages";  (cd backend && npm install --no-audit --no-fund)
echo "==> Installing frontend packages"; (cd frontend && npm install --no-audit --no-fund)
echo "==> Building React app";           (cd frontend && npm run build)
echo "==> Enhancing images";             (cd backend && npm run process)
echo "==> Starting app at http://localhost:${PORT}"
cd backend && PORT="$PORT" npm start
