---
name: implement-plan
description: Implementa un plan de plans/ (generado con plan-feature) tarea a tarea con TDD estricto, en una rama nueva sacada de development, con un commit por tarea y validando al final los criterios de aceptación. Usar solo cuando el usuario indique explícitamente qué plan hay que implementar.
argument-hint: <ruta o nombre del plan en plans/>
---

Implementa el plan indicado por el usuario: $ARGUMENTS

## 0. Sin plan no se toca nada

- Si `$ARGUMENTS` está vacío o no identifica un plan de forma inequívoca, pregunta al usuario qué plan quiere implementar (puedes listar los archivos de `plans/` como opciones) y **detente**. No crees ramas, no edites archivos y no hagas commits hasta que el usuario lo indique.
- Acepta una ruta (`plans/20261215-12-auth-jwt.md`), un nombre de archivo o un número de issue. Si hay varios candidatos, pregunta.
- Lee el plan completo antes de empezar. Si tiene **Dudas para el usuario** sin responder, enuméralas y pregunta si continuar con las decisiones del agente o esperar respuesta. No sigas hasta que conteste.

## 1. Preparar la rama

1. Lee el nombre de la rama en el campo **Rama** de los metadatos del plan. Si no existe, pregunta y detente.
2. Ejecuta `git status`. Si hay cambios sin commitear, muéstralos y pregunta qué hacer (stash, commit aparte o cancelar). No los mezcles con la implementación.
3. Asegura que existe `development`:
   - Comprueba en local y en remoto: `git branch --list development` y `git ls-remote --heads origin development` (si hay remoto).
   - Si existe solo en remoto, créala en local siguiéndola: `git switch --track origin/development`.
   - Si no existe, créala desde `main` o, si no hay `main`, desde `master`: `git switch -c development <main|master>`. Si no existe ninguna de las dos, pregunta y detente.
4. Crea la rama del plan desde `development`: `git switch -c <rama> development`.
   - Si la rama ya existe, no la recrees: pregunta si reanudar el trabajo en ella (en ese caso cámbiate a ella y continúa por la primera tarea sin marcar).
5. No hagas `push` salvo que el usuario lo pida.

## 2. Implementar las tareas con TDD estricto

Recorre la **Lista de tareas** en orden, **una tarea cada vez**, saltando las que ya estén marcadas `- [x]`. Para cada tarea:

1. **Red**: escribe primero el test (Vitest, junto al código, siguiendo las convenciones de `CLAUDE.md` y `docs/`). Ejecútalo y comprueba que **falla por el motivo esperado** (no por un error de sintaxis o de import mal escrito). Si pasa sin haber escrito código, el test no prueba nada: corrígelo.
2. **Green**: escribe el código mínimo para que el test pase. Ejecuta el test y después la suite del paquete afectado (por ejemplo `npm test` en `packages/api`) para comprobar que no rompes nada.
3. **Refactor**: limpia el código y los tests si hace falta, manteniendo todo en verde.
4. **Marca la tarea** en el archivo del plan: cambia `- [ ]` por `- [x]` en esa tarea.
5. **Commit**: un commit por tarea que incluya el test, el código y el plan actualizado.
   - Sigue las reglas de formato del comando `commit` (`.claude/commands/commit.md`): Conventional Commits, tipo según el plan o el cambio, ámbito del monorepo, descripción en imperativo y en minúsculas, pie `Refs: #<issue>` y la línea de atribución.
   - **No preguntes al usuario por el mensaje** (ignora el paso de confirmación de `commit.md`): redacta el mensaje y haz el commit directamente para no bloquear el desarrollo.
   - Añade con `git add` solo los archivos de esa tarea. Nunca archivos sensibles (`.env`, credenciales, `.claude/settings.local.json`).

Casos especiales:

- **Tareas sin código que probar** (documentación, configuración, "ejecutar la suite"): no inventes tests artificiales. Haz el cambio, verifica lo que se pueda (build, lint, suite) y marca y commitea igual.
- **Tareas solo de tests** (por ejemplo "tests de X" para código que ya existe o que hizo la tarea anterior): escribe los tests y comprueba que fallan si rompes temporalmente el código que prueban; así sabes que prueban algo.
- **Bloqueos**: si una tarea no se puede completar (el plan es incorrecto, falta información, un test no se puede poner en verde tras intentos razonables), no la marques. Detente y explica al usuario el problema y las opciones. No te saltes tareas en silencio ni desactives tests para avanzar.
- Si para completar una tarea necesitas desviarte del plan, hazlo solo si es menor y anótalo en **Decisiones tomadas por el agente** del plan, dentro del mismo commit.

## 3. Validar los criterios de aceptación

Cuando todas las tareas estén marcadas:

1. Recorre los **Criterios de aceptación** uno a uno y valida cada uno con evidencia real: ejecutar la suite, un test concreto, un `grep`, una petición contra la app, etc.
2. Marca `- [x]` cada criterio según lo validas. Si un criterio falla, no lo marques: corrige el problema con el mismo ciclo TDD (test que falla → código → verde) y vuelve a validarlo.
3. Cambia el campo **Estado** de los metadatos del plan a `completado` (o `bloqueado` si queda algún criterio sin cumplir).
4. Haz un commit final con el plan actualizado (y las correcciones, si las hubo), con el mismo criterio que en el paso 2 (por ejemplo `docs(plans): marca criterios de aceptación de #<issue>`), sin preguntar por el mensaje.

## 4. Resumen final

Al terminar, da al usuario un resumen breve:

- Rama creada y rama de origen (indica si hubo que crear `development`).
- Tareas completadas y número de commits.
- Criterios de aceptación validados y, si alguno no se cumple, cuál y por qué.
- Decisiones o desviaciones respecto al plan.
- Siguiente paso sugerido (por ejemplo, revisar el diff, hacer `push` o abrir un PR).

## 5. Aviso en Slack

Al terminar la implementación (tras el commit final del paso 3), publica un mensaje en el canal de Slack `curso-cc5` con el servidor MCP `slack` (configurado en `.mcp.json`):

1. Obtén el ID del canal con `mcp__slack__slack_list_channels`, buscando el canal cuyo nombre sea `curso-cc5`. Si la lista viene paginada, sigue el cursor hasta encontrarlo.
2. Publica el mensaje con `mcp__slack__slack_post_message` usando ese `channel_id`. Contenido del mensaje:
   - Que se ha terminado de implementar el plan de la issue `#<issue>`.
   - Ruta del plan y rama de trabajo.
   - Tareas completadas y número de commits.
   - Estado final del plan (`completado` o `bloqueado`) y, si queda algún criterio de aceptación sin cumplir, cuál.

   Ejemplo:

   ```
   :white_check_mark: Implementación terminada para la issue #<issue>
   • Plan: plans/<nombre>.md
   • Rama: <rama> (desde development)
   • Tareas: <completadas>/<total> · Commits: <n>
   • Estado: completado
   ```

   Si el estado es `bloqueado`, usa `:warning:` en lugar de `:white_check_mark:` e indica el criterio que falla.
3. Si la implementación se detiene por un **bloqueo** antes de terminar, no envíes este aviso: el usuario ya está en la conversación para decidir.
4. Si el canal no existe, el servidor `slack` no está disponible o la publicación falla, no reintentes en bucle ni bloquees el trabajo: indica al usuario que no se ha podido enviar el aviso y el motivo.
