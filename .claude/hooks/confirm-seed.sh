#!/usr/bin/env bash
# Hook PreToolUse: pide confirmación al usuario antes de ejecutar el script de seed
# (borra y repuebla la base de datos).
#
# Detecta, en comandos de Bash o PowerShell, cosas como:
#   npm run seed, npm run seed -w @resttek/api, pnpm seed, yarn seed,
#   tsx src/scripts/seed.ts, node dist/scripts/seed.js, ...
#
# Si lo detecta, devuelve permissionDecision "ask": Claude Code muestra el diálogo
# de confirmación aunque el comando estuviera permitido o en modo auto.
# No depende de jq: analiza el JSON con grep/sed.

set -u

payload="$(cat)"

tool_input="$(printf '%s' "$payload" | sed -n 's/.*"tool_input"[[:space:]]*:[[:space:]]*//p')"
[ -z "$tool_input" ] && tool_input="$payload"

# 1) Lanzar el script "seed" con un gestor de paquetes.
pm_pattern='(npm|pnpm|yarn|bun)([[:space:]]+[^[:space:];&|]+)*[[:space:]]+(run[[:space:]]+)?seed([^A-Za-z0-9_:-]|$)'
# 2) Ejecutar directamente el fichero de seed.
file_pattern='(tsx|ts-node|node|bun|deno)[^;&|]*seed\.(ts|js|mjs|cjs)'

if printf '%s' "$tool_input" | grep -qiE "$pm_pattern|$file_pattern"; then
  cat <<'EOF'
{
  "hookSpecificOutput": {
    "hookEventName": "PreToolUse",
    "permissionDecision": "ask",
    "permissionDecisionReason": "Vas a ejecutar el script de seed: borrará y volverá a poblar la base de datos. ¿Quieres continuar?"
  }
}
EOF
fi

exit 0
