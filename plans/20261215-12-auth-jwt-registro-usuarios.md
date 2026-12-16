# Plan: Autenticación JWT (1 hora), refresh token y registro de usuarios en la API

## Metadatos

- **Fecha:** 2026-12-15
- **Issue:** #12
- **Rama:** `12-auth-jwt-registro-usuarios`
- **Tipo:** feat
- **Estado:** completado

## Tarea

La API tiene que autenticar con JWT firmados con la librería `jsonwebtoken` y una validez de 1 hora. El token tiene que poder renovarse con un refresh token. Tiene que existir un registro de usuarios con nombre, apellidos, email y contraseña, que devuelva los tokens igual que el login. Como gran parte de esto ya existe en el contexto `employee`, la tarea consiste en lo siguiente:

- ajustar la caducidad a 1 hora y centralizar la configuración del JWT;
- endurecer la validación del registro;
- devolver `expiresIn` en las respuestas;
- añadir el refresh token.

## Contexto

La autenticación ya está implementada en el contexto `employee`. No se parte de cero:

- **Emisión del token:** `BcryptAuthService.generateToken` firma con `jsonwebtoken` y una caducidad de **8 horas**, no de 1 hora (`packages/api/src/contexts/employee/infrastructure/BcryptAuthService.ts:17-19`).
- **Secreto duplicado:** `JWT_SECRET` se define dos veces, con el mismo valor por defecto escrito a mano: `BcryptAuthService.ts:5` y `packages/api/src/contexts/shared/infrastructure/http/middlewares.ts:4`. Si una copia cambia y la otra no, los tokens emitidos dejan de verificarse.
- **Contrato del servicio de auth:** `IAuthService` solo tiene `hashPassword`, `comparePasswords` y `generateToken` (`packages/api/src/contexts/employee/domain/IAuthService.ts:1-5`). Para el refresh token y para `expiresIn` hay que ampliarlo, y también sus dobles de test: `MockAuthService` (`packages/api/src/contexts/employee/application/mocks/MockDependencies.ts:42-54`) y el mock parcial de `RegisterClientUseCase.test.ts:17-20`.
- **Verificación:** el middleware `authenticate` comprueba `Authorization: Bearer <token>` con `jwt.verify` y devuelve 401 si falla (`middlewares.ts:10-31`). No distingue un token caducado de uno inválido. `authorize(roles)` devuelve 403 (`middlewares.ts:33-41`). No tienen tests.
- **Login:** `LoginUseCase` (`packages/api/src/contexts/employee/application/LoginUseCase.ts:28-57`) devuelve `{ token, employee }` y está probado en `packages/api/src/contexts/employee/application/EmployeeUseCases.test.ts:64-100`.
- **Registro:** `RegisterClientUseCase` (`packages/api/src/contexts/employee/application/RegisterClientUseCase.ts:32-69`) ya recibe `firstName`, `lastName`, `email` y `password`, comprueba que el email no exista, hashea con bcrypt, fuerza `role: 'cliente'` y `restaurantId: null` y devuelve un token. Lo expone `POST /api/v1/auth/register` (`packages/api/src/contexts/employee/infrastructure/http/auth.routes.ts:7`, `AuthController.ts:23-38`).
- **Huecos del registro:**
  - La contraseña en claro no se valida. Si llega vacía o sin definir, `bcrypt.hash` lanza un error que no es `AppError` y el `errorHandler` responde con 500 (`packages/api/src/contexts/shared/infrastructure/http/errorHandler.ts:32`).
  - El email no se normaliza, así que `Juan@x.com` y `juan@x.com` cuentan como dos cuentas distintas.
- **Errores HTTP:** el `errorHandler` asigna 401 a los nombres de error de `UNAUTHORIZED_ERRORS` (`errorHandler.ts:11-13`). Ahí hay que añadir el error de refresh token inválido.
- **Cableado:** `packages/api/src/contexts/employee/infrastructure/http/dependencies.ts:10-16` construye los casos de uso y el `AuthController`. Ahí se registra el nuevo caso de uso de refresh.
- **Persistencia:** la tabla `employees` (`packages/api/src/config/database.ts:104-113`) ya tiene todas las columnas necesarias. El refresh token es stateless (ver decisiones), así que no hace falta migración.
- **Tests HTTP:** ya existe un patrón con `supertest`, una app Express mínima y repositorios en memoria (`packages/api/src/controllers/dish.controller.test.ts:9-30`).
- **Documentación:** `docs/arquitectura/arquitectura-api.md:270-271` (endpoints de auth) y `docs/arquitectura/arquitectura-api.md:337` (middleware `authenticate`).

