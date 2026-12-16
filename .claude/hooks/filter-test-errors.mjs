#!/usr/bin/env node
// Filtro de salida de tests (lo usa el hook filter-test-errors.sh).
// Lee la salida de vitest/jest por stdin y escribe solo lo relevante:
//   - elimina códigos ANSI, la cabecera RUN y las líneas de tests/ficheros que pasan (✓ / PASS)
//   - conserva los bloques de error (FAIL, AssertionError, stack traces, diffs) y el resumen final
// Si todo pasa, queda solo el resumen (Test Files / Tests / Duration).

import { readFileSync } from 'node:fs'

const raw = readFileSync(0, 'utf8')
const ansi = /\u001b\[[0-9;?]*[ -/]*[@-~]/g
const lines = raw.replace(ansi, '').replace(/\r/g, '').split('\n')

const passing = /^\s*(✓|√|✔|PASS\b)/
const header = /^\s*(RUN|DEV)\s+v?\d/

const kept = []
for (const line of lines) {
  if (passing.test(line) || header.test(line)) continue
  // colapsa líneas en blanco consecutivas
  if (line.trim() === '' && (kept.length === 0 || kept[kept.length - 1].trim() === '')) continue
  kept.push(line)
}

const out = kept.join('\n').trim()
const dropped = lines.length - kept.length
process.stdout.write(
  (out || raw.trim()) +
    (dropped > 0 ? `\n\n[filter-test-errors: omitidas ${dropped} líneas de tests correctos u opcionales]` : '') +
    '\n'
)
