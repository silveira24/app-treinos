#!/usr/bin/env bash
# Roteiro E2E de arrastar blocos da ficha (chamado pelo scripts/e2e.sh, com o
# emulador, o Metro e o `adb reverse` já prontos).
#
# O Maestro não tem "segurar e arrastar" (o `swipe` começa a mover na hora), então:
# 1. Maestro prepara a ficha e abre o detalhe (.maestro/arrastar/1-preparar.yaml);
# 2. lemos a posição dos cartões na tela (uiautomator dump, resource-id = testID);
# 3. `adb shell input draganddrop` segura o bloco 1 e solta abaixo do bloco 2;
# 4. Maestro confere a nova ordem (.maestro/arrastar/2-conferir.yaml).
set -euo pipefail

RAIZ="$(cd "$(dirname "$0")/.." && pwd)"
cd "$RAIZ"
ARTEFATOS="$RAIZ/e2e-artifacts"
SAIDA="$ARTEFATOS/maestro-arrastar"

log() { echo "[e2e-arrastar] $*"; }

# Centro (x y) e base (y2) do elemento com o resource-id dado, a partir do dump da tela.
limites() {
  adb shell uiautomator dump /sdcard/tela.xml >/dev/null
  adb shell cat /sdcard/tela.xml | tr '>' '\n' | grep "resource-id=\"$1\"" | head -n1 \
    | sed -E 's/.*bounds="\[([0-9]+),([0-9]+)\]\[([0-9]+),([0-9]+)\]".*/\1 \2 \3 \4/'
}

maestro test --test-output-dir "$SAIDA" .maestro/arrastar/1-preparar.yaml

read -r x1 y1 x2 y2 <<<"$(limites bloco-1)"
read -r _ _ _ b2 <<<"$(limites bloco-2)"
[ -n "${b2:-}" ] || { log "não achei os cartões bloco-1/bloco-2 na tela"; exit 1; }
origem_x=$(( (x1 + x2) / 2 )); origem_y=$(( (y1 + y2) / 2 ))
destino_y=$(( b2 - 20 ))
log "arrastando bloco-1 ($origem_x,$origem_y) até y=$destino_y"
adb shell input draganddrop "$origem_x" "$origem_y" "$origem_x" "$destino_y" 2500
sleep 2

maestro test --test-output-dir "$SAIDA" .maestro/arrastar/2-conferir.yaml
log "ok: ordem nova na tela e gravada"
