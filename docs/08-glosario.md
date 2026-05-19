# 08 · Glosario

Definiciones rápidas, alfabético. Si lees otro documento y un término te suena raro, búscalo aquí.

## A

**Action** — Pieza reutilizable de GitHub Actions. Identificada por `usuario/repo@version`. Ejemplo: `actions/checkout@v4`.

**Artifact** — Archivo o carpeta subida al final de un job. Se almacena en GitHub durante un tiempo (`retention-days`). Ejemplo en este proyecto: `coverage/` y `pnpm-audit.json`.

## B

**Buildx** — Constructor moderno de Docker. Soporta cache distribuida, builds multi-plataforma (arm64 + amd64), etc. Habilitado vía `docker/setup-buildx-action`.

**Build-mode** (CodeQL) — Modo de extracción de la base de datos. `none` para JS/TS (interpretado), `autobuild` o `manual` para compilados.

## C

**Cache** (de Actions) — Almacenamiento entre ejecuciones. Acelera install/build. Key del cache controla cuándo se invalida.

**Corepack** — Herramienta incluida en Node 16.10+ para gestionar versiones de gestores de paquetes (pnpm, yarn). Permite fijar `pnpm@10.33.0` sin instalar global.

**CodeQL** — Motor SAST de GitHub. Modela el código como base de datos y ejecuta queries declarativas.

**Concurrencia** (`concurrency:` en YAML) — Mecanismo para cancelar ejecuciones viejas de la misma rama cuando llega un push nuevo.

**CVE** — Common Vulnerabilities and Exposures. Identificador único de una vulnerabilidad concreta. Ejemplo: `CVE-2024-12345`.

**CVSS** — Common Vulnerability Scoring System. Severidad numérica (0-10) de un CVE.

**CWE** — Common Weakness Enumeration. Categoría abstracta del tipo de bug. Ejemplo: `CWE-79` = XSS.

## D

**DAST** — Dynamic Application Security Testing. Analiza la app **en ejecución**. Ejemplo: OWASP ZAP. (No incluido aún en este pipeline.)

**Dependabot** — Bot de GitHub que abre PRs automáticas cuando aparece una versión nueva (o CVE) en dependencias.

**Dependency confusion** — Ataque donde alguien publica un paquete con el mismo nombre que uno interno en un registry público con versión mayor, esperando que tu lockfile lo absorba.

**DevSecOps** — Filosofía de integrar seguridad en cada paso del ciclo dev/ops, no como audit final.

**Docker layer cache** — Cache de capas de imagen Docker. Cada `RUN`/`COPY` produce una capa; si los inputs no cambiaron, se reutiliza.

## E

**ESLint** — Linter de JS/TS. Detecta errores y antipatrones. Aquí se ejecuta vía `pnpm lint`.

## F

**Frozen lockfile** (`pnpm install --frozen-lockfile`) — Instala exactamente las versiones del lockfile. Falla si lockfile y `package.json` no concuerdan.

## G

**GHCR (ghcr.io)** — GitHub Container Registry. Servicio de hosting de imágenes Docker integrado en GitHub. Reemplaza a Docker Hub privado para este proyecto.

**GHA cache** (`type=gha`) — Cache nativa de GitHub Actions. Usada por `docker/build-push-action` para cachear capas sin requerir un registry intermedio.

**`GITHUB_TOKEN`** — Token efímero generado por GitHub al inicio de cada workflow. Su scope se controla con `permissions:`. No requiere configuración manual.

**`github.actor`** — Variable de contexto: usuario que disparó el workflow.

**`github.ref`** — Variable de contexto: referencia Git que disparó el workflow. Ejemplo: `refs/heads/main`.

## H

**hadolint** — Linter estático para Dockerfiles. Detecta antipatrones (correr como root, no fijar versiones, etc.).

## J

**Job** — Unidad de trabajo en Actions. Corre en una VM aislada. Puede depender de otros vía `needs:`.

## L

