#!/usr/bin/env bash
# Testes de ponta a ponta no emulador Android com Maestro + Expo Go.
#
# 1. Sobe o emulador (AVD "treinos", headless) se nenhum estiver rodando e espera o boot.
# 2. Instala o Expo Go se faltar (APK em ~/Android/apks/).
# 3. Sobe o Metro (expo start, porta 8081) se não estiver rodando.
# 4. adb reverse tcp:8081 → o exp://127.0.0.1:8081 do emulador chega no Metro do PC.
# 5. Roda `maestro test .maestro/` (prints em e2e-artifacts/, ignorada pelo git) e, na
#    suíte completa, o roteiro de arrastar blocos (scripts/e2e-arrastar.sh).
# 6. Derruba o Metro e o emulador que ele mesmo subiu (sempre, mesmo em falha).
#
# Uso: npm run e2e                     (todos os roteiros)
#      npm run e2e -- .maestro/04-retomar.yaml   (um roteiro)
#      npm run e2e -- arrastar                   (só o roteiro de arrastar)
# Variáveis: AVD (padrão treinos), E2E_KEEP=1 (não derruba nada no fim).
set -euo pipefail

RAIZ="$(cd "$(dirname "$0")/.." && pwd)"
cd "$RAIZ"

export ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
export JAVA_HOME="${JAVA_HOME:-/usr/lib/jvm/java-21-openjdk-amd64}"
export PATH="$PATH:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$HOME/.maestro/bin"
export MAESTRO_CLI_NO_ANALYTICS=1
export EXPO_NO_TELEMETRY=1

AVD="${AVD:-treinos}"
PORTA=8081
ARTEFATOS="$RAIZ/e2e-artifacts"
EXPO_GO_APK="${EXPO_GO_APK:-$(ls "$HOME"/Android/apks/Expo-Go-*.apk 2>/dev/null | tail -n1 || true)}"
EMU_PID=""
METRO_PID=""

log() { echo "[e2e] $*"; }

for cmd in adb emulator maestro; do
  command -v "$cmd" >/dev/null || { log "comando '$cmd' não encontrado (veja ~/Android/E2E-SETUP.md)"; exit 1; }
done

limpar() {
  local status=$?
  if [ "${E2E_KEEP:-0}" = "1" ]; then
    log "E2E_KEEP=1: deixando emulador/Metro no ar"
    exit "$status"
  fi
  if [ -n "$METRO_PID" ]; then
    log "derrubando o Metro"
    kill -- "-$METRO_PID" 2>/dev/null || kill "$METRO_PID" 2>/dev/null || true
  fi
  if [ -n "$EMU_PID" ]; then
    log "desligando o emulador"
    adb emu kill >/dev/null 2>&1 || true
    sleep 3
    kill "$EMU_PID" 2>/dev/null || true
  fi
  exit "$status"
}
trap limpar EXIT INT TERM

mkdir -p "$ARTEFATOS"

# ---- 1. emulador ----
if adb devices | grep -qE '^emulator-[0-9]+\s+device'; then
  log "emulador já está rodando; reaproveitando"
else
  log "subindo o emulador $AVD (headless)"
  emulator -avd "$AVD" -no-window -no-audio -no-snapshot-save -gpu swiftshader_indirect \
    >"$ARTEFATOS/emulator.log" 2>&1 &
  EMU_PID=$!
fi
log "esperando o boot do Android"
timeout 300 adb wait-for-device
until [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = "1" ]; do
  if [ -n "$EMU_PID" ] && ! kill -0 "$EMU_PID" 2>/dev/null; then
    log "o emulador encerrou; veja $ARTEFATOS/emulator.log"
    exit 1
  fi
  sleep 2
done
# Desliga animações (deixa os roteiros mais estáveis).
adb shell settings put global window_animation_scale 0 || true
adb shell settings put global transition_animation_scale 0 || true
adb shell settings put global animator_duration_scale 0 || true
adb shell input keyevent KEYCODE_WAKEUP || true

# ---- 2. Expo Go ----
if ! adb shell pm list packages | grep -q host.exp.exponent; then
  [ -n "$EXPO_GO_APK" ] || { log "Expo Go não instalado e APK não encontrado em ~/Android/apks/"; exit 1; }
  log "instalando o Expo Go ($EXPO_GO_APK)"
  adb install -r "$EXPO_GO_APK"
fi

# ---- 3. Metro ----
if curl -fs "http://127.0.0.1:$PORTA/status" 2>/dev/null | grep -q packager-status:running; then
  log "Metro já está rodando na porta $PORTA; reaproveitando"
else
  log "subindo o Metro na porta $PORTA"
  CI=1 BROWSER=none setsid npx expo start --port "$PORTA" >"$ARTEFATOS/metro.log" 2>&1 &
  METRO_PID=$!
  for _ in $(seq 1 120); do
    curl -fs "http://127.0.0.1:$PORTA/status" 2>/dev/null | grep -q packager-status:running && break
    sleep 1
  done
  curl -fs "http://127.0.0.1:$PORTA/status" | grep -q packager-status:running \
    || { log "Metro não subiu; veja $ARTEFATOS/metro.log"; exit 1; }
fi

# Pré-aquece o bundle Android (o primeiro build do Metro é o mais demorado).
log "pré-compilando o bundle Android"
curl -fs -o /dev/null --max-time 600 \
  "http://127.0.0.1:$PORTA/node_modules/expo-router/entry.bundle?platform=android&dev=true&hot=false&lazy=true&transform.engine=hermes&transform.bytecode=1&transform.routerRoot=src%2Fapp&transform.reactCompiler=true&unstable_transformProfile=hermes-stable" \
  || log "aviso: não consegui pré-compilar o bundle (seguindo mesmo assim)"

# ---- 4. porta do Metro dentro do emulador ----
adb reverse "tcp:$PORTA" "tcp:$PORTA" >/dev/null

# ---- 5. Maestro ----
ALVOS=("$@")
ARRASTAR=0
if [ ${#ALVOS[@]} -eq 0 ]; then
  ALVOS=(.maestro/)
  ARRASTAR=1
elif [ "${ALVOS[*]}" = "arrastar" ]; then
  ALVOS=()
  ARRASTAR=1
fi
rm -rf "$ARTEFATOS/maestro" "$ARTEFATOS/maestro-arrastar" "$ARTEFATOS/prints"
STATUS=0
if [ ${#ALVOS[@]} -gt 0 ]; then
  log "rodando: maestro test ${ALVOS[*]}"
  maestro test --format junit --output "$ARTEFATOS/report.xml" \
    --test-output-dir "$ARTEFATOS/maestro" "${ALVOS[@]}" || STATUS=$?
fi
if [ "$ARRASTAR" = "1" ]; then
  log "rodando: arrastar blocos (scripts/e2e-arrastar.sh)"
  bash "$RAIZ/scripts/e2e-arrastar.sh" || STATUS=$?
fi

# Junta os prints (takeScreenshot) de todos os roteiros numa pasta só.
mkdir -p "$ARTEFATOS/prints"
find "$ARTEFATOS/maestro" "$ARTEFATOS/maestro-arrastar" -path '*takeScreenshot*' -name '*.png' \
  -exec cp {} "$ARTEFATOS/prints/" \; 2>/dev/null || true
if [ "$STATUS" -eq 0 ]; then
  log "sucesso — prints em e2e-artifacts/prints/, relatório em e2e-artifacts/report.xml"
else
  log "FALHOU (código $STATUS) — veja e2e-artifacts/maestro/ (logs, prints e hierarquia da tela)"
fi
exit "$STATUS"
