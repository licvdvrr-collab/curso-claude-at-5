#!/usr/bin/env bash
# Hook PreToolUse: impide que Claude lea archivos de entorno (.env, .env.local,
# .env.development, .env.production, ...).
#
# Recibe por stdin el JSON del evento. Si detecta una ruta a un archivo .env en
# los parámetros de la herramienta, sale con código 2 y el mensaje de stderr se
# devuelve a Claude como motivo del bloqueo.
#
# Se permiten las plantillas sin secretos: .env.example, .env.sample, .env.template.
# No depende de jq: analiza el JSON con grep/sed.

set -u

payload="$(cat)"

# Solo analizamos los parámetros de la herramienta (tool_input), no cwd ni transcript_path.
tool_input="$(printf '%s' "$payload" | sed -n 's/.*"tool_input"[[:space:]]*:[[:space:]]*//p')"
[ -z "$tool_input" ] && tool_input="$payload"

tool_name="$(printf '%s' "$payload" | sed -n 's/.*"tool_name"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p')"

# ".env" como nombre de archivo: precedido por inicio, separador de ruta, espacio,
# comilla, etc. (no por letras, para no confundirlo con "process.env"), con sufijos
# opcionales (.local, .development, ...) y seguido de un carácter que no forme parte del nombre.
matches="$(printf '%s' "$tool_input" \
  | grep -oE '(^|[^A-Za-z0-9_.-])\.env(\.[A-Za-z0-9_-]+)*([^A-Za-z0-9_.-]|$)' \
  | sed -E 's/^[^.]//; s/[^A-Za-z0-9_.-]$//')"

[ -z "$matches" ] && exit 0

blocked="$(printf '%s\n' "$matches" | grep -vE '^\.env\.(example|sample|template)$' | sort -u)"

if [ -n "$blocked" ]; then
  {
    echo "Bloqueado por el hook block-env-files: no está permitido leer archivos de entorno."
    echo "Herramienta: ${tool_name:-desconocida}"
    echo "Archivo(s) detectado(s): $(printf '%s' "$blocked" | tr '\n' ' ')"
    echo "Si necesitas saber qué variables existen, consulta .env.example o pregunta al usuario."
  } >&2
  exit 2
fi

exit 0