**Lockfile** (`pnpm-lock.yaml`) — Archivo que fija versiones exactas de cada dependencia, directa y transitiva. Garantiza builds reproducibles.

## M

**Mermaid** — Lenguaje de diagramas en markdown. Se renderiza como SVG en VitePress, Docusaurus, GitHub, etc.

**Mínimo privilegio** — Principio de seguridad: dar exactamente los permisos necesarios, ni uno más. Aplicado en este pipeline con `permissions:` por job.

**Multi-stage build** — Patrón de Dockerfile con varias etapas `FROM`. La etapa final solo trae lo necesario, dejando atrás el toolchain. Resultado: imagen final mucho más pequeña.

## N

**`needs:`** — Campo YAML que declara dependencias entre jobs. `needs: [test, sca]` significa "espera a que ambos terminen OK".

## O

**OCI** — Open Container Initiative. Estándar abierto para imágenes Docker. Incluye convención de labels (`org.opencontainers.image.*`).

**OWASP** — Open Worldwide Application Security Project. Organización sin fines de lucro. Famosa por el **Top 10** de vulnerabilidades web.

## P

**`paths-ignore:`** (CodeQL) — Lista de rutas a excluir del análisis. Reduce ruido y tiempo.

**`pnpm`** — Gestor de paquetes alternativo a npm/yarn. Más rápido y ahorra disco gracias a su store global con symlinks.

**`pnpm audit`** — Comando que revisa CVEs en las dependencias instaladas.

**Pull Request** — Propuesta de merge. En este pipeline, dispara todo el workflow excepto `push-to-ghcr`.

## R

**Runner** — Máquina virtual donde corre un job. GitHub provee runners gratuitos (`ubuntu-latest`, `windows-latest`, `macos-latest`).

## S

**SARIF** — Static Analysis Results Interchange Format. JSON estándar para reportes de análisis estático. CodeQL y hadolint emiten SARIF, GitHub lo recoge automáticamente.

**SAST** — Static Application Security Testing. Analiza el código **sin ejecutarlo**. Ejemplo: CodeQL.

**SCA** — Software Composition Analysis. Analiza **dependencias** en busca de CVEs. Ejemplo: Dependabot, `pnpm audit`.

**SBOM** — Software Bill of Materials. Inventario completo de componentes de un software. (Roadmap futuro con Syft.)

**Secret scanning** — Servicio de GitHub que escanea el repo en busca de tokens/contraseñas hardcodeadas. Activable en `Settings → Code security and analysis`.

**SHA** — En Git, identificador único de un commit (hash). Usado aquí como tag inmutable de imagen Docker: `:sha-abc1234`.

**`security-events: write`** — Permiso que permite subir SARIF a la pestaña Security del repo.

**`security-extended`** — Suite de queries de CodeQL. Añade ~40 queries sobre la suite por defecto. Más cobertura, más posibles falsos positivos.

## T

**Taint tracking** — Técnica de SAST. Marca inputs del usuario como "sucios" y rastrea su flujo hasta sinks peligrosos.

**Timeout** (`timeout-minutes:`) — Tiempo máximo permitido para un job. Evita que un job colgado consuma runners durante horas.

**Tokyo Night** — Paleta de colores oscura inspirada en las luces nocturnas de Tokio. Usada como tema visual de este sitio.

**Trigger** — Evento que dispara un workflow. En este pipeline: `push`, `pull_request`, `workflow_dispatch`.

## U

**`uses:`** — Campo YAML que invoca una action reutilizable. Ejemplo: `uses: actions/checkout@v4`.

## V

**VitePress** — Generador estático Vue + Vite que renderiza markdown a un sitio web rápido. Es el motor de este sitio.

**Vitest** — Test runner moderno alternativo a Jest. Usado por `@angular/build:unit-test` desde Angular 20+.

## W

**Workflow** — Archivo YAML en `.github/workflows/` que define un pipeline.

**`workflow_dispatch`** — Trigger manual desde la UI de GitHub. Útil para re-ejecutar tras rotar secrets.

---

▶ Volver al [inicio](/)
