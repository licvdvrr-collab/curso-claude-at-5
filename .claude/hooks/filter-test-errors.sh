#!/usr/bin/env bash
# Hook PreToolUse (Bash): detecta cuando se ejecutan tests y reescribe el comando
# para que su salida pase por filter-test-errors.mjs, de modo que a Claude solo le
# lleguen los bloques de error y el resumen (no las decenas de tests que pasan).
#
# Se hace en PreToolUse (y no en PostToolUse) porque un test que falla termina con
# código != 0, lo que dispara PostToolUseFailure, que no permite reemplazar la salida.
# Con "set -o pipefail" se conserva el código de salida original del comando.
#
# Detecta: npm/pnpm/yarn/bun [run] test[:xxx], vitest, jest, mocha, ng test, playwright test.
# No depende de jq: analiza el JSON con grep/sed.

set -u

payload="$(cat)"

command="$(printf '%s' "$payload" | node -e '
let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{
  try{const j=JSON.parse(s);process.stdout.write(String((j.tool_input&&j.tool_input.command)||""))}catch(e){}
})')"

[ -z "$command" ] && exit 0

# Ya filtrado, o con redirecciones/pipes propios que no conviene alterar.
case "$command" in
  *filter-test-errors*) exit 0 ;;
esac

test_pattern='(^|[;&|[:space:]])((npm|pnpm|yarn|bun)([[:space:]]+-[^[:space:]]+([[:space:]]+[^[:space:]-][^[:space:]]*)?)*[[:space:]]+(run[[:space:]]+)?test(:[A-Za-z0-9_-]+)?|vitest|jest|mocha|ng[[:space:]]+test|playwright[[:space:]]+test)([^A-Za-z0-9_-]|$)'

# "test:watch" y "vitest" sin "run" no terminan: no se filtran.
if ! printf '%s' "$command" | grep -qE "$test_pattern"; then
  exit 0
fi
if printf '%s' "$command" | grep -qE 'test:watch|--watch|(^|[[:space:]])watch([[:space:]]|$)'; then
  exit 0
fi

filter="${CLAUDE_PROJECT_DIR:-.}/.claude/hooks/filter-test-errors.mjs"

COMMAND="$command" FILTER="$filter" node -e '
const cmd = process.env.COMMAND, filter = process.env.FILTER.replace(/\\/g, "/");
const wrapped = "set -o pipefail; { " + cmd + "\n} 2>&1 | node \"" + filter + "\"";
process.stdout.write(JSON.stringify({
  hookSpecificOutput: {
    hookEventName: "PreToolUse",
    permissionDecision: "allow",
    permissionDecisionReason: "Salida de tests filtrada: solo errores y resumen",
    updatedInput: { command: wrapped }
  }
}));
'
exit 0