## Alcance

**Incluido:**

- Caducidad de 1 h para el token de acceso (login, registro y refresh).
- Un único módulo de configuración del JWT (`packages/api/src/config/jwt.ts`): secretos y caducidades.
- Validación de la contraseña en el registro (obligatoria, mínimo 8 caracteres) con errores de dominio y respuesta 400.
- Normalización del email (trim y minúsculas) en el registro y en el login.
- Respuesta 401 específica cuando el token de acceso ha caducado.
- Campos `expiresIn` (segundos) y `refreshToken` en las respuestas de login y registro.
- Endpoint `POST /api/v1/auth/refresh`, que canjea un refresh token válido por un nuevo par de tokens.
- Actualización de `docs/arquitectura/arquitectura-api.md`.

**Excluido:**

- Revocación de refresh tokens (lista negra o almacenamiento en base de datos) y logout en el servidor.
- Cambios en los frontends (`packages/web-*`). Usar `refreshToken` y `expiresIn` en el `auth.interceptor` irá en otra issue.
- Un contexto o tabla `users` nuevos. Se reutiliza `employees` con rol `cliente` (duda 1).
- Verificación del email, recuperación de contraseña y rate limiting del login.

## Lista de tareas

Se aplica TDD. Cada tarea dura entre 5 y 10 minutos y se hace en este orden:

1. **Test (rojo):** escribir el test y comprobar que falla por el motivo esperado.
2. **Código (verde):** escribir el código mínimo para que pase, con la suite de `packages/api` en verde.
3. **Commit:** un commit por tarea con el test, el código y el plan con la tarea marcada.

Los mensajes siguen `.claude/commands/commit.md` y llevan el pie `Refs: #12`.

- [x] **T1. Caducidad de 1 h en el token de acceso**
  - Test (rojo): crear `packages/api/src/contexts/employee/infrastructure/BcryptAuthService.test.ts` con estos casos:
    - el token de `generateToken` se verifica con el secreto de `config/jwt.ts`;
    - cumple `exp - iat === 3600`;
    - lleva `id`, `role` y `restaurantId`.
    Falla porque la caducidad actual es de 8 h y `config/jwt.ts` no existe.
  - Código (verde): crear `packages/api/src/config/jwt.ts`, que exporte `JWT_SECRET` (de `process.env.JWT_SECRET`, con el valor por defecto actual) y `JWT_EXPIRES_IN_SECONDS = 3600`. Usarlo en `BcryptAuthService.generateToken` y quitar la constante local `JWT_SECRET`.
  - Commit: `feat(api): reduce a 1 hora la caducidad del jwt de acceso`

- [x] **T2. `authenticate` distingue el token caducado**
  - Test (rojo): crear `packages/api/src/contexts/shared/infrastructure/http/middlewares.test.ts` con una app Express mínima y `supertest`.
    - Caso que falla ahora: un token caducado (`vi.useFakeTimers` y avanzar más de 1 h) responde 401 con `{ error: 'Unauthorized: Token expired' }`.
    - Casos del comportamiento actual, que fijan lo que no debe romperse:
      - sin cabecera da 401;
      - un token mal formado da 401;
      - una firma inválida da 401;
      - un token válido rellena `req.user`;
      - un rol no permitido da 403 y un rol permitido pasa.
  - Código (verde): en `middlewares.ts`, importar `JWT_SECRET` de `config/jwt.ts`, quitar la constante local y capturar `TokenExpiredError` de `jsonwebtoken` para devolver el mensaje específico.
  - Commit: `feat(api): distingue el token caducado en el middleware authenticate`

- [x] **T3. Contraseña obligatoria en el registro**
  - Test (rojo): en `RegisterClientUseCase.test.ts`, una contraseña vacía o `undefined` lanza `PasswordRequiredError` y no se llama a `hashPassword`.
  - Código (verde): añadir `PasswordRequiredError` a `packages/api/src/errors/DomainErrors.ts` y validar en `RegisterClientUseCase.execute` antes de hashear.
  - Commit: `feat(api): exige contraseña en el registro de usuarios`

