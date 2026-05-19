# 03 · Jobs detallados

Cada job tiene su propio runner (una VM Ubuntu efímera). Cuando un job termina, esa VM se destruye — no comparten estado entre sí. Si necesitan compartir algo (un build artifact), lo suben con `upload-artifact` y el siguiente job lo descarga.

Vamos uno por uno.

---

## Job 1 · `install-and-lint`

**Misión:** ser el gate inicial. Si el código no parsea o falla ESLint, no tiene sentido seguir.

```yaml
install-and-lint:
  name: Instalar dependencias y lint
  runs-on: ubuntu-latest
  timeout-minutes: 10
```

### Pasos clave

1. **`actions/checkout@v4`** → clona el repo dentro del runner.
2. **`actions/setup-node@v4` con `node-version: 22`** → instala Node 22. ¿Por qué la 22 y no la latest? Porque el Dockerfile usa `node:22-alpine`. **Mantener la misma mayor entre CI y runtime evita el clásico "funciona en local pero falla en el contenedor"**.
3. **Habilitar pnpm vía Corepack:**
   ```yaml
   run: |
     corepack enable
     corepack prepare pnpm@10.33.0 --activate
   ```
   Corepack viene preinstalado con Node 22. Es la forma **oficial** de fijar la versión exacta de pnpm sin depender de un `npm install -g pnpm` (que cambia en cada release).
4. **Cache del store de pnpm:**
   ```yaml
   uses: actions/cache@v4
   with:
     path: ${{ steps.pnpm-store.outputs.STORE_PATH }}
     key: ${{ runner.os }}-pnpm-${{ hashFiles('pnpm-lock.yaml') }}
     restore-keys: |
       ${{ runner.os }}-pnpm-
   ```
   - **`key:`** incluye el hash del lockfile. Si el lockfile cambia, la key cambia → la cache se regenera automáticamente.
   - **`restore-keys:`** es un fallback. Si no hay match exacto, usa la cache más reciente con el prefijo `ubuntu-pnpm-`. Esto acelera las builds aunque el lockfile haya cambiado un poquito.
5. **`pnpm install --frozen-lockfile`** → instala las versiones exactas del lockfile. Si `package.json` y `pnpm-lock.yaml` no concuerdan, **falla**. Esto:
   - Garantiza builds reproducibles.
   - Bloquea ataques de *dependency confusion* donde alguien manipula el lockfile a mano.
6. **`pnpm lint`** → ejecuta ESLint sobre `src/`. Falla solo por errores, no por warnings (decisión pedagógica: no frustrar a los alumnos con detalles cosméticos durante el curso).

---

## Job 2 · `test`

**Misión:** ejecutar los tests unitarios y subir el reporte de cobertura como artifact.

```yaml
test:
  needs: install-and-lint
```

Repite los pasos de checkout / setup / cache (cada job es una VM nueva — no hay forma de "heredar" el estado del job anterior).

### Pasos específicos

1. **`pnpm test:ci`** → ejecuta `@angular/build:unit-test`, que delega en Vitest con `--no-watch --coverage`.
2. **Subir cobertura como artifact:**
   ```yaml
   uses: actions/upload-artifact@v4
   if: always()
   with:
     name: coverage-${{ github.sha }}
     path: coverage/
     retention-days: 30
   ```
   - **`if: always()`** sube el artifact aunque los tests fallen.
   - **`name:`** incluye el SHA del commit → un artifact por commit, fácil de auditar.
   - **`retention-days: 30`** → política de Banmédica: suficiente para auditoría post-mortem, sin acumular storage.

::: warning Limitación documentada
No hay umbral de cobertura porque la base de tests es mínima (1 spec en 39 archivos TS). Está en el roadmap.
:::

---

## Job 3 · `sast-codeql`

**Misión:** análisis estático de seguridad. Detecta patrones inseguros **leyendo el código**, no ejecutándolo.

```yaml
sast-codeql:
  needs: install-and-lint
  timeout-minutes: 20
  permissions:
    contents: read
    actions: read
    security-events: write   # ← clave para subir SARIF
```

### Pasos

