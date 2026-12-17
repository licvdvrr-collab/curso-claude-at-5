---
name: implement-plan
description: Implementa el plan de una issue de GitHub (publicado como comentario por plan-feature) tarea a tarea con TDD estricto, usando git worktrees (con subagentes en paralelo si el plan agrupa tareas por aplicación), un commit por tarea, y deja la PR lista para revisar. Usar solo cuando el usuario indique explícitamente qué issue hay que implementar.
argument-hint: <num_issue>
---

Implementa el plan de la issue de GitHub indicada por el usuario: $ARGUMENTS

## 0. Sin issue y sin plan no se toca nada

- El usuario **tiene que indicar la issue** (número o URL). Si `$ARGUMENTS` está vacío o no identifica una issue, pregúntalo y **detente**. No elijas issues por tu cuenta ni las busques para decidir cuál implementar.
- Comprueba que `gh` está autenticado (`gh auth status`). Si no, díselo al usuario y detente.
- Lee la issue: `gh issue view <num_issue> --json number,title,body,labels,state,url,comments`.
- **El plan debe existir en la issue.** Busca entre los comentarios uno cuya primera línea sea `<!-- plan-feature:issue-<num_issue> -->`.
  - Si **no existe**: no implementes nada. No crees ramas, worktrees, archivos ni commits. Dile al usuario que la issue `#<num_issue>` no tiene plan y que debe generarlo antes con `plan-feature <num_issue>`. **Detente.**
  - Si existe, usa el más reciente. Es la fuente de verdad: si difiere de `plans/<nombre>.md` en local, manda el comentario.
- Lee el plan completo. Si tiene **Dudas para el usuario** sin responder, enuméralas y pregunta si continuar con las decisiones del agente o esperar respuesta. No sigas hasta que conteste.

## 1. Preparar la rama de integración y los worktrees

Todo el trabajo se hace en **git worktrees**, nunca en el árbol de trabajo principal. Así el usuario sigue pudiendo usar su checkout mientras se implementa.

1. Lee el nombre de la rama en el campo **Rama** de los metadatos del plan (`<rama>`, formato `<num_issue>-<breve_descripcion>`). Si no existe, pregunta y detente.
2. Ejecuta `git status` en el checkout principal. Los cambios sin commitear no se tocan (los worktrees no los arrastran), pero avisa al usuario si afectan a los archivos del plan.
3. Asegura que existe `development`:
   - Comprueba en local y en remoto: `git branch --list development` y `git ls-remote --heads origin development`.
   - Si existe solo en remoto: `git fetch origin development:development`.
   - Si no existe, créala desde `main` (o `master`) **sin cambiar de rama**: `git branch development <main|master>`. Si no existe ninguna, pregunta y detente.
4. Carpeta de worktrees: `../<nombre-del-repo>-worktrees/` (junto al repo, fuera de él, para no ensuciarlo ni necesitar `.gitignore`).
5. Crea el **worktree de integración** con la rama del plan, sacada de `development`:
   `git worktree add ../<repo>-worktrees/<rama> -b <rama> development`
   - Si la rama o el worktree ya existen, no los recrees: pregunta si reanudar el trabajo ahí y continúa por la primera tarea sin marcar.
6. Guarda el plan en el worktree de integración como `plans/<nombre>.md` (si no está ya en la rama, créalo a partir del comentario de la issue) y haz un commit inicial `docs(plans): añade plan de #<num_issue>` si el archivo es nuevo.

## 2. Elegir modo de ejecución

Mira los grupos `### Aplicación: ...` de la **Lista de tareas** y el campo **Ejecución**:

- **Un solo grupo, o grupos con dependencias (`secuencial`)** → modo directo: trabaja tú en el worktree de integración, grupo a grupo y tarea a tarea (sección 3).
- **Varios grupos independientes (`paralela`)** → modo paralelo con subagentes (sección 4).

## 3. Modo directo: implementar tareas con TDD estricto

Trabajando dentro del worktree de integración (`cd` a su ruta o usa rutas absolutas), recorre las tareas **una cada vez**, saltando las ya marcadas `- [x]`. Para cada tarea:

