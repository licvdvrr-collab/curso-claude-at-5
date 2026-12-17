# Auditoría OWASP Top 10 (2021) — `packages/api`

Análisis estático de solo lectura realizado por dos subagentes en paralelo (A01–A05 y A06–A10). Los hallazgos duplicados entre ambos informes se han unificado. Rutas relativas a `packages/api/`.

## Resumen por categoría

| Categoría | Hallazgos |
|-----------|-----------|
| A01 Broken Access Control | 4 |
| A02 Cryptographic Failures | 2 |
| A03 Injection | 0 (sin SQL injection; consultas parametrizadas) |
| A04 Insecure Design | 4 |
| A05 Security Misconfiguration | 4 |
| A06 Vulnerable and Outdated Components | 1 |
| A07 Identification and Authentication Failures | 5 (además de los compartidos con A02/A04) |
| A08 Software and Data Integrity Failures | 2 |
| A09 Security Logging and Monitoring Failures | 2 |
| A10 Server-Side Request Forgery | 0 (la API no hace peticiones salientes) |

## Índice de hallazgos (de más a menos crítico)

| # | Severidad | Categoría | Hallazgo |
|---|-----------|-----------|----------|
| 1 | Crítica | A02 / A07 / A08 | Secretos JWT con valor por defecto hardcodeado |
| 2 | Alta | A01 | Cambio de estado de ítems de pedido sin autorización por rol |
| 3 | Alta | A01 | IDOR en lectura de pedidos |
| 4 | Alta | A01 | Sin aislamiento por restaurante (cross-tenant) |
| 5 | Alta | A04 | Creación de pedidos sin validación de negocio |
| 6 | Alta | A07 / A04 | Sin rate limiting ni bloqueo en `/auth/*` |
| 7 | Alta | A07 / A04 | Refresh tokens sin rotación ni revocación |
| 8 | Alta | A07 / A05 | Credenciales triviales en el seed (admin) |
| 9 | Alta | A06 | `sqlite3@5.1.7` arrastra 13 vulnerabilidades (`tar` crítica en npm audit) |
| 10 | Media | A05 | Sin cabeceras de seguridad y CORS abierto |
| 11 | Media | A05 | `createOrder` devuelve `error.message` crudo |
| 12 | Media | A05 | `seed.ts` destructivo sin guarda de entorno |
| 13 | Media | A07 | Política de contraseñas débil y desigual |
| 14 | Media | A07 / A02 | JWT sin `algorithms`/`issuer`/`audience`; rol no recomprobado |
| 15 | Media | A09 | Sin logging de seguridad ni de errores 5xx |
| 16 | Baja | A01 | Datos de restaurantes/propietario expuestos |
| 17 | Baja | A07 / A04 | Enumeración de usuarios y diferencia de tiempos en login |
| 18 | Baja | A02 / A07 | bcrypt con coste 10 |
| 19 | Baja | A05 | `listEmployees` con `limit` sin tope |
| 20 | Baja | A08 | Sin verificación de integridad de la cadena de suministro |
| 21 | Baja | A09 | El seed imprime credenciales por consola |
| 22 | Baja | A03 / A10 | `logoUrl` y `notes` sin validar (riesgo de XSS almacenado; preventivo ante SSRF) |

---

## Detalle

### 1. Secretos JWT con valor por defecto hardcodeado — CRÍTICA
- **Categorías:** A02 Cryptographic Failures, A07 Authentication Failures, A08 Integrity Failures
- **Archivo:** `src/config/jwt.ts:1,4`
- **Descripción:** si faltan `JWT_SECRET` o `JWT_REFRESH_SECRET`, se usa un literal público en el repositorio y la API arranca sin avisar. Cualquiera puede forjar un token con `role: 'admin'` y obtener control total. `dotenv` figura en `package.json` pero no se importa en `src/`, así que un `.env` no se carga automáticamente.
- **Evidencia:** `export const JWT_SECRET: string = process.env.JWT_SECRET || 'super-secret-resttek-key'`
- **Recomendación:** eliminar el fallback y abortar el arranque si faltan o son débiles (menos de 32 bytes aleatorios) cuando `NODE_ENV !== 'test'`. Cargar `dotenv/config` en `server.ts` si se usa `.env`.

### 2. Cambio de estado de ítems de pedido sin autorización — ALTA
- **Categoría:** A01
- **Archivos:** `src/routes/order.routes.ts:18`, `src/controllers/order.controller.ts:70-85`, `src/services/order.service.ts:69-84`
- **Descripción:** la ruta solo usa `authenticate`, sin `authorize`. Un `cliente` registrado vía `/auth/register` puede marcar como `entregado` cualquier ítem de cualquier restaurante. El servicio no comprueba que el usuario pertenezca al restaurante del pedido.
- **Recomendación:** `authorize(['admin','manager','camarero','cocinero'])`, verificar `order.restaurantId === req.user.restaurantId` (salvo admin) y restringir las transiciones de estado por rol.

