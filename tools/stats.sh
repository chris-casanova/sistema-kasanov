#!/bin/sh
# Every number quoted in the README comes from this script. Run it from the repo root: sh tools/stats.sh
set -e
APP="index.html js/adaptadores.js js/nucleo.js js/idioma/en.js js/piezas/listas.js js/piezas/rumbo.js js/piezas/cronica.js css/listas.css css/rumbo.css css/cronica.css"
PUB="js/runtime.js js/demo.js js/publico.js css/publico.css"
echo "App version (core):            $(grep -o 'APP_V="v[0-9]*"' js/nucleo.js | cut -d'"' -f2)"
echo "App files:                     $(echo $APP | wc -w | tr -d ' ')"
echo "App size, bytes:               $(cat $APP | wc -c | tr -d ' ')"
echo "  index.html, bytes:           $(wc -c < index.html | tr -d ' ')"
echo "App lines (html+js+css):       $(cat $APP | wc -l | tr -d ' ')"
echo "Public layer, lines:           $(cat $PUB | wc -l | tr -d ' ') (local platform, demo data in 2 languages, start screen and tour)"
echo "English catalog entries:       $(grep -c '^\"' js/idioma/en.js | tr -d ' ')"
echo "Pieces with a manifest:        $(grep -l 'PIEZA(' js/piezas/*.js | wc -l | tr -d ' ')"
echo "Collections in the backup:     $(grep -o 'const RESP_COLS=\[[^]]*\]' index.html | tr ',' '\n' | wc -l | tr -d ' ')"
echo "Files that call the platform:  $(grep -l 'window.claude.use' $APP | tr '\n' ' ')"
echo "Smoke test checks:             run 'npm test' (last line prints the count)"
if command -v node >/dev/null; then
  node -e "const r=require('./docs/test-report-v76.json');const n=r.pruebas.reduce((a,p)=>a+(p.comprobaciones||0),0);console.log('Private suite (report):        '+r.pruebas.length+' test files, '+r.pruebas.filter(p=>p.estado==='OK').length+' OK, '+n+' counted checks, '+r.seg+' s, build '+r.huella)"
fi
