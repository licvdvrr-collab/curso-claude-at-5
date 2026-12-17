---
name: plan-feature
description: Genera un plan de implementación para una issue de GitHub (feature, bug o tarea técnica), lo guarda en plans/ y lo publica como comentario de la issue con GitHub CLI. Usar cuando el usuario indique una issue y pida planificar, diseñar o preparar su implementación antes de programar.
argument-hint: <num_issue>
---

Genera un plan de implementación para la issue de GitHub indicada por el usuario: $ARGUMENTS

El plan NO implementa nada. Solo lee la issue, investiga el código, redacta el plan, lo guarda en un archivo Markdown y lo publica como comentario de la issue.

## Entradas y lectura de la issue

El usuario **tiene que indicar la issue** a planificar (número o URL). Si no lo ha hecho, pregúntalo y detente: no busques ni elijas issues por tu cuenta.

1. Comprueba que `gh` está disponible y autenticado (`gh auth status`). Si no, díselo al usuario y detente.
2. Lee la issue: `gh issue view <num_issue> --json number,title,body,labels,state,url,comments`.
   - Si no existe o está cerrada, avisa al usuario y pregunta si continuar.
   - Revisa los comentarios: si ya hay un plan previo (comentario que empieza por `<!-- plan-feature:issue-<num_issue> -->`), se **actualizará** en vez de crear otro (ver "Publicar el plan en la issue").
3. A partir de la issue obtén:
   - **Número de issue** (`num_issue`).
   - **Descripción breve** (`breve_descripcion`): derivada del título, en kebab-case, minúsculas, sin acentos, máximo 5 palabras (por ejemplo `alta-de-alergenos-en-platos`).
   - **La tarea**: título, cuerpo y comentarios de la issue, más el detalle adicional que dé el usuario. Las etiquetas orientan el tipo (`feat`/`fix`/…) y los paquetes afectados.

Si la issue es demasiado ambigua para planificar, añade las preguntas a "Dudas para el usuario" del plan.

## Nombre del plan

- Fecha de hoy en formato `yyyyMMdd`. Obtenla con `date +%Y%m%d` (no la supongas).
- Nombre del archivo: `<yyyyMMdd>-<num_issue>-<breve_descripcion>.md`
- Ruta: `plans/<nombre>.md` en la raíz del proyecto. Crea la carpeta `plans/` si no existe.
- **Nombre de la rama**: `<num_issue>-<breve_descripcion>` (sin la fecha). Este valor va en los metadatos del plan, en el campo `Rama`.

## Plantilla

Parte de la plantilla `.claude/skills/plan-feature/assets/template.md`. Rellena cada sección y no añadas secciones nuevas ni elimines las existentes. Si una sección no aplica, escribe "No aplica" con una frase de motivo.

Secciones obligatorias del plan:

1. **Metadatos**: fecha, issue, rama (sin fecha), tipo (`feat` / `fix` / `refactor` / otro), estado.
2. **Tarea**: qué hay que hacer, en 2-4 frases.
3. **Contexto**: por qué se hace y qué código afecta. Investiga antes de escribirlo: lee los archivos relevantes y cita rutas con `archivo:línea`.
4. **Alcance**: qué entra y qué queda fuera.
5. **Lista de tareas**: checkboxes `- [ ]`, **agrupadas por aplicación** y ordenadas por dependencias dentro de cada grupo. Se aplica TDD y se hace un commit por tarea, así que cada tarea tiene que cumplir esto:
   - **Agrupación por aplicación:** si el plan afecta a varias aplicaciones/paquetes (`packages/api`, `packages/web-admin`, etc.), crea un subapartado `### Aplicación: <paquete>` por cada una, con la línea `**Depende de:**`. Las tareas de un grupo no deben tocar archivos de otro grupo, para que cada grupo lo pueda implementar un subagente en paralelo sin conflictos. Si una aplicación necesita algo de otra (por ejemplo, un endpoint nuevo de la API que consume el frontend), decláralo en `Depende de` y fija el contrato (ruta, método, forma de la petición/respuesta) en la propia tarea para que ambos grupos puedan avanzar a la vez. Indica en `**Ejecución:**` si los grupos son `paralela` o `secuencial`. Si solo se afecta a una aplicación, usa un único grupo.
   - La numeración `T<n>` es global (no se reinicia por grupo).
   - **Dura entre 5 y 10 minutos** e incluye **su test y su código juntos**. No hay tareas de "solo código" ni de "solo tests" separadas de lo que prueban.
   - Tiene un título (`**T<n>. <título>**`) y tres líneas:
     - **Test (rojo):** archivo de test (nuevo o existente) y casos concretos que se escriben primero, y por qué fallan ahora.
     - **Código (verde):** archivos y firmas que se tocan para que el test pase.
     - **Commit:** el mensaje del commit en Conventional Commits (`.claude/commands/commit.md`), con tipo, ámbito y descripción en imperativo. El commit incluye el test, el código y el plan con la tarea marcada.
   - Si un caso a probar ya funciona (test de caracterización), va dentro de la tarea cuyo código cambia esa zona, no como tarea propia.
   - Excepción: las tareas sin código que probar (documentación, configuración) no llevan línea de test. Indícalo en el título con "(sin test: <motivo>)" y conserva las líneas de cambio y de commit.
   - Antes de la lista, explica en pocas líneas el ciclo rojo → verde → commit y el pie `Refs: #<num_issue>` de los commits.
   - "Ejecutar la suite" no es una tarea: va en los criterios de aceptación.