### 3. IDOR en lectura de pedidos — ALTA
- **Categoría:** A01
- **Archivos:** `src/routes/order.routes.ts:15,17`, `src/controllers/order.controller.ts:28-41,57-68`
- **Descripción:** `GET /orders/:id` devuelve cualquier pedido a cualquier usuario autenticado (con `clientId`, restaurante y platos). `GET /orders/active?restaurantId=X` lista los pedidos activos de cualquier restaurante, incluso a clientes, y `restaurantId` no se contrasta con el token.
- **Recomendación:** en `getById`, permitir solo si `order.clientId === user.id` o el usuario es personal del mismo restaurante (o admin). En `/active`, exigir rol de personal y forzar `restaurantId = user.restaurantId` salvo admin.

### 4. Sin aislamiento por restaurante (cross-tenant) — ALTA
- **Categoría:** A01
- **Archivos:** `src/routes/dish.routes.ts:14-18`, `src/routes/ingredient.routes.ts:15-16`, `src/controllers/dish.controller.ts:9-70`, `src/services/dish.service.ts:48-78`
- **Descripción:** `authorize` solo comprueba el rol, nunca que `params.restaurantId === user.restaurantId`. Un manager de un restaurante puede crear, editar y borrar platos de otro. En `PUT/DELETE /:id` el plato se busca solo por `id`, sin comprobar que pertenezca al `:restaurantId` de la URL. Camareros y cocineros leen platos de cualquier restaurante, y los cocineros los ingredientes (con stock).
- **Recomendación:** middleware `authorizeRestaurant` (admin exento) y consultas con `WHERE id = ? AND restaurant_id = ?`.

### 5. Creación de pedidos sin validación de negocio — ALTA
- **Categoría:** A04
- **Archivos:** `src/services/order.service.ts:21-51`, `src/controllers/order.controller.ts:7-26`, `src/repositories/order.repository.ts:44-56`
- **Descripción:** no se valida que `items` sea un array, que `quantity` sea un entero positivo y acotado (un `quantity: 1000000` crea un millón de filas: DoS), ni que `dishId` exista, pertenezca al restaurante y esté disponible. Tampoco se limita la longitud de `notes`. La creación no usa transacción, por lo que un fallo intermedio deja pedidos parciales.
- **Recomendación:** esquema de validación (entero 1–50, máximo de ítems, límite en `notes`), comprobar platos y restaurante en el servicio y envolver la creación en una transacción.

### 6. Sin rate limiting ni bloqueo en autenticación — ALTA
- **Categorías:** A07, A04
- **Archivos:** `src/app.ts:17-19`, `src/contexts/employee/infrastructure/http/auth.routes.ts:6-8`
- **Descripción:** `/auth/login`, `/register` y `/refresh` no tienen limitador de peticiones ni bloqueo de cuenta (`express-rate-limit` no está en `package.json`). Permite fuerza bruta, credential stuffing y registro masivo.
- **Recomendación:** `express-rate-limit` en `/auth/*` y bloqueo progresivo por IP y por email.

### 7. Refresh tokens sin rotación ni revocación — ALTA
- **Categorías:** A07, A04
- **Archivos:** `src/contexts/employee/application/RefreshTokenUseCase.ts:18-36`, `src/contexts/employee/infrastructure/BcryptAuthService.ts:28-42`, `src/config/jwt.ts:2,5`
- **Descripción:** son JWT sin estado válidos 7 días, sin `jti` ni almacén. No hay logout ni revocación; el token anterior sigue siendo válido tras usarlo, no se detecta su reutilización y un cambio de contraseña no invalida sesiones. El access token (1 h) confía en rol y `restaurantId` embebidos sin consultar la BD, así que un empleado borrado o degradado conserva permisos hasta que caduque.
- **Recomendación:** guardar hash o `jti` del refresh token, rotarlo en cada uso, detectar reutilización y revocar la familia; añadir endpoint de logout y valorar reducir el TTL del access token.

### 8. Credenciales triviales en el seed — ALTA
- **Categorías:** A07, A05
- **Archivo:** `src/scripts/seed.ts:40,45,69,74`
- **Descripción:** cada usuario, incluido el admin, tiene como contraseña su propio email (`admin@resttek.com / admin@resttek.com`). Es la forma de provisionar el admin inicial, por lo que es probable que acabe en producción.
- **Recomendación:** leer contraseñas de variables de entorno o generarlas aleatoriamente y forzar su cambio en el primer login.