1. **Red**: escribe primero el test (Vitest, junto al código, siguiendo las convenciones de `CLAUDE.md` y `docs/`). Ejecútalo y comprueba que **falla por el motivo esperado** (no por un error de sintaxis o de import mal escrito). Si pasa sin haber escrito código, el test no prueba nada: corrígelo.
2. **Green**: escribe el código mínimo para que el test pase. Ejecuta el test y después la suite del paquete afectado (por ejemplo `npm test` en `packages/api`) para comprobar que no rompes nada.
3. **Refactor**: limpia el código y los tests si hace falta, manteniendo todo en verde.
4. **Marca la tarea** en `plans/<nombre>.md` del worktree: cambia `- [ ]` por `- [x]`.
5. **Commit**: un commit por tarea que incluya el test, el código y el plan actualizado (ver "Reglas de commit").

## 4. Modo paralelo: subagentes con un worktree cada uno

Un subagente por grupo de aplicación, cada uno en su propio worktree, para que trabajen de forma independiente sin pisarse.

1. **Un worktree por subagente**, creado desde la rama de integración (que ya incluye el plan):
   `git worktree add ../<repo>-worktrees/<rama>--<app> -b <rama>--<app> <rama>`
   (`<app>` = nombre corto del paquete, por ejemplo `api`, `web-admin`).
2. **Lanza todos los subagentes en un único mensaje** (varias llamadas a `Agent` a la vez) para que corran en paralelo. El prompt de cada uno debe ser autosuficiente e incluir:
   - Ruta absoluta de **su** worktree: debe trabajar solo ahí y no tocar el checkout principal ni los worktrees de los demás.
   - Número de issue, resumen del plan, y las tareas literales de su grupo (con test, código y mensaje de commit), incluido el contrato con otras aplicaciones si lo hay.
   - El procedimiento TDD de la sección 3 (rojo → verde → refactor → commit por tarea) y las "Reglas de commit".
   - **No debe editar `plans/<nombre>.md`** (lo marca el orquestador al integrar; así no hay conflictos) ni hacer `push` ni abrir PR.
   - Debe devolver: tareas completadas, hashes de commit, resultado de la suite de su paquete, y bloqueos o desviaciones.
3. **Integra** cuando termine cada subagente (en el worktree de integración): `git merge --no-ff <rama>--<app> -m "merge: integra <app> de #<num_issue>"`. Mantiene un commit por tarea en el historial.
   - Si hay conflictos, resuélvelos tú en el worktree de integración; si no son triviales, explica el problema al usuario.
   - Tras cada merge, marca en el plan las tareas de ese grupo como `- [x]` y haz commit `docs(plans): marca tareas de <app> de #<num_issue>`.
4. Con todo integrado, ejecuta la suite de **cada** paquete afectado en el worktree de integración para detectar roturas entre aplicaciones. Si algo falla, corrígelo con TDD en el worktree de integración.
5. Si un subagente se bloquea, no marques sus tareas; detente y explica el problema y las opciones al usuario. Los grupos ya integrados se conservan.
6. Si los grupos son `secuenciales`, usa el modo directo (sección 3) o lanza los subagentes por oleadas respetando `Depende de`, integrando cada oleada antes de lanzar la siguiente.

## Reglas de commit (modo directo y subagentes)

- Sigue el comando `commit` (`.claude/commands/commit.md`): Conventional Commits, tipo según el plan, ámbito del monorepo, descripción en imperativo y en minúsculas, pie `Refs: #<num_issue>` y la línea de atribución.
- **No preguntes al usuario por el mensaje** (ignora el paso de confirmación de `commit.md`): redacta el mensaje y haz el commit directamente.
- Añade con `git add` solo los archivos de esa tarea. Nunca archivos sensibles (`.env`, credenciales, `.claude/settings.local.json`).

Casos especiales:

- **Tareas sin código que probar** (documentación, configuración): no inventes tests artificiales. Haz el cambio, verifica lo que se pueda (build, lint, suite) y commitea igual.
- **Tareas solo de tests**: escribe los tests y comprueba que fallan si rompes temporalmente el código que prueban.
- **Bloqueos**: si una tarea no se puede completar (el plan es incorrecto, falta información, un test no se puede poner en verde tras intentos razonables), no la marques. Detente y explica al usuario el problema y las opciones. No te saltes tareas en silencio ni desactives tests para avanzar.
- **Desviaciones menores** del plan: anótalas en **Decisiones tomadas por el agente** del plan, dentro del mismo commit (en modo paralelo, el subagente las devuelve y las anota el orquestador al integrar).

## 5. Validar los criterios de aceptación

Cuando todas las tareas estén marcadas, en el worktree de integración:

