---
name: owasp-audit
description: Procedimiento para auditar un paquete del monorepo contra categorías concretas del OWASP Top 10 (2021) y devolver los hallazgos con un formato fijo. Usar al auditar una o varias categorías OWASP (A01–A10) de un paquete como packages/api.
argument-hint: <paquete> <categorías, p. ej. A01-A05>
---

Audita las categorías OWASP indicadas en: $ARGUMENTS

Es un análisis estático de **solo lectura**. No modifiques código, dependencias ni configuración, y no escribas ningún archivo.

## Entradas

1. **Paquete**: ruta absoluta del paquete a auditar (por defecto `packages/api`).
2. **Categorías**: las que te asignen (A01–A10). Audita solo esas.

## Reglas

- Verifica cada hallazgo en el código: cita `archivo:línea` reales. No inventes nada.
- Si una categoría no tiene hallazgos, dilo explícitamente y explica qué buscaste.
- No leas ficheros `.env` ni secretos (un hook del proyecto los bloquea). Si algo no se puede comprobar por eso, anótalo en Limitaciones. Para saber qué variables existen, usa `.env.example`.
- Si dos hallazgos comparten causa raíz, descríbelo una vez y menciona las categorías afectadas.

## Reconocimiento

Lista los archivos del paquete (`Glob`) y lee los de entrada y configuración: `package.json`, `app`, `server`, `config/`, middlewares, manejador de errores, rutas, controladores, servicios, repositorios y `scripts/`. Usa `Grep` para localizar patrones concretos.

## Qué buscar por categoría

| Cat. | Foco |
|------|------|
| **A01 Broken Access Control** | Rutas sin `authenticate`/`authorize`; roles no comprobados por recurso; IDOR (acceso por id sin comprobar propiedad); aislamiento entre restaurantes/tenants; mass assignment; datos de más en las respuestas. |
| **A02 Cryptographic Failures** | Secretos hardcodeados o con valor por defecto; hashing de contraseñas (algoritmo, coste); opciones de JWT (`algorithms`, `issuer`, `audience`, caducidad); datos sensibles en claro; HTTPS/HSTS. |
| **A03 Injection** | SQL concatenado o interpolado en repositorios; `eval`, `exec`, `child_process`; rutas de fichero con entrada de usuario; datos sin validar que acaben en un contexto interpretado (XSS almacenado). |
| **A04 Insecure Design** | Falta de validación de negocio (cantidades, pertenencia, estados); ausencia de límites y de rate limiting; ciclo de vida de tokens; transacciones; flujos que permiten abuso. |
| **A05 Security Misconfiguration** | CORS, `helmet`, `x-powered-by`; errores internos expuestos al cliente; stack traces; scripts destructivos sin guarda de entorno; credenciales por defecto; paginación sin tope. |
| **A06 Vulnerable and Outdated Components** | Ejecuta `npm audit --omit=dev` en el paquete y usa su salida como evidencia; versiones de dependencias directas; dependencias abandonadas. |
| **A07 Identification and Authentication Failures** | Fuerza bruta y bloqueo; política de contraseñas; enumeración de usuarios (mensajes y tiempos); refresh tokens (rotación, revocación, logout); validación del JWT; credenciales por defecto. |
| **A08 Software and Data Integrity Failures** | Deserialización insegura; carga dinámica de código; integridad del JWT; verificación de la cadena de suministro (`npm ci`, firmas, binarios descargados). |
| **A09 Security Logging and Monitoring Failures** | Logs de login, 401/403 y errores 5xx; logger de peticiones; datos sensibles en logs (contraseñas, tokens); alertas. |
| **A10 Server-Side Request Forgery** | `fetch`, `axios`, `http(s).get` y otras peticiones salientes con URL controlada por el usuario; campos tipo URL que el servidor resuelva. |

## Formato de salida

Devuelve el informe en español siguiendo exactamente `.claude/skills/owasp-audit/assets/finding-template.md`: cabecera, un bloque por hallazgo, un bloque por cada categoría sin hallazgos, y el cierre con resumen ordenado por severidad, "Verificado correcto" y "Limitaciones". Usa los criterios de severidad de la plantilla.
