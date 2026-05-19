# 02 · Anatomía del workflow

Vamos a leer `ci-security.yml` **de arriba abajo**, parándonos en cada bloque importante antes de entrar a los jobs.

## El bloque `name`

```yaml
name: CI · Seguridad
```

Es el nombre humano que verás en la pestaña **Actions** de GitHub. Puramente cosmético, pero útil cuando tienes varios workflows.

## El bloque `on:` — disparadores

```yaml
on:
  push:
    branches: [main]
  pull_request:
    branches: [main]
  workflow_dispatch:
```

Tres maneras de iniciar este pipeline:

### 1. `push` a `main`
Cuando alguien hace `git push origin main` (típicamente tras un merge), el pipeline corre **completo**, incluyendo el job `push-to-ghcr` que publica la imagen Docker.

### 2. `pull_request` apuntando a `main`
Cuando alguien abre una PR contra `main`. Corre todo **excepto** `push-to-ghcr`. ¿Por qué? Porque ese job tiene un condicional:

```yaml
if: github.ref == 'refs/heads/main' && github.event_name != 'pull_request'
```

Si publicáramos desde PRs, cada PR sobreescribiría la imagen `:latest` en el registry — un desastre para el canal de despliegue.

### 3. `workflow_dispatch`
Permite a un humano lanzar el pipeline manualmente desde la UI ("Run workflow"). Útil para:
- Re-ejecutar tras rotar un secret.
- Probar el pipeline sin tener que hacer un push falso.
- Lanzar builds programados desde fuera (otro workflow puede dispararlo).

## El bloque `concurrency:`

```yaml
concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true
```

**Problema que resuelve:** un desarrollador hace tres pushes seguidos a su rama de feature. Sin esto, GitHub correría tres pipelines en paralelo, gastando minutos de runner en commits que ya están obsoletos.

**Cómo funciona:**

- `group:` define un identificador único. Aquí usamos `nombre-del-workflow + rama`. Dos ejecuciones del mismo workflow sobre la misma rama caen en el mismo grupo.
- `cancel-in-progress: true` → si llega una ejecución nueva al mismo grupo, **cancela la anterior**.

**Resultado:** menos minutos facturados y feedback más rápido al desarrollador (no espera por builds zombies).

## El bloque `permissions:` — mínimo privilegio

```yaml
permissions:
  contents: read
```

Cada workflow recibe un token efímero (`GITHUB_TOKEN`) que se inyecta automáticamente en el runner. Por defecto, GitHub le da permisos amplios. Esta declaración los **restringe a solo lectura del repo**.

**¿Por qué importa?** Si una action de terceros fuera maliciosa (o se viera comprometida — caso real: la action `tj-actions/changed-files` en 2025), su capacidad de daño quedaría limitada a leer código, no a publicar releases, modificar issues ni alterar protecciones de rama.

**Principio OWASP A01 (Broken Access Control):** dar solo los permisos estrictamente necesarios. Cada job que necesita más, los **declara explícitamente**:

| Job               | Permisos extra              | Para qué                                |
| ----------------- | --------------------------- | --------------------------------------- |
| `sast-codeql`     | `security-events: write`    | Subir SARIF a la pestaña Security       |
| `dockerfile-lint` | `security-events: write`    | Subir SARIF de hadolint                 |
| `push-to-ghcr`    | `packages: write`           | Push de imagen a ghcr.io                |

Todos los demás jobs solo declaran `contents: read` — no pueden hacer nada destructivo aunque alguien las comprometa.

## El bloque `jobs:`

Cada hijo bajo `jobs:` es un trabajo independiente. Pueden:

- **Correr en paralelo** por defecto.
- **Esperar a otro** mediante `needs:` (crea dependencias).
- **Correr en condiciones específicas** mediante `if:`.

Ejemplo de dependencias del pipeline:

