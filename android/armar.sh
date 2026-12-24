#!/usr/bin/env bash
# Arma la app de Android (juego/app/fortines.apk) con las herramientas de Android, sin Gradle ni librerías.
#   ANDROID_HOME=...      SDK con platforms;android-35 y build-tools;35.0.0
#   FORTINES_FIRMA=...    carpeta con fortines.jks y clave.txt (NO va al repositorio, que es público).
# Solo hace falta rearmarla si cambia algo de esta carpeta: el juego se actualiza solo adentro de la app.
set -euo pipefail
cd "$(dirname "$0")"
BT="$ANDROID_HOME/build-tools/35.0.0"; JAR="$ANDROID_HOME/platforms/android-35/android.jar"
rm -rf salida; mkdir -p salida/{clases,dex,assets/juego} ../juego/app
(cd ../juego && find . -type f ! -path './app/*' -exec cp --parents {} ../android/salida/assets/juego/ \;)
"$BT/aapt2" compile --dir res -o salida/res.zip
"$BT/aapt2" link -I "$JAR" --manifest AndroidManifest.xml -A salida/assets --java salida/gen \
  --min-sdk-version 26 --target-sdk-version 35 --version-code "${CODIGO:-1}" --version-name "${VERSION:-1.0}" -o salida/base.apk salida/res.zip
javac -nowarn -Xlint:-options -encoding UTF-8 --release 17 -cp "$JAR" -d salida/clases $(find codigo salida/gen -name '*.java')
"$BT/d8" --release --min-api 26 --lib "$JAR" --output salida/dex $(find salida/clases -name '*.class')
(cd salida/dex && zip -q ../base.apk classes.dex)
"$BT/zipalign" -f -P 16 4 salida/base.apk salida/lista.apk
"$BT/apksigner" sign --ks "$FORTINES_FIRMA/fortines.jks" --ks-pass "file:$FORTINES_FIRMA/clave.txt" --out ../juego/app/fortines.apk salida/lista.apk
rm -f ../juego/app/fortines.apk.idsig
"$BT/apksigner" verify --print-certs ../juego/app/fortines.apk | head -2
ls -l ../juego/app/fortines.apk
