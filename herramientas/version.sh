#!/bin/sh
# Pone en sw.js una versión nueva, calculada a partir del contenido de la app.
set -e
cd "$(dirname "$0")/.."
v=$(cat index.html app.js calculo.js ./*.json manifest.webmanifest fuentes/* iconos/* | sha256sum | cut -c1-10)
sed -i.bak "s/^const VERSION = .*/const VERSION = '$v';/" sw.js && rm sw.js.bak
echo "Versión $v"
