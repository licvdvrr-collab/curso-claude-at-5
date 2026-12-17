# Plantilla de informe de categorías OWASP

Cada subagente devuelve su informe con esta estructura exacta. Rellena todos los campos; no añadas ni quites campos.

## Cabecera del informe

```markdown
# Informe OWASP Top 10 (2021): <categorías asignadas, p. ej. A01–A05> en <paquete>

Solo lectura, sin modificar archivos. Rutas relativas a `<paquete>/`.
Archivos revisados: <lista breve>
```

## Plantilla de hallazgo

Un bloque por hallazgo, agrupados por categoría y, dentro de cada una, de mayor a menor severidad.

```markdown
### <ID>. <Título corto del hallazgo> — <CRÍTICA | ALTA | MEDIA | BAJA>
- **Categoría:** <Axx Nombre OWASP>
- **Archivo(s):** `ruta/archivo.ts:línea` (todos los relevantes)
- **Descripción:** qué falla, quién puede explotarlo y qué impacto tiene (2-4 frases).
- **Evidencia:** `fragmento de código mínimo` (omitir solo si la evidencia es la ausencia de algo; en ese caso, decir qué se buscó)
- **Recomendación:** corrección concreta y accionable.
```

`<ID>` es `<categoría>-<n>`: `A01-1`, `A01-2`, `A07-1`...

## Plantilla de categoría sin hallazgos

```markdown
## Axx Nombre OWASP
**Sin hallazgos.** Qué se buscó (patrones, archivos) y por qué no hay problema.
```

## Cierre del informe

```markdown
## Resumen ordenado por severidad

| # | Cat. | Hallazgo | Severidad |
|---|------|----------|-----------|
| 1 | Axx | Título (`archivo:línea`) | Crítica |

Verificado correcto: controles que sí están bien implementados.
Limitaciones: lo que no se pudo comprobar (p. ej. ficheros bloqueados por hooks).
```

## Criterios de severidad

| Severidad | Cuándo |
|-----------|--------|
| **Crítica** | Compromiso total del sistema o de la autenticación explotable sin condiciones previas (p. ej. secreto JWT público, inyección que da control de la BD). |
| **Alta** | Acceso o modificación de datos ajenos, escalada de privilegios, DoS fácil, o vulnerabilidad de dependencia explotable. |
| **Media** | Debilita defensas o filtra información útil para un ataque; requiere condiciones adicionales. |
| **Baja** | Buenas prácticas, endurecimiento, riesgo preventivo o impacto limitado (p. ej. solo admin). |
