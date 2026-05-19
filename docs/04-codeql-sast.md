# 04 · CodeQL y SAST

## ¿Qué es SAST?

**SAST** (Static Application Security Testing) analiza el **código fuente sin ejecutarlo**. Es como pasar un revisor experimentado por cada archivo del repo: lee, modela, busca patrones peligrosos y reporta.

Lo opuesto sería **DAST** (Dynamic Application Security Testing), que prueba la aplicación en ejecución (lanzando requests reales, fuzzing, etc.). Este proyecto solo hace SAST por ahora — DAST con OWASP ZAP está en el roadmap.

## ¿Qué es CodeQL?

Es el motor SAST nativo de GitHub. Su idea genial:

> **El código es una base de datos. Las vulnerabilidades son queries.**

CodeQL convierte tu código en una base de datos relacional (literalmente: tablas con funciones, clases, llamadas, flujos de datos) y luego ejecuta queries declarativas tipo SQL sobre ella.

```mermaid
flowchart LR
    code[Código fuente<br/>TypeScript / JS] --> extract[CodeQL<br/>extract]
    extract --> db[(Base de datos<br/>relacional)]
    db --> queries[Queries<br/>security-extended]
    queries --> sarif[SARIF<br/>findings + CWE]
    sarif --> ui[Security tab<br/>Code scanning alerts]

    classDef src fill:#7dcfff,stroke:#7aa2f7,color:#1a1b26
    classDef proc fill:#bb9af7,stroke:#7aa2f7,color:#1a1b26
    classDef data fill:#e0af68,stroke:#7aa2f7,color:#1a1b26
    classDef final fill:#9ece6a,stroke:#7aa2f7,color:#1a1b26
    class code src
    class extract,queries proc
    class db,sarif data
    class ui final
```

Una query de ejemplo (simplificada):

```ql
// "Encuéntrame todos los lugares donde un input del usuario fluye
// hasta innerHTML sin pasar por una sanitización"
from Variable input, Assignment ass
where input.isUserInput() and
      ass.getTarget().getName() = "innerHTML" and
      flow(input, ass) and
      not sanitizedOnPath(input, ass)
select ass, "Posible XSS"
```

Esto se llama **análisis de flujo de datos (taint tracking)**: marca ciertos valores como "sucios" (entradas del usuario) y rastrea por dónde fluyen. Si terminan en un sink peligroso sin pasar por sanitización, hay vulnerabilidad.

## Configuración en este proyecto

Archivo: `.github/codeql/codeql-config.yml`

```yaml
name: "CodeQL · Banmédica Practica"

queries:
  - uses: security-extended

paths-ignore:
  - "dist/"
  - "coverage/"
  - "node_modules/"
  - "**/*.spec.ts"
```

### Bloque `queries:`

Las queries vienen agrupadas en **suites**. Las dos principales:

| Suite                              | Tamaño aprox  | Qué cubre                                                |
| ---------------------------------- | ------------- | -------------------------------------------------------- |
| `security-and-quality` (default)   | ~150 queries  | Patrones de seguridad + calidad de código                |
| `security-extended`                | +40 queries   | Lo anterior + queries adicionales con más posibles falsos positivos |

Este proyecto usa `security-extended` porque es una app con autenticación JWT y datos sensibles (Banmédica = salud). Mejor un falso positivo de más que un CVE de menos.

### Bloque `paths-ignore:`

Le decimos a CodeQL **qué NO analizar**:

| Path             | ¿Por qué excluirlo?                                                  |
| ---------------- | -------------------------------------------------------------------- |
| `dist/`          | Código compilado por Angular. Analizar el bundle minificado es redundante y ruidoso. |
| `coverage/`      | Reportes de Vitest. No es código fuente.                             |
| `node_modules/`  | Dependencias de terceros. Sus vulnerabilidades las cubre Dependabot (SCA), no SAST. |
| `**/*.spec.ts`   | Tests unitarios. Los patrones "inseguros" en mocks/fixtures son falsos positivos (ej: contraseñas hardcodeadas que en realidad son `"test123"`). |