1. **Inicializar CodeQL:**
   ```yaml
   uses: github/codeql-action/init@v3
   with:
     languages: javascript-typescript
     build-mode: none
     config-file: ./.github/codeql/codeql-config.yml
   ```
   - **`languages: javascript-typescript`** → analiza TS y JS de una sola pasada.
   - **`build-mode: none`** → no necesita compilar nada. Angular es interpretado para CodeQL.
   - **`config-file:`** → apunta a la configuración avanzada (ver [04](/04-codeql-sast)).
2. **Analizar:**
   ```yaml
   uses: github/codeql-action/analyze@v3
   with:
     category: "/language:javascript-typescript"
   ```
   Sube el SARIF (formato estándar de reportes de seguridad) a **Security → Code scanning alerts** del repo. Cada hallazgo viene con su CWE asociado.

### ¿Qué detecta CodeQL aquí?
Ver [04 · CodeQL y SAST](/04-codeql-sast) para el detalle, pero en resumen:
- **OWASP A03** Injection (XSS, SSRF, prototype pollution)
- **OWASP A07** Auth failures (tokens mal manejados)
- **OWASP A08** Data integrity failures

---

## Job 4 · `sca-audit`

**Misión:** revisar las dependencias en busca de CVEs conocidos.

```yaml
sca-audit:
  needs: install-and-lint
```

### Pasos clave

1. Setup estándar (Node + pnpm + cache + install).
2. **Auditoría bloqueante:**
   ```yaml
   run: pnpm audit --audit-level=high --prod
   ```
   - **`--audit-level=high`** → falla solo si hay vulnerabilidades **high o critical**. Las moderate/low se reportan pero no bloquean.
   - **`--prod`** → ignora `devDependencies`. Un CVE en ESLint o Vitest no llega al contenedor de producción, así que no debería bloquear el deploy.
3. **Reporte JSON informativo:**
   ```yaml
   run: pnpm audit --json > pnpm-audit.json || true
   ```
   - El `|| true` evita que falle el step. El gate ya lo dio el paso anterior; este JSON es solo evidencia.
4. **Subir como artifact** con retención de 30 días.

### ¿Por qué SCA si ya tenemos Dependabot?

Buena pregunta. Las dos herramientas son **complementarias**:

| Herramienta            | Cuándo actúa            | Qué hace                                       |
| ---------------------- | ----------------------- | ---------------------------------------------- |
| **Dependabot**         | En background, semanal  | Abre PRs de actualización cuando aparece un CVE |
| **`pnpm audit` en CI** | En cada push/PR         | **Bloquea el merge** si hay un CVE high/critical sin parche |

Sin el step de CI, una vulnerabilidad recién publicada podría merge-arse antes de que Dependabot tuviera tiempo de abrir la PR.

---

## Job 5 · `dockerfile-lint`

**Misión:** lint estático del Dockerfile. Detectar antipatrones (correr como root, no fijar versiones, copias innecesarias, etc.).

```yaml
dockerfile-lint:
  runs-on: ubuntu-latest
  timeout-minutes: 5
  permissions:
    contents: read
    security-events: write
```

::: tip Nota
Este job **NO tiene `needs:`** — corre en paralelo desde el inicio del pipeline. ¿Por qué? Es barato (5 min) y no depende de dependencias instaladas. Feedback más rápido al desarrollador.
:::

### Pasos

1. **hadolint:**
   ```yaml
   uses: hadolint/hadolint-action@v3.1.0
   with:
     dockerfile: Dockerfile
     format: sarif
     output-file: hadolint.sarif
     failure-threshold: error
     no-fail: false
   ```
   - **`failure-threshold: error`** → solo errores bloquean. Warnings se reportan pero pasan.
   - **`format: sarif`** → genera reporte en formato SARIF.
2. **Subir SARIF a Code Scanning** → aparece en la misma pestaña Security que CodeQL, etiquetado con `category: hadolint`.

### Qué detecta hadolint en este Dockerfile

El Dockerfile actual ya implementa muchas mejores prácticas (multi-stage, USER non-root, pin de versiones). hadolint sirve principalmente para **capturar regresiones** si alguien edita el Dockerfile en el futuro y mete un antipatrón.