- [x] **T4. Contraseña de mínimo 8 caracteres**
  - Test (rojo): en `RegisterClientUseCase.test.ts`, una contraseña de 7 caracteres lanza `WeakPasswordError` y una de 8 caracteres se acepta.
  - Código (verde): añadir `WeakPasswordError` a `DomainErrors.ts` y la regla de longitud mínima en `RegisterClientUseCase.execute`.
  - Commit: `feat(api): exige una longitud mínima de 8 caracteres en la contraseña`

- [x] **T5. Email normalizado en el registro**
  - Test (rojo): en `RegisterClientUseCase.test.ts`:
    - el email `'  Juan@X.com '` se guarda como `'juan@x.com'`;
    - `findByEmail` se llama con el email normalizado.
  - Código (verde): aplicar `trim().toLowerCase()` al email en `RegisterClientUseCase.execute` antes de `findByEmail` y de `Employee.create`.
  - Commit: `feat(api): normaliza el email en el registro de usuarios`

- [x] **T6. Email normalizado en el login**
  - Test (rojo): en `EmployeeUseCases.test.ts` (bloque `LoginUseCase`), el login con `'JOHN@resttek.com'` funciona para un usuario guardado como `'john@resttek.com'`.
  - Código (verde): normalizar `dto.email` en `LoginUseCase.execute` antes de `findByEmail`.
  - Commit: `feat(api): normaliza el email en el login`

- [x] **T7. `expiresIn` en las respuestas de login y registro**
  - Test (rojo): en `EmployeeUseCases.test.ts` y `RegisterClientUseCase.test.ts`, la respuesta incluye `expiresIn: 3600`. En `BcryptAuthService.test.ts`, `accessTokenExpiresInSeconds === 3600`.
  - Código (verde):
    - añadir `readonly accessTokenExpiresInSeconds: number` a `IAuthService`;
    - implementarlo en `BcryptAuthService` con `JWT_EXPIRES_IN_SECONDS` y en `MockAuthService` con `3600`, y actualizar el mock parcial de `RegisterClientUseCase.test.ts`;
    - añadir `expiresIn` a `LoginResponse` y `RegisterClientResponse` y devolverlo.
  - Commit: `feat(api): devuelve expiresIn en las respuestas de login y registro`

- [x] **T8. Generar y verificar refresh tokens**
  - Test (rojo): en `BcryptAuthService.test.ts`:
    - `verifyRefreshToken(generateRefreshToken({ id }))` devuelve `{ id }`;
    - el refresh token cumple `exp - iat === 604800` (7 días);
    - `verifyRefreshToken` devuelve `null` con un token de acceso, con un refresh caducado (fake timers) y con una cadena basura.
    
    En `middlewares.test.ts`: `authenticate` responde 401 si recibe un refresh token como Bearer.
  - Código (verde):
    - en `config/jwt.ts`, añadir `JWT_REFRESH_SECRET` (de `process.env.JWT_REFRESH_SECRET`, con un valor por defecto distinto de `JWT_SECRET`) y `JWT_REFRESH_EXPIRES_IN_SECONDS = 604800`;
    - añadir a `IAuthService` `generateRefreshToken(payload: { id: string }): string` y `verifyRefreshToken(token: string): { id: string } | null`;
    - implementarlos en `BcryptAuthService` y en `MockAuthService` (formato falso `fake-refresh-token-for-<id>`).
  - Commit: `feat(api): añade generación y verificación de refresh tokens`

- [x] **T9. Login y registro devuelven `refreshToken`**
  - Test (rojo): en `EmployeeUseCases.test.ts` y `RegisterClientUseCase.test.ts`, la respuesta incluye `refreshToken` generado para el `id` del usuario.
  - Código (verde): añadir `refreshToken` a `LoginResponse` y `RegisterClientResponse` y generarlo con `authService.generateRefreshToken` en los dos casos de uso.
  - Commit: `feat(api): devuelve refresh token en login y registro`

