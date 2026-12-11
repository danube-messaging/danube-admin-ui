#!/bin/sh
set -eu

GATEWAY_URL="${VITE_GATEWAY_BASE_URL:-}"
ESCAPED_URL=$(printf '%s' "$GATEWAY_URL" | sed 's/\\/\\\\/g; s/"/\\"/g')
cat <<EOF > /usr/share/nginx/html/config.js
window.__DANUBE_CONFIG__ = {
  VITE_GATEWAY_BASE_URL: "${ESCAPED_URL}"
};
EOF

