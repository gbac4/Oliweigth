#!/bin/sh
# Contrôles rapides avant chaque envoi (mêmes que la CI). Installation :
#   printf '#!/bin/sh\nexec sh tools/avant-envoi.sh\n' > .git/hooks/pre-push && chmod +x .git/hooks/pre-push
set -e
for f in js/*.js sw.js; do node --check "$f"; done
node tools/lint.mjs >/dev/null || { node tools/lint.mjs; exit 1; }
npx --yes prettier@3 --print-width 120 --single-quote --no-bracket-spacing --check "js/*.js" sw.js css/app.css