## OWASP Top 10 cubierto

Para una SPA Angular con JWT y proxy a un backend NestJS, CodeQL detecta principalmente:

### A03 · Injection

- **XSS** (Cross-Site Scripting): asignaciones a `innerHTML` con datos no sanitizados.
- **Prototype Pollution**: modificar `Object.prototype` permite inyectar propiedades en todos los objetos.
- **SSRF** (Server-Side Request Forgery): fetch/HttpClient con URL controlada por el usuario.
- **Eval / Function()**: ejecución de código dinámico desde input.

### A07 · Identification & Authentication Failures

- JWT validado incorrectamente (ej: aceptar `alg: none`).
- Tokens guardados en `localStorage` (vulnerable a XSS) en vez de cookies HttpOnly.
- Cookies sin flags `Secure`, `HttpOnly`, `SameSite`.

### A08 · Software and Data Integrity Failures

- Deserialización insegura (`JSON.parse` sobre input no validado en estructuras complejas).
- Uso de `Math.random()` para generar tokens (no es criptográficamente seguro — debe usarse `crypto.randomBytes` / `crypto.getRandomValues`).
- Hashes sin salt.

## ¿Cómo se ejecuta dentro del workflow?

El job `sast-codeql` tiene dos pasos:

```yaml
- name: Inicializar CodeQL
  uses: github/codeql-action/init@v3
  with:
    languages: javascript-typescript
    build-mode: none
    config-file: ./.github/codeql/codeql-config.yml

- name: Ejecutar análisis CodeQL
  uses: github/codeql-action/analyze@v3
  with:
    category: "/language:javascript-typescript"
```

### `build-mode: none`

CodeQL soporta tres modos de build:

| Modo        | Cuándo usarlo                                                       |
| ----------- | ------------------------------------------------------------------- |
| `autobuild` | Lenguajes que requieren compilación (Java, C++, etc.) — CodeQL intenta detectar y ejecutar el build automáticamente |
| `manual`    | Le indicas explícitamente cómo compilar                             |
| `none`      | Lenguajes interpretados (JS/TS/Python/Ruby) — no requiere compilar  |

Para Angular usamos `none` porque CodeQL puede leer TypeScript directamente sin transpilar.

## SARIF · el formato de los reportes

CodeQL emite los resultados en **SARIF** (Static Analysis Results Interchange Format), un estándar de OASIS para reportes de análisis estático.

GitHub lo recoge automáticamente y lo muestra en:

```
Repositorio → pestaña Security → Code scanning alerts
```

Cada alerta incluye:

- **Severidad** (error / warning / note).
- **CWE asociado** (Common Weakness Enumeration — ej: CWE-79 = XSS).
- **Archivo y línea** donde se detecta.
- **Path de flujo** (en taint tracking, muestra desde dónde fluye el dato sucio).
- **Sugerencia de fix** cuando aplica.

## ¿CodeQL sustituye a SonarQube?

Para este pipeline, **sí** — esa fue la decisión de Banmédica documentada en la minuta del 26 de marzo de 2026.

Diferencias prácticas:

|              | CodeQL                                            | SonarQube                                  |
| ------------ | ------------------------------------------------- | ------------------------------------------ |
| Hosting      | Nativo de GitHub, gratis para repos públicos      | Servidor propio o SonarCloud               |
| Fortaleza    | **Seguridad** (taint tracking sofisticado)        | **Calidad de código** (code smells, deuda técnica) |
| Idiomas      | 10 lenguajes principales                          | ~30 lenguajes                              |
| Integración  | Cero config con GH Actions                        | Requiere token + plugin                    |
| UI           | Pestaña Security del repo                         | Dashboard separado                         |

CodeQL es más fuerte en lo que aquí importa: **encontrar vulnerabilidades reales**. SonarQube brilla más en métricas de calidad (complejidad ciclomática, duplicación, mantenibilidad).

---

▶ Siguiente: [05 · Dependabot y SCA](/05-dependabot-sca)
