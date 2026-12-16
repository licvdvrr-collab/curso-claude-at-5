---
name: plan-feature
description: Genera un plan de implementación para una nueva funcionalidad, un bug o una tarea técnica, y lo guarda en plans/ de la raíz del proyecto. Usar cuando el usuario pida planificar, diseñar o preparar la implementación de una feature o la corrección de un bug antes de programar.
argument-hint: <num_issue> <descripción de la tarea>
---

Genera un plan de implementación para la tarea indicada por el usuario: $ARGUMENTS

El plan NO implementa nada. Solo investiga el código, redacta el plan y lo guarda en un archivo Markdown.

## Entradas

Necesitas tres datos. Si falta alguno, pregúntalo antes de continuar:

1. **Número de issue** (`num_issue`): número de la issue del tracker. Obligatorio.
2. **Descripción breve** (`breve_descripcion`): en kebab-case, minúsculas, sin acentos, máximo 5 palabras (por ejemplo `alta-de-alergenos-en-platos`).
3. **La tarea**: qué funcionalidad o bug hay que resolver, con el detalle que dé el usuario.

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
5. **Lista de tareas**: checkboxes `- [ ]`, ordenadas por dependencias. Se aplica TDD y se hace un commit por tarea, así que cada tarea tiene que cumplir esto:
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
- No crees la rama, no hagas commits y no modifiques código fuera de `plans/`.

## Salida

Al terminar:

1. Muestra la ruta del archivo creado y el nombre de la rama propuesta.
2. Resume en 3-5 líneas el enfoque elegido.
3. Indica cuántas dudas hay pendientes de respuesta.
4. Avisa en Slack de que el plan está listo (ver sección siguiente).

## Aviso en Slack

Cuando el plan esté guardado, publica un mensaje en el canal de Slack `curso-cc5` con el servidor MCP `slack` (configurado en `.mcp.json`):

1. Obtén el ID del canal con `mcp__slack__slack_list_channels`, buscando el canal cuyo nombre sea `curso-cc5`. Si la lista viene paginada, sigue el cursor hasta encontrarlo.
2. Publica el mensaje con `mcp__slack__slack_post_message` usando ese `channel_id`. Contenido del mensaje:
   - Que se ha terminado de planificar la issue `#<num_issue>`.
   - Ruta del plan (`plans/<nombre>.md`) y rama propuesta.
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
