# 01 · Estructura de archivos en `.github/`

GitHub reserva la carpeta `.github/` para configuración del repositorio. Este proyecto tiene tres archivos dentro de ella, cada uno con un propósito distinto:

```
.github/
├── workflows/
│   └── ci-security.yml         ← el pipeline CI/CD principal
├── codeql/
│   └── codeql-config.yml       ← configuración avanzada de CodeQL
└── dependabot.yml              ← configuración del bot de actualizaciones
```

```mermaid
flowchart LR
    root[.github/]
    root --> wf[workflows/]
    root --> ql[codeql/]
    root --> dep[dependabot.yml]
    wf --> wfile[ci-security.yml<br/>pipeline principal]
    ql --> qfile[codeql-config.yml<br/>queries + paths-ignore]

    classDef folder fill:#bb9af7,stroke:#7aa2f7,color:#1a1b26,font-weight:bold
    classDef file fill:#7dcfff,stroke:#7aa2f7,color:#1a1b26
    class root,wf,ql folder
    class wfile,qfile,dep file
```

## 1. `.github/workflows/ci-security.yml`

Es el corazón del pipeline. GitHub escanea automáticamente cualquier `.yml` dentro de `.github/workflows/` y lo trata como un workflow ejecutable.

**Qué define:**

- **Cuándo correr** (`on:`): push y PRs a `main`, más disparo manual.
- **Concurrencia**: cancela ejecuciones viejas de la misma rama si llega un push nuevo.
- **Permisos por defecto**: solo lectura (`contents: read`) — los jobs que necesiten más, los piden explícitamente.
- **Jobs**: 7 trabajos encadenados que cubren lint, tests, SAST, SCA, lint de Dockerfile, build y publish.

Lo desglosaremos en detalle en [02 · Anatomía del workflow](/02-anatomia-workflow) y [03 · Jobs detallados](/03-jobs-detallados).

## 2. `.github/codeql/codeql-config.yml`

CodeQL es el motor **SAST** de GitHub. Por defecto corre con una suite estándar de queries, pero este archivo lo extiende para detectar más patrones inseguros relevantes a una SPA Angular con autenticación JWT.

**Qué configura:**

- **`queries: security-extended`** → activa ~40 queries adicionales sobre la suite por defecto (`security-and-quality`).
- **`paths-ignore:`** → excluye `dist/`, `coverage/`, `node_modules/` y archivos `*.spec.ts` para reducir ruido y falsos positivos.

Detalle completo en [04 · CodeQL y SAST](/04-codeql-sast).

## 3. `.github/dependabot.yml`

Dependabot es un servicio nativo de GitHub que monitorea dependencias y abre **Pull Requests automáticas** cuando aparece una versión nueva o una vulnerabilidad.

**Qué configura:**

- **Dos ecosistemas**:
  1. `npm` → vigila `package.json` + `pnpm-lock.yaml`.
  2. `github-actions` → vigila las versiones de las propias actions (`checkout`, `codeql-action`, etc.).
- **Cadencia**: revisión semanal, los lunes a las 06:00 hora de Santiago.
- **Límite**: máximo 5 PRs abiertas por ecosistema (para no abrumar al equipo).
- **Labels y prefijo de commit**: para que las PRs sean fácilmente identificables (`chore(deps)`, `chore(ci)`).

Detalle completo en [05 · Dependabot y SCA](/05-dependabot-sca).

## ¿Por qué tres archivos separados?

Podrías meter todo en un único YAML monolítico, pero la separación tiene ventajas pedagógicas y operativas:

| Archivo                          | Lo edita...           | Cuándo se aplica                          |
| -------------------------------- | --------------------- | ----------------------------------------- |
| `workflows/ci-security.yml`      | El equipo de DevOps   | En cada push/PR                           |
| `codeql/codeql-config.yml`       | El equipo de seguridad| Cuando CodeQL corre dentro del workflow   |
| `dependabot.yml`                 | Cualquiera del equipo | Continuo, en background (no depende de pushes) |

Esto también permite que **Dependabot mantenga actualizadas las versiones de las actions del workflow**: cuando GitHub publica `actions/checkout@v5`, Dependabot abre una PR cambiando `@v4` → `@v5` automáticamente. Sin un archivo separado, la configuración del bot tendría que vivir mezclada con el pipeline.

## Ubicaciones que GitHub reconoce automáticamente

GitHub trata estos paths como **convenciones** — no son rutas arbitrarias:

| Ruta                                 | Reconocida por                          |
| ------------------------------------ | --------------------------------------- |
| `.github/workflows/*.yml`            | El motor de Actions                     |
| `.github/dependabot.yml`             | Dependabot                              |
| `.github/CODEOWNERS`                 | Reglas de revisión automática (no usada aún) |
| `.github/ISSUE_TEMPLATE/`            | Plantillas de issues                    |
| `.github/PULL_REQUEST_TEMPLATE.md`   | Plantilla de PRs                        |

`.github/codeql/codeql-config.yml` es *referenciada* desde el workflow, así que su ruta es arbitraria — podría llamarse `config/codeql.yml` y solo habría que actualizar el `config-file:` del workflow.

---

▶ Siguiente: [02 · Anatomía del workflow](/02-anatomia-workflow)