- [x] **T10. Caso de uso `RefreshTokenUseCase`**
  - Test (rojo): crear `packages/api/src/contexts/employee/application/RefreshTokenUseCase.test.ts` con `MockEmployeeRepository` y `MockAuthService`:
    - un refresh token válido devuelve `{ token, refreshToken, expiresIn, employee }`;
    - el nuevo token lleva el rol actual del usuario en base de datos;
    - un refresh token inválido lanza `InvalidRefreshTokenError`;
    - un refresh token de un usuario borrado lanza `InvalidRefreshTokenError`.
  - Código (verde): añadir `InvalidRefreshTokenError` a `DomainErrors.ts` y crear `packages/api/src/contexts/employee/application/RefreshTokenUseCase.ts` con `execute(dto: { refreshToken: string })`.
  - Commit: `feat(api): añade el caso de uso de renovación de token`

- [x] **T11. Endpoint `POST /api/v1/auth/refresh`**
  - Test (rojo): crear `packages/api/src/contexts/employee/infrastructure/http/AuthController.test.ts` con `supertest`, siguiendo el patrón de `dish.controller.test.ts:12-30` (app mínima, `MockEmployeeRepository` y `BcryptAuthService` real):
    - el flujo registro → login → refresh responde 201, 200 y 200, y cada respuesta tiene `token`, `refreshToken`, `expiresIn: 3600` y `employee` sin `passwordHash`;
    - un refresh con un token inválido o sin `refreshToken` responde 401 con `InvalidRefreshTokenError`.
  - Código (verde):
    - añadir el método `refresh` a `AuthController` y recibir `RefreshTokenUseCase` en el constructor;
    - registrar `router.post('/refresh', authController.refresh)` en `auth.routes.ts`;
    - cablear el caso de uso en `dependencies.ts`;
    - añadir `InvalidRefreshTokenError` a `UNAUTHORIZED_ERRORS` en `errorHandler.ts`.
  - Commit: `feat(api): añade el endpoint de renovación de token`

- [x] **T12. Documentación de la API** (sin test: es solo documentación)
  - Cambio: actualizar `docs/arquitectura/arquitectura-api.md` con estos puntos:
    - caducidad de 1 h y forma de respuesta `{ token, refreshToken, expiresIn, employee }` en `/auth/login` y `/auth/register`;
    - el nuevo endpoint `/auth/refresh`;
    - el 401 por token caducado en la tabla de middlewares;
    - las reglas de contraseña;
    - las variables `JWT_SECRET` y `JWT_REFRESH_SECRET`.
  - Commit: `docs(api): documenta la caducidad del jwt y el refresh token`

## Criterios de aceptación

- [x] `POST /api/v1/auth/register` con `firstName`, `lastName`, `email` y `password` válidos responde 201 con `{ token, refreshToken, expiresIn: 3600, employee }`, y `employee.role` es `cliente`.
- [x] `POST /api/v1/auth/login` con credenciales válidas responde 200 con `{ token, refreshToken, expiresIn: 3600, employee }`.
- [x] Un token de acceso emitido por login, registro o refresh cumple `exp - iat = 3600` segundos.
- [x] Una petición a una ruta protegida con un token de acceso de más de 1 hora responde 401 con `Unauthorized: Token expired`.
- [x] `POST /api/v1/auth/refresh` con un refresh token válido responde 200 con un nuevo par de tokens. Con un refresh token inválido, caducado o ausente responde 401.
- [x] Un refresh token usado como Bearer en una ruta protegida responde 401.
- [x] El registro con contraseña vacía, ausente o de menos de 8 caracteres responde 400 con el nombre del error de dominio, nunca 500.
- [x] El registro con un email que ya existe (con cualquier combinación de mayúsculas) responde 400 con `DuplicatedEmailError`.
- [x] Ninguna respuesta de auth incluye `passwordHash` ni la contraseña.
- [x] Los secretos y las caducidades del JWT se definen solo en `packages/api/src/config/jwt.ts`: `grep -rn "JWT_SECRET ||\|expiresIn: '8h'" packages/api/src` solo encuentra ese archivo.
- [x] El historial de la rama tiene un commit por tarea (T1-T12), y cada commit de T1-T11 incluye test y código.
- [x] `npm test` en `packages/api` pasa sin fallos.

## Dudas y decisiones

### Dudas para el usuario

1. ¿El "usuario" que se registra es el cliente actual (tabla `employees` con rol `cliente`) o hace falta una entidad `User` separada de los empleados?
   - Opciones: A) reutilizar `employees` con rol `cliente` / B) crear un contexto `user` con su propia tabla
   - Respuesta: A. Se reutiliza `employees` con rol `cliente`.