6. **Criterios de aceptación**: checkboxes `- [ ]`, verificables y concretos.
7. **Dudas y decisiones**: dos subsecciones.
   - **Dudas para el usuario**: preguntas que el usuario debe responder. Cada duda con sus opciones si las hay. Deja la respuesta en blanco.
   - **Decisiones tomadas por el agente**: lo que has decidido sin preguntar, con el motivo. El usuario puede revisarlo.

## Reglas

- Investiga antes de planificar. Lee el código afectado, las convenciones del proyecto (`CLAUDE.md`, `docs/`) y los tests existentes. No inventes rutas ni nombres de funciones: verifica que existen.
- Sigue las convenciones del monorepo: capas de la API (`contexts/` o carpetas `models/`, `repositories/`, `services/`, `controllers/`, `routes/`) y tests con Vitest junto al código.
- Si la tarea es ambigua, no adivines en silencio: añade la pregunta a "Dudas para el usuario" y elige una opción razonable marcándola como decisión del agente.
- No escribas código de implementación en el plan. Sí puedes indicar firmas o archivos a tocar.
- No crees la rama, no hagas commits y no modifiques código fuera de `plans/`. Lo único que sale del repositorio local es el comentario en la issue.

## Publicar el plan en la issue

Cuando el archivo `plans/<nombre>.md` esté terminado, súbelo a la issue **como comentario** con GitHub CLI. Es este comentario lo que `implement-plan` usa para saber que la issue tiene plan.

1. Crea un archivo temporal (en el directorio temporal del sistema, no en el repo) con este contenido:
   - Primera línea: `<!-- plan-feature:issue-<num_issue> -->` (marcador para localizar el plan).
   - Segunda línea: `**Plan de implementación** · archivo: \`plans/<nombre>.md\` · rama: \`<rama>\``.
   - El contenido íntegro del plan.
2. Si ya existe un comentario con el marcador, actualízalo: `gh api --method PATCH repos/{owner}/{repo}/issues/comments/<comment_id> -F body=@<archivo>`. Si no, créalo: `gh issue comment <num_issue> --body-file <archivo>`.
3. Obtén la URL del comentario publicado (por ejemplo con `gh issue view <num_issue> --json comments`) y comprueba que el marcador aparece.
4. Si la publicación falla, no des el plan por terminado: indica el error al usuario. El archivo local se conserva.

## Salida

Al terminar:

1. Muestra la ruta del archivo creado, la URL del comentario en la issue y el nombre de la rama propuesta.
2. Resume en 3-5 líneas el enfoque elegido y, si hay varias aplicaciones, cómo se han agrupado las tareas y si se pueden paralelizar.
3. Indica cuántas dudas hay pendientes de respuesta.
4. Avisa en Slack de que el plan está listo (ver sección siguiente).

## Aviso en Slack

Cuando el plan esté guardado, publica un mensaje en el canal de Slack `curso-cc5` con el servidor MCP `slack` (configurado en `.mcp.json`):

1. Obtén el ID del canal con `mcp__slack__slack_list_channels`, buscando el canal cuyo nombre sea `curso-cc5`. Si la lista viene paginada, sigue el cursor hasta encontrarlo.
2. Publica el mensaje con `mcp__slack__slack_post_message` usando ese `channel_id`. Contenido del mensaje:
   - Que se ha terminado de planificar la issue `#<num_issue>`.
   - Ruta del plan (`plans/<nombre>.md`), enlace al comentario de la issue y rama propuesta.
   - El resumen del enfoque en 1-2 líneas.
   - Número de dudas pendientes de respuesta.

   Ejemplo:

   ```
   :memo: Plan terminado para la issue #<num_issue>: <breve_descripcion>
   • Plan: plans/<nombre>.md
   • Rama propuesta: <rama>
   • Enfoque: <resumen en 1-2 líneas>
   • Dudas pendientes: <n>
   ```

3. Si el canal no existe, el servidor `slack` no está disponible o la publicación falla, no reintentes en bucle ni bloquees el trabajo: indica al usuario que no se ha podido enviar el aviso y el motivo. El plan se considera terminado igualmente.