```yaml
test:
  needs: install-and-lint           # espera a install-and-lint

sast-codeql:
  needs: install-and-lint           # también espera a install-and-lint (paralelo a test)

docker-build:
  needs: [test, sast-codeql, sca-audit, dockerfile-lint]  # espera a los 4

push-to-ghcr:
  needs: docker-build
  if: github.ref == 'refs/heads/main' && github.event_name != 'pull_request'
```

Lo que produce este DAG (Directed Acyclic Graph):

```mermaid
flowchart LR
    install[install-and-lint] --> test[test]
    install --> sast[sast-codeql]
    install --> sca[sca-audit]
    dlint[dockerfile-lint<br/>sin needs]

    test --> build[docker-build]
    sast --> build
    sca --> build
    dlint --> build
    build --> publish[push-to-ghcr<br/>solo en main]

    classDef gate fill:#bb9af7,stroke:#7aa2f7,color:#1a1b26
    classDef sec fill:#7dcfff,stroke:#7aa2f7,color:#1a1b26
    classDef build fill:#e0af68,stroke:#7aa2f7,color:#1a1b26
    classDef publish fill:#9ece6a,stroke:#7aa2f7,color:#1a1b26
    class install gate
    class test,sast,sca,dlint sec
    class build build
    class publish publish
```

## Patrones comunes de step

Verás dos formas de declarar un step:

### a) Acción reutilizable (`uses:`)

```yaml
- name: Checkout del código
  uses: actions/checkout@v4
```

`actions/checkout@v4` es una acción mantenida por GitHub que clona el repo. El `@v4` fija una versión mayor (acepta `v4.x.x`).

### b) Comando shell (`run:`)

```yaml
- name: Instalar dependencias
  run: pnpm install --frozen-lockfile
```

Se ejecuta directamente en el runner. Usa bash por defecto en Linux, PowerShell en Windows.

## El patrón `id:` + `outputs`

Algunos steps producen valores que otros consumen. Ejemplo del workflow:

```yaml
- name: Resolver ruta del store de pnpm
  id: pnpm-store
  shell: bash
  run: echo "STORE_PATH=$(pnpm store path --silent)" >> $GITHUB_OUTPUT

- name: Cache del store de pnpm
  uses: actions/cache@v4
  with:
    path: ${{ steps.pnpm-store.outputs.STORE_PATH }}
```

- El primer step escribe `STORE_PATH=...` en el archivo especial `$GITHUB_OUTPUT`.
- El segundo step lee `steps.pnpm-store.outputs.STORE_PATH` para saber qué carpeta cachear.

## El patrón `if: always()`

```yaml
- name: Subir cobertura como artifact
  uses: actions/upload-artifact@v4
  if: always()
```

Por defecto, si un step anterior falla, los siguientes se omiten. `if: always()` fuerza la ejecución **aunque haya habido fallos previos**. Lo usamos para:

- Subir reportes de cobertura incluso si los tests fallaron (queremos ver qué cubría).
- Subir reportes de auditoría aunque el gate de seguridad haya roto.
- Subir SARIF de hadolint aunque haya errores (sirve como evidencia).

## El patrón `timeout-minutes`

Cada job tiene un `timeout-minutes:`. Sin esto, un job colgado consumiría runners durante 6 horas (límite por defecto de GitHub). Los timeouts de este proyecto:

| Job               | Timeout | Razón                                       |
| ----------------- | ------- | ------------------------------------------- |
| `install-and-lint`| 10      | Install + lint nunca tardan más             |
| `test`            | 10      | Suite mínima, holgura amplia                |
| `sast-codeql`     | 20      | CodeQL es el más lento (extrae base de datos) |
| `sca-audit`       | 10      | `pnpm audit` es muy rápido                  |
| `dockerfile-lint` | 5       | hadolint es instantáneo                     |
| `docker-build`    | 15      | Build multi-stage con cache                 |
| `push-to-ghcr`    | 10      | Solo capas nuevas, el resto viene de cache  |

---

▶ Siguiente: [03 · Jobs detallados](/03-jobs-detallados)