### 9. `sqlite3@5.1.7` arrastra 13 vulnerabilidades — ALTA
- **Categoría:** A06
- **Archivo:** `package.json` (`"sqlite3": "^5.1.7"`)
- **Descripción:** `npm audit --omit=dev` informa de 13 vulnerabilidades (2 low, 5 moderate, 5 high, 1 critical), todas transitivas: `tar <=8.0.1` (crítica; escritura arbitraria de archivos, DoS), `node-gyp`, `brace-expansion`, `ip-address`, `semver`, entre otras. Afectan sobre todo a la cadena de instalación y build (riesgo de cadena de suministro), no al runtime de la API.
- **Recomendación:** valorar `sqlite3@6.0.1` (cambio mayor, `npm audit fix --force`) o `overrides` para `tar`; añadir `npm audit` al CI y Dependabot/Renovate. Express, jsonwebtoken, bcrypt y cors no presentan vulnerabilidades conocidas.

### 10. Sin cabeceras de seguridad y CORS abierto — MEDIA
- **Categoría:** A05
- **Archivo:** `src/app.ts:17`
- **Descripción:** `app.use(cors())` sin opciones permite cualquier origen; no se usa `helmet` y Express no desactiva `x-powered-by`. No se fuerza HTTPS ni HSTS.
- **Recomendación:** `helmet()`, `app.disable('x-powered-by')` y CORS con lista de orígenes por variable de entorno.

### 11. `createOrder` devuelve `error.message` crudo — MEDIA
- **Categoría:** A05
- **Archivo:** `src/controllers/order.controller.ts:19-25,79-80`
- **Descripción:** captura cualquier `Error` y devuelve su mensaje con 400, exponiendo errores internos de SQLite (`SQLITE_CONSTRAINT: FOREIGN KEY...`) o de ejecución. `updateItemStatus` responde 400 para `OrderNotFoundError` en lugar de 404.
- **Recomendación:** delegar con `next(error)` al `errorHandler` global y añadir `OrderNotFoundError` a `NOT_FOUND_ERRORS`.

### 12. `seed.ts` destructivo sin guarda de entorno — MEDIA
- **Categoría:** A05
- **Archivo:** `src/scripts/seed.ts:13-16`
- **Descripción:** borra todas las tablas sin comprobar `NODE_ENV`.
- **Recomendación:** abortar si `NODE_ENV === 'production'`.

### 13. Política de contraseñas débil y desigual — MEDIA
- **Categoría:** A07
- **Archivos:** `src/contexts/employee/application/RegisterClientUseCase.ts:7,37-42`, `CreateEmployeeUseCase.ts:22-28`
- **Descripción:** el registro solo exige 8 caracteres, sin complejidad ni máximo (bcrypt trunca a 72 bytes). `CreateEmployeeUseCase`, que crea admins y managers, no valida la contraseña: acepta vacío o `undefined` (acaba en un 500) y no normaliza el email, lo que genera duplicados por mayúsculas y cuentas que luego no pueden iniciar sesión.
- **Recomendación:** value object `Password` común (mínimo 12, máximo razonable, lista de contraseñas comunes) y normalización de email en todos los casos de uso.

### 14. JWT sin algoritmo, issuer ni audience fijados — MEDIA
- **Categorías:** A07, A02
- **Archivos:** `src/contexts/shared/infrastructure/http/middlewares.ts:34`, `BcryptAuthService.ts:25,34`
- **Descripción:** `jwt.sign`/`jwt.verify` sin `algorithms`, `issuer` ni `audience`; `generateToken(payload: any)` y `req.user: any` sin tipado; access y refresh tokens sin claim de tipo (hoy no son intercambiables porque las claves difieren).
- **Recomendación:** `{ algorithms: ['HS256'], issuer, audience }`, payload tipado y claim `typ`.

### 15. Sin logging de seguridad ni de errores 5xx — MEDIA
- **Categoría:** A09
- **Archivos:** `src/contexts/shared/infrastructure/http/errorHandler.ts:16-34`, `middlewares.ts:19-44`, `LoginUseCase.ts`, `src/app.ts`
- **Descripción:** no se registran logins (fallidos ni exitosos), registros, refresh, 401/403 ni altas de empleados. No hay logger de peticiones y `errorHandler` devuelve 500 sin registrar el error. Solo hay `console.*` en `server.ts`. Sin alertas sobre fallos de autenticación.
- **Recomendación:** logger estructurado (pino/winston) con `requestId`, eventos de autenticación/autorización (sin contraseñas ni tokens) y errores 5xx con stack; centralizar y alertar.

