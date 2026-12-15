---
description: Crea un commit siguiendo la especificación Conventional Commits
argument-hint: [mensaje o descripción opcional]
---

Crea un commit de los cambios actuales siguiendo la especificación Conventional Commits 1.0.0.

Contexto opcional del usuario: $ARGUMENTS

## Pasos

1. Ejecuta `git status` y `git diff` (y `git diff --staged`) para entender qué ha cambiado.
2. Si no hay cambios, dilo y detente.
3. Si hay cambios sin preparar que no pertenecen claramente a la misma tarea, pregunta antes de incluirlos. No añadas archivos sensibles (`.env`, credenciales, `.claude/settings.local.json`).
4. Si no hay nada preparado, prepara con `git add` solo los archivos relacionados con el cambio.
5. Redacta el mensaje siguiendo las reglas de abajo.
6. Antes de hacer el commit, muestra el mensaje que has preparado al usuario, y preguntale con la tool `askUserQuestion` si le parece bien. Si te dice que no, entonces preparas otro mensaje y le vuelves a preguntar. Cuando acepte el que le muestras, entonces continua con los siguientes pasos.
7. Haz el commit usando un mensaje multilínea (heredoc o `-F`) para conservar el formato.
8. Muestra el resultado con `git log -1 --stat`.

## Formato

```
<tipo>[(ámbito)][!]: <descripción en imperativo, minúsculas, sin punto final>

[cuerpo opcional: qué y por qué, en párrafos]

[pie opcional: BREAKING CHANGE: ... o referencias como Refs: #123]
```

### Tipos permitidos

- `feat`: nueva funcionalidad (correlaciona con MINOR en SemVer).
- `fix`: corrección de un error (correlaciona con PATCH).
- `docs`: solo documentación.
- `style`: formato, espacios, punto y coma; sin cambio de lógica.
- `refactor`: reestructuración sin nueva funcionalidad ni corrección.
- `perf`: mejora de rendimiento.
- `test`: añadir o corregir tests.
- `build`: sistema de build o dependencias (npm, tsconfig, Angular CLI).
- `ci`: configuración de integración continua.
- `chore`: tareas de mantenimiento que no afectan al código fuente.
- `revert`: revierte un commit anterior (referencia el hash en el cuerpo).

### Ámbitos sugeridos para este monorepo

`api`, `web-admin`, `web-empleados`, `web-clientes`, `web-shared`, `docs`, `seed`. Usa el que mejor describa el cambio; omítelo si el cambio es transversal.

### Reglas

- La descripción va en imperativo ("añade", "corrige", "elimina"), en minúsculas, sin punto final, y con 72 caracteres como máximo en la primera línea.
- Un cambio incompatible se marca con `!` tras el tipo/ámbito y/o con un pie `BREAKING CHANGE: <descripción>`.
- Si el cambio mezcla tipos no relacionados, sugiere dividirlo en varios commits antes de crear ninguno.
- El cuerpo explica el motivo del cambio, no repite el diff.

### Atribución

Termina el mensaje de commit con esta línea:

```
Co-Authored-By: Claude Haiku 5.5 <noreply@anthropic.com>
```

## Ejemplos

```
feat(api): añade endpoint de cancelación de pedidos

Permite al cliente cancelar un pedido mientras esté en estado pendiente.

Co-Authored-By: Claude Haiku 5.5 <noreply@anthropic.com>
```

```
fix(web-empleados): corrige el orden de los ítems en la vista de cocina

Co-Authored-By: Claude Haiku 5.5 <noreply@anthropic.com>
```

```
feat(api)!: cambia el formato de respuesta de /orders

BREAKING CHANGE: `items` pasa de array de IDs a array de objetos con `dishId` y `quantity`.

Co-Authored-By: Claude Haiku 5.5 <noreply@anthropic.com>
```