---

## Job 6 · `docker-build`

**Misión:** construir la imagen sin publicarla. Es el **último gate**: si todos los análisis pasan pero el Dockerfile no compila la app, queremos enterarnos antes de tocar ghcr.io.

```yaml
docker-build:
  needs: [test, sast-codeql, sca-audit, dockerfile-lint]
```

### Pasos clave

1. **`docker/setup-buildx-action@v3`** → habilita Buildx, el constructor moderno de Docker (necesario para cache distribuida y multi-arch).
2. **`docker/metadata-action@v5`** — el corazón del job:
   ```yaml
   id: meta
   uses: docker/metadata-action@v5
   with:
     images: ghcr.io/${{ github.repository }}
     tags: |
       type=sha,prefix=sha-,format=short
       type=raw,value=latest,enable={{is_default_branch}}
   ```
   Esta action hace tres cosas críticas:
   - **Normaliza el nombre de la imagen a minúsculas** → resuelve el error clásico "repository name must be lowercase" cuando el owner del repo tiene mayúsculas (ej: `MiguelAngelRamos`).
   - **Genera tags automáticamente:** `sha-abc1234` (cada commit) y `latest` (solo en `main`).
   - **Emite labels OCI estándar automáticamente:** `org.opencontainers.image.source`, `revision`, `created`, `title`, `url`, `version`, `description`, `licenses`. Esto da trazabilidad: desde la imagen puedes saltar al commit exacto que la generó.
3. **Build local:**
   ```yaml
   uses: docker/build-push-action@v6
   with:
     push: false                  # ← clave: NO publica
     tags: ${{ steps.meta.outputs.tags }}
     labels: ${{ steps.meta.outputs.labels }}
     cache-from: type=gha
     cache-to: type=gha,mode=max
   ```
   - **`push: false`** → solo construye, no sube.
   - **`type=gha`** → usa el cache nativo de GitHub Actions (no requiere un registry intermedio).
   - **`mode=max`** → cachea TODAS las capas, no solo las finales.

---

## Job 7 · `push-to-ghcr`

**Misión:** publicar la imagen en ghcr.io. **Solo se ejecuta en push a main**, nunca en PRs.

```yaml
push-to-ghcr:
  needs: docker-build
  if: github.ref == 'refs/heads/main' && github.event_name != 'pull_request'
  permissions:
    contents: read
    packages: write    # ← necesario para push a ghcr.io
```

### Pasos

1. **Setup Buildx** (igual que `docker-build`).
2. **Login en ghcr.io:**
   ```yaml
   uses: docker/login-action@v3
   with:
     registry: ghcr.io
     username: ${{ github.actor }}
     password: ${{ secrets.GITHUB_TOKEN }}
   ```
   - **`GITHUB_TOKEN`** es un secret **efímero** que GitHub genera para cada ejecución. **No requiere configuración manual** — funciona out-of-the-box.
   - **`github.actor`** es el usuario que disparó el workflow.
3. **`docker/metadata-action@v5`** → MISMA configuración que `docker-build`. ¿Por qué repetirla? Porque los outputs de un job no son accesibles desde otro: cada job vive en una VM aislada. Tener la misma config en los dos jobs garantiza **tags consistentes**.
4. **Build + push:**
   ```yaml
   uses: docker/build-push-action@v6
   with:
     push: true                   # ← ahora sí publica
     tags: ${{ steps.meta.outputs.tags }}
     labels: ${{ steps.meta.outputs.labels }}
     cache-from: type=gha
     cache-to: type=gha,mode=max
   ```
   Gracias al cache compartido con `docker-build`, este step casi no reconstruye nada — solo empuja capas nuevas.

### ¿Qué etiquetas quedan en ghcr.io tras un push a main?

- `ghcr.io/usuario/repo:sha-abc1234` (inmutable, único por commit)
- `ghcr.io/usuario/repo:latest` (móvil, apunta al último commit de main)

---

▶ Siguiente: [04 · CodeQL y SAST](/04-codeql-sast)