1. Recorre los **Criterios de aceptación** uno a uno y valida cada uno con evidencia real: ejecutar la suite, un test concreto, un `grep`, una petición contra la app, etc.
2. Marca `- [x]` cada criterio según lo validas. Si uno falla, no lo marques: corrígelo con el mismo ciclo TDD y vuelve a validarlo.
3. Cambia el campo **Estado** del plan a `completado` (o `bloqueado` si queda algún criterio sin cumplir).
4. Commit final con el plan actualizado (y correcciones, si las hubo), por ejemplo `docs(plans): marca criterios de aceptación de #<num_issue>`, sin preguntar por el mensaje.

## 6. Dejar la PR lista para revisar

Si el estado es `completado`:

1. Desde el worktree de integración: `git push -u origin <rama>`. (El usuario ha pedido explícitamente dejar la PR preparada, así que el push de esta rama está autorizado; no hagas push de ninguna otra ni fuerces.)
2. Crea la PR contra `development` **como PR normal, no borrador**, para que esté lista para revisar:
   `gh pr create --base development --head <rama> --title "<tipo>(<ámbito>): <descripción>" --body-file <archivo temporal>`
   - Título en Conventional Commits, coherente con la issue.
   - Cuerpo: resumen del cambio, lista de tareas y aplicaciones afectadas, cómo se ha probado (suites ejecutadas y resultado), decisiones o desviaciones respecto al plan, y `Closes #<num_issue>`.
   - Termina el cuerpo con `🤖 Generated with [Claude Code](https://claude.com/claude-code)`.
   - Si ya existe una PR para la rama, no crees otra: el push la actualiza; indica su URL.
3. Comprueba con `gh pr view <rama> --json url,state,isDraft,mergeable` que está abierta, no es borrador y no tiene conflictos.
4. **No mergees la PR** ni la apruebes: queda a la espera de revisión.
5. Comenta en la issue con el enlace a la PR: `gh issue comment <num_issue> --body "Implementación lista para revisar en <url de la PR>"`.

Si el estado es `bloqueado`, no abras la PR como lista para revisar: explica al usuario qué criterio falla y pregunta cómo seguir (puedes ofrecer abrirla como borrador).

## 7. Limpieza de worktrees

Con la PR creada, elimina los worktrees y ramas de subagente, que ya están integrados: `git worktree remove ../<repo>-worktrees/<rama>--<app>` y `git branch -d <rama>--<app>`. Conserva el worktree de integración hasta que la PR se revise, por si hay que atender comentarios, e indica su ruta al usuario. Si un worktree tiene cambios sin commitear, no lo borres con `--force`: avisa.

## 8. Resumen final

Da al usuario un resumen breve:

- Issue, rama de integración (desde `development`; indica si hubo que crear `development`) y ruta del worktree.
- Modo usado (directo o paralelo, con los subagentes y worktrees creados).
- Tareas completadas y número de commits.
- Criterios de aceptación validados y, si alguno no se cumple, cuál y por qué.
- Decisiones o desviaciones respecto al plan.
- URL de la PR y su estado (lista para revisar).

## 9. Aviso en Slack

Al terminar (tras abrir la PR), publica un mensaje en el canal de Slack `curso-cc5` con el servidor MCP `slack` (configurado en `.mcp.json`):

1. Obtén el ID del canal con `mcp__slack__slack_list_channels`, buscando el canal cuyo nombre sea `curso-cc5`. Si la lista viene paginada, sigue el cursor hasta encontrarlo.
2. Publica el mensaje con `mcp__slack__slack_post_message` usando ese `channel_id`. Contenido:
   - Que se ha terminado de implementar el plan de la issue `#<num_issue>`.
   - Rama de trabajo y enlace a la PR lista para revisar.
   - Tareas completadas y número de commits.
   - Estado final del plan (`completado` o `bloqueado`) y, si queda algún criterio sin cumplir, cuál.

   Ejemplo:

   ```
   :white_check_mark: Implementación terminada para la issue #<num_issue>
   • PR lista para revisar: <url>
   • Rama: <rama> (desde development)
   • Tareas: <completadas>/<total> · Commits: <n>
   • Estado: completado
   ```

   Si el estado es `bloqueado`, usa `:warning:` en lugar de `:white_check_mark:` e indica el criterio que falla.
3. Si la implementación se detiene por un **bloqueo** antes de terminar, no envíes este aviso: el usuario ya está en la conversación para decidir.
4. Si el canal no existe, el servidor `slack` no está disponible o la publicación falla, no reintentes en bucle ni bloquees el trabajo: indica al usuario que no se ha podido enviar el aviso y el motivo.
