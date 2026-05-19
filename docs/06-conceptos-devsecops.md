# 06 · Conceptos DevSecOps clave

Este documento condensa los conceptos transversales que aparecen en el pipeline. Léelo como referencia: vuelve aquí cuando un término te suene en otro documento.

## DevSecOps en una frase

> Shift security left. La seguridad no es un audit final antes de producción; está **integrada en cada paso** del ciclo de desarrollo.

Comparación con el modelo clásico:

```mermaid
flowchart TB
    subgraph clasico[Modelo clásico · waterfall security]
        direction LR
        d1[Dev] --> q1[QA] --> a1[Audit final] --> p1[Prod]
        a1 -.problemas.-> d1
    end

    subgraph devsecops[DevSecOps · shift left]
        direction LR
        d2[Dev + Sec<br/>IDE plugins] --> c2[CI + Sec gates<br/>CodeQL · SCA] --> cd2[CD + Sec gates<br/>scan imagen · firma] --> p2[Prod + monitoreo<br/>continuo]
    end

    classDef bad fill:#f7768e,stroke:#7aa2f7,color:#1a1b26
    classDef good fill:#9ece6a,stroke:#7aa2f7,color:#1a1b26
    class d1,q1,a1,p1 bad
    class d2,c2,cd2,p2 good
```

## OWASP Top 10 (2021)

Lista de las 10 categorías de vulnerabilidades web más críticas, mantenida por OWASP. Las que cubre **este pipeline**:

| Código   | Categoría                  | Cómo se mitiga aquí                                                |
| -------- | -------------------------- | ------------------------------------------------------------------ |
| **A01**  | Broken Access Control      | `permissions:` mínimos por job                                     |
| **A02**  | Cryptographic Failures     | (cubierto por CodeQL: detecta `Math.random` para tokens, hashes sin salt) |
| **A03**  | Injection                  | CodeQL detecta XSS, SSRF, prototype pollution                      |
| **A06**  | Vulnerable Components      | Dependabot + `pnpm audit`                                          |
| **A07**  | Auth Failures              | CodeQL detecta JWT mal validado, tokens en localStorage            |
| **A08**  | Data Integrity Failures    | `--frozen-lockfile`, CodeQL detecta deserialización insegura       |
| **A09**  | Logging & Monitoring       | (parcial: artifacts de cobertura/audit como evidencia)             |

Las que **no se cubren todavía**:

- **A04** Insecure Design (proceso de diseño, no automatizable fácilmente).
- **A05** Security Misconfiguration (parcial: hadolint cubre Dockerfile).
- **A10** SSRF (CodeQL detecta algunos casos; DAST con OWASP ZAP iría más profundo).

## SAST vs SCA vs DAST

Las tres familias del análisis de seguridad:

| Familia  | Qué analiza         | Cuándo                | Ejemplos                          |
| -------- | ------------------- | --------------------- | --------------------------------- |
| **SAST** | Tu código fuente    | Sin ejecutar la app   | CodeQL, Semgrep, SonarQube        |
| **SCA**  | Tus dependencias    | Sin ejecutar la app   | Dependabot, Snyk, `pnpm audit`    |
| **DAST** | La app en ejecución | Lanzando requests reales | OWASP ZAP, Burp Suite          |

**Regla mnemónica:**
- SAST mira **tu código**.
- SCA mira **el código de otros que importas**.
- DAST mira **el comportamiento real** de la app.

Las tres son complementarias. Este pipeline cubre SAST y SCA. DAST está en el roadmap.

## Principio de mínimo privilegio

OWASP A01. Idea: **dar exactamente los permisos necesarios, ni uno más**.

### Aplicación a Actions

```yaml
permissions:
  contents: read    # default a nivel workflow → solo lectura

jobs:
  sast-codeql:
    permissions:
      security-events: write   # ← este job sí necesita escribir SARIF
```

Si una action de terceros se viera comprometida, el daño está limitado al scope que se le otorgó.

### Aplicación a Docker

En el Dockerfile:

```dockerfile
USER nginx           # ← no corremos como root
EXPOSE 8080          # ← puerto no privilegiado (no requiere root)
RUN chmod -R 555 /usr/share/nginx/html   # ← read-only
```

Si Nginx fuese vulnerado, el atacante quedaría limitado al usuario `nginx`, sin acceso a archivos del sistema.

## CVE, CWE, CVSS · las siglas que te confunden

| Sigla    | Qué es                                                                                                  | Ejemplo                                |
| -------- | ------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| **CVE**  | Common Vulnerabilities and Exposures: **un caso específico** identificado en una versión concreta       | `CVE-2024-12345`: bug en axios@1.6.0   |
| **CWE**  | Common Weakness Enumeration: la **categoría abstracta** del bug                                         | `CWE-79`: Cross-site Scripting         |
| **CVSS** | Common Vulnerability Scoring System: la **severidad numérica** de un CVE, 0-10                          | CVSS 9.8 = critical                    |

Relación: cada CVE concreto se clasifica bajo uno o más CWEs abstractos, y se le asigna un CVSS.

## SARIF · el formato estándar

**SARIF** (Static Analysis Results Interchange Format) es un JSON estructurado que cualquier herramienta de análisis estático puede producir. GitHub lo entiende nativamente:

```mermaid
flowchart LR
    tool[Herramienta SAST<br/>CodeQL · hadolint · Semgrep] --> sarif[SARIF JSON]
    sarif --> gh[GitHub Code Scanning UI<br/>Security tab]

    classDef tool fill:#7dcfff,stroke:#7aa2f7,color:#1a1b26
    classDef fmt fill:#e0af68,stroke:#7aa2f7,color:#1a1b26
    classDef ui fill:#9ece6a,stroke:#7aa2f7,color:#1a1b26
    class tool tool
    class sarif fmt
    class gh ui
```

En este pipeline lo usan:

- **CodeQL** (genera SARIF automáticamente al hacer `analyze`).
- **hadolint** (`format: sarif` en su configuración).

Ambos suben a la misma pestaña `Security → Code scanning alerts`, etiquetados con `category:` distintas para diferenciarlos.

## Concurrencia y cancelación

```yaml
concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true
```

Sin esto: tres pushes seguidos = tres pipelines en paralelo, gastando recursos en commits obsoletos.

Con esto: el push nuevo **cancela el anterior**. Solo el último corre hasta el final.

::: warning Cuidado en deploys
Nunca uses `cancel-in-progress: true` en workflows de **deploy a producción** — podrías cancelar un deploy a mitad de camino y dejar el sistema en estado inconsistente.
:::

## Caches y reproducibilidad

Dos cachés diferentes en este pipeline:

### Cache de pnpm
```yaml
key: ${{ runner.os }}-pnpm-${{ hashFiles('pnpm-lock.yaml') }}
```
- Se invalida cuando cambia el lockfile.
- Acelera install de minutos a segundos.

### Cache de capas Docker
```yaml
cache-from: type=gha
cache-to: type=gha,mode=max
```
- Usa el storage nativo de GitHub Actions.
- `mode=max` cachea TODAS las capas, no solo las finales.
- Acelera builds iterativos sin necesitar un registry intermedio.

## Frozen lockfile · ataques de cadena de suministro

```yaml
run: pnpm install --frozen-lockfile
```

Sin frozen-lockfile, `pnpm install` puede **modificar** el lockfile si encuentra resoluciones nuevas. Esto abre la puerta a:

- **Dependency confusion**: alguien sube un paquete con el mismo nombre que uno interno a un registry público con versión mayor. Sin lockfile estricto, pnpm podría instalar el malicioso.
- **Builds no reproducibles**: instalas hoy, instalo yo mañana, obtenemos versiones distintas.

`--frozen-lockfile` rechaza la instalación si el lockfile no coincide exactamente con `package.json`.

## OCI · Open Container Initiative

Es el **estándar abierto para imágenes Docker**. Las labels OCI son una convención de metadatos que `docker/metadata-action` agrega automáticamente:

| Label                                       | Significado            |
| ------------------------------------------- | ---------------------- |
| `org.opencontainers.image.source`           | URL del repo           |
| `org.opencontainers.image.revision`         | SHA del commit         |
| `org.opencontainers.image.created`          | Timestamp del build    |
| `org.opencontainers.image.title`            | Nombre legible         |
| `org.opencontainers.image.url`              | URL del proyecto       |
| `org.opencontainers.image.version`          | Versión / tag          |
| `org.opencontainers.image.description`      | Descripción            |
| `org.opencontainers.image.licenses`         | Licencia               |

**Beneficio:** desde la imagen en ghcr.io puedes saltar al commit exacto que la generó. Trazabilidad total.

## Secret scanning + Push protection

No están en el YAML — se configuran en la **UI del repositorio** (`Settings → Code security and analysis`).

- **Secret scanning**: GitHub escanea el repo en busca de tokens, claves API, contraseñas hardcodeadas. Si encuentra algo, alerta al admin.
- **Push protection**: bloquea pushes que contengan secrets detectados **antes de que lleguen al repo**.

En la minuta de Banmédica se mencionan como activos. Reemplazan a herramientas como Gitleaks.

## Defensa en profundidad

Concepto general: **múltiples capas de control independientes**. Si una falla, las otras siguen activas.

En este pipeline:

```mermaid
flowchart LR
    subgraph capas[9 capas independientes de defensa]
        direction TB
        c1[1. ESLint] --> c2[2. Tests]
        c2 --> c3[3. SAST · CodeQL]
        c3 --> c4[4. SCA · audit + Dependabot]
        c4 --> c5[5. Lint Dockerfile]
        c5 --> c6[6. Build imagen]
        c6 --> c7[7. Secret scanning + Push prot]
        c7 --> c8[8. Permisos mínimos]
        c8 --> c9[9. Imagen non-root]
    end
    capas --> prod[Producción endurecida]

    classDef capa fill:#7dcfff,stroke:#7aa2f7,color:#1a1b26
    classDef prod fill:#9ece6a,stroke:#7aa2f7,color:#1a1b26,font-weight:bold
    class c1,c2,c3,c4,c5,c6,c7,c8,c9 capa
    class prod prod
```

Ninguna de estas capas es perfecta. Las nueve juntas hacen muy difícil que algo malo llegue a producción.

---

▶ Siguiente: [07 · Flujo completo](/07-flujo-completo)
