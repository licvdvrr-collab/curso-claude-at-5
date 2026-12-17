# Plan: {{titulo}}

## Metadatos

- **Fecha:** {{yyyy-MM-dd}}
- **Issue:** #{{num_issue}} — {{título de la issue}} ({{url de la issue}})
- **Rama:** `{{num_issue}}-{{breve_descripcion}}`
- **Tipo:** {{feat | fix | refactor | otro}}
- **Estado:** pendiente

## Tarea

{{Qué hay que hacer, en 2-4 frases.}}

## Contexto

{{Por qué se hace y qué código afecta. Cita rutas con `archivo:línea`.}}

## Alcance

**Incluido:**

- {{...}}

**Excluido:**

- {{...}}

## Lista de tareas

Se aplica TDD. Cada tarea dura entre 5 y 10 minutos y se hace en este orden:

1. **Test (rojo):** escribir el test y comprobar que falla por el motivo esperado.
2. **Código (verde):** escribir el código mínimo para que pase, con la suite del paquete en verde.
3. **Commit:** un commit por tarea con el test, el código y el plan con la tarea marcada.

Los mensajes siguen `.claude/commands/commit.md` y llevan el pie `Refs: #{{num_issue}}`.

Las tareas se agrupan por aplicación (paquete del monorepo). Cada grupo se puede implementar en paralelo por un subagente, salvo que declare dependencias. La numeración `T<n>` es global.

**Ejecución:** {{paralela (grupos independientes) | secuencial (hay dependencias entre aplicaciones)}}

### Aplicación: {{packages/api}}

**Depende de:** {{ninguna | otra aplicación y qué necesita de ella}}

- [ ] **T1. {{Título de la tarea}}**
  - Test (rojo): {{archivo de test y casos concretos; por qué fallan ahora}}
  - Código (verde): {{archivos y firmas que se tocan}}
  - Commit: `{{tipo}}({{ámbito}}): {{descripción en imperativo}}`

- [ ] **T2. {{Título de la tarea}}**
  - Test (rojo): {{...}}
  - Código (verde): {{...}}
  - Commit: `{{...}}`

### Aplicación: {{packages/web-admin}}

**Depende de:** {{ninguna | ...}}

- [ ] **T3. {{Título}}** (sin test: {{motivo, por ejemplo solo documentación}})
  - Cambio: {{...}}
  - Commit: `{{...}}`

(Si el plan afecta a una sola aplicación, deja un único grupo.)

## Criterios de aceptación

- [ ] {{Criterio verificable 1}}
- [ ] {{Criterio verificable 2}}
- [ ] La rama tiene un commit por tarea y cada commit de una tarea con código incluye su test.
- [ ] La suite de tests del paquete afectado pasa sin fallos.

## Dudas y decisiones

### Dudas para el usuario

1. {{Pregunta}}
   - Opciones: {{A / B}}
   - Respuesta:

### Decisiones tomadas por el agente

1. {{Decisión}}. Motivo: {{...}}