2. ¿Qué reglas debe cumplir la contraseña?
   - Opciones: A) solo un mínimo de 8 caracteres / B) mínimo 8 caracteres, con al menos una letra y un número / C) otra política
   - Respuesta: A. Mínimo 8 caracteres. El registro sigue devolviendo token.
3. ¿Qué código HTTP debe devolver un email duplicado en el registro?
   - Opciones: A) 400, como ahora / B) 409 Conflict
   - Respuesta: A. 400.
4. ¿La respuesta de login y registro debe incluir la caducidad de forma explícita (`expiresIn: 3600`)?
   - Opciones: A) no, el frontend lee `exp` del token / B) sí, añadir `expiresIn`
   - Respuesta: B. Sí, se añade `expiresIn`.
5. ¿Hace falta mecanismo de refresh token?
   - Opciones: A) volver a hacer login / B) añadir refresh token
   - Respuesta: B. Sí, dentro de esta issue (#12).
6. ¿Cuánto debe durar el refresh token?
   - Opciones: A) 7 días / B) 24 horas / C) 30 días
   - Respuesta: sin respuesta; el usuario indicó continuar con la decisión del agente (7 días, decisión 7).
7. ¿Hace falta poder revocar refresh tokens (logout en el servidor o invalidar las sesiones de un usuario)?
   - Opciones: A) no, refresh stateless / B) sí, guardarlos en base de datos (otra issue o esta)
   - Respuesta: sin respuesta; el usuario indicó continuar con la decisión del agente (stateless, decisión 8).

### Decisiones tomadas por el agente

1. Se reutiliza el flujo existente (`RegisterClientUseCase` + `POST /api/v1/auth/register`) en lugar de crear uno nuevo. Motivo: lo confirma la duda 1, y la tabla `employees` ya tiene las columnas pedidas.
2. La caducidad de 1 h se aplica a todos los tokens de acceso, también a los de empleados. Motivo: solo hay un emisor de tokens (`BcryptAuthService.generateToken`) y la tarea no distingue tipos de usuario.
3. La configuración del JWT va en `packages/api/src/config/jwt.ts`. Motivo: `config/` ya agrupa la configuración (`config/database.ts`) y así el secreto deja de estar duplicado.
4. Se mantienen valores por defecto para `JWT_SECRET` y `JWT_REFRESH_SECRET` cuando falta la variable de entorno. Motivo: no romper el arranque en desarrollo ni los tests. Exigirlas en producción puede ir en otra issue.
5. La validación de la contraseña va en el caso de uso y no en la entidad `Employee`. Motivo: la entidad solo conoce `passwordHash`, y la contraseña en claro no debe llegar al dominio.
6. El refresh token es un JWT firmado con un secreto propio (`JWT_REFRESH_SECRET`) y con solo `{ id }` en el payload. Motivo: con un secreto distinto, `authenticate` rechaza los refresh tokens sin lógica extra, y el refresh no lleva el rol.
7. Mientras no se responda la duda 6, el refresh token dura 7 días. Motivo: es un valor habitual que equilibra comodidad y riesgo, y se cambia en un solo sitio (`config/jwt.ts`).
8. Mientras no se responda la duda 7, el refresh token es stateless y sin revocación. Motivo: evita una migración y una tabla nueva. Si se pide revocación, se planifica aparte.
9. El refresh rota el token: `/auth/refresh` devuelve un refresh token nuevo además del token de acceso. El caso de uso relee al usuario de la base de datos. Motivo: así los cambios de rol y los borrados de usuario se aplican al renovar.
10. Los campos `expiresIn` y `refreshToken` se añaden a la respuesta sin quitar ninguno de los existentes. Motivo: es un cambio compatible para los frontends actuales.
11. T12 (documentación) no lleva test. Motivo: no hay código que probar, y así lo contempla la skill `implement-plan` para las tareas sin código.
12. (Durante la implementación) La normalización del email trata un email ausente como cadena vacía (`(dto.email ?? '').trim().toLowerCase()`). Motivo: sin eso, `trim()` lanza un `TypeError` que el `errorHandler` convierte en 500. Así sigue llegando `InvalidEmailError` (400), como antes del cambio. Se aplica en el registro (T5) y en el login (T6).