### 16. Datos de restaurantes y propietario expuestos — BAJA
- **Categoría:** A01
- **Archivos:** `src/routes/restaurant.public.routes.ts:13-14`, `src/routes/restaurant.routes.ts:15-16`, `src/controllers/restaurant.controller.ts:54-60,80-93`
- **Descripción:** los endpoints públicos devuelven email, teléfono y nombre del propietario; `GET /restaurants/:id` lo permite a cualquier usuario autenticado. Puede ser intencional como catálogo.
- **Recomendación:** DTO público reducido sin datos del propietario.

### 17. Enumeración de usuarios y diferencia de tiempos en login — BAJA
- **Categorías:** A07, A04
- **Archivos:** `RegisterClientUseCase.ts:44-48`, `LoginUseCase.ts:32-41`
- **Descripción:** `/register` confirma con `DuplicatedEmailError` si un email existe; en login, si el usuario no existe no se ejecuta bcrypt, lo que permite enumerar por tiempos.
- **Recomendación:** ejecutar siempre un `bcrypt.compare` contra un hash ficticio y respuesta neutra en el registro.

### 18. bcrypt con coste 10 — BAJA
- **Categorías:** A02, A07
- **Archivo:** `BcryptAuthService.ts:11`
- **Recomendación:** subir a 12 o más, o migrar a argon2id.

### 19. `listEmployees` con `limit` sin tope — BAJA
- **Categoría:** A05
- **Archivo:** `src/contexts/employee/infrastructure/http/EmployeeController.ts:38-39`
- **Descripción:** `limit` sin máximo; un valor negativo (`LIMIT -1`) devuelve todas las filas. Solo admin.
- **Recomendación:** `Math.min(Math.max(limit, 1), 100)`.

### 20. Sin verificación de integridad de la cadena de suministro — BAJA
- **Categoría:** A08
- **Archivo:** `package.json`
- **Descripción:** sin scripts de verificación (`npm ci`, `npm audit signatures`); `sqlite3` descarga binarios precompilados con `prebuild-install`.
- **Recomendación:** `npm ci` en CI, versiones fijadas y revisión de firmas.

### 21. El seed imprime credenciales por consola — BAJA
- **Categoría:** A09
- **Archivo:** `src/scripts/seed.ts:45,74`
- **Recomendación:** no registrar contraseñas.

### 22. `logoUrl` y `notes` sin validar — BAJA (preventivo)
- **Categorías:** A03, A10
- **Archivos:** `src/controllers/restaurant.controller.ts:17,72`, `src/controllers/order.controller.ts:9`, `src/config/database.ts:99`
- **Descripción:** se almacenan sin validar ni sanear; un `logoUrl` con esquema `javascript:` o `notes` con HTML podría dar XSS almacenado si el frontend los renderiza sin escapar. No hay SSRF hoy, porque el servidor nunca resuelve esa URL.
- **Recomendación:** validar `logoUrl` como `http(s)://`, escapar en el frontend y usar una librería de validación (zod). Si el servidor llegara a descargar el logo, usar allowlist de hosts y bloquear IPs privadas.

---

## Categorías sin hallazgos

- **A03 Injection:** todos los repositorios usan consultas parametrizadas con `?`. El único SQL interpolado (`DELETE FROM ${table}` en `seed.ts:14`) usa una lista literal interna. No hay `eval`, `exec` ni acceso a ficheros con entrada de usuario.
- **A10 SSRF:** la API no realiza peticiones salientes.

## Verificado correcto
- Contraseñas almacenadas con bcrypt; secretos de access y refresh distintos; IDs con `randomUUID`.
- Los DTOs de empleado no devuelven `passwordHash`; el rol en el registro está forzado a `cliente` (sin mass assignment).
- `/employees`, creación de restaurantes e ingredientes limitados a admin.
- `errorHandler` no expone stack traces; `foreign_keys = ON`; `resttek.db` está en `.gitignore`.

## Limitaciones
- Análisis estático; no se probó ninguna explotación.
- Un hook del proyecto bloqueó la lectura de ficheros `.env`, por lo que no se pudo comprobar qué secretos JWT se usan realmente en despliegue.

## Prioridades de corrección
1. Eliminar los secretos JWT por defecto y validar el entorno al arrancar (#1).
2. Autorización por recurso y por restaurante en pedidos, platos e ingredientes (#2–#4).
3. Validar el dominio al crear pedidos (#5).
4. Rate limiting en `/auth/*`, rotación de refresh tokens y credenciales del seed (#6–#8).
5. Actualizar `sqlite3`, añadir `helmet` y CORS restringido (#9, #10).
