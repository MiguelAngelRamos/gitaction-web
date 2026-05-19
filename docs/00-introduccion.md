# 00 · Introducción a CI/CD y GitHub Actions

## ¿Qué problema resolvemos?

Imagina que cinco desarrolladores trabajan en este proyecto Angular. Cada uno hace cambios, cada uno los prueba *en su máquina*, y al final del día empujan código a la rama `main`. ¿Qué puede salir mal?

- Un desarrollador olvidó correr los tests → la app rompe en producción.
- Otro instaló una librería con una vulnerabilidad crítica → datos de pacientes expuestos.
- Otro escribió `innerHTML = userInput` → XSS al canto.
- Otro construyó la imagen Docker como root → escalada de privilegios.

**CI/CD** existe para que esto no dependa de la disciplina humana. Cada vez que alguien empuja código, una máquina automática:

1. Compila el proyecto.
2. Ejecuta los tests.
3. Analiza el código en busca de patrones inseguros.
4. Revisa que las dependencias no tengan CVEs conocidos.
5. Construye la imagen Docker.
6. Si todo pasa, publica el artefacto listo para desplegar.

Si **algún paso falla**, el pipeline se detiene y el merge a `main` queda bloqueado. Ningún humano puede saltarse el control.

## Las siglas que vas a ver

| Sigla        | Significado                                  | Qué hace                                                              |
| ------------ | -------------------------------------------- | --------------------------------------------------------------------- |
| **CI**       | Continuous Integration                       | Integra cambios constantemente: cada push se compila y se valida      |
| **CD**       | Continuous Delivery / Deployment             | Entrega/Despliega de forma automática lo validado por CI              |
| **DevSecOps**| Development + Security + Operations          | Filosofía: la seguridad NO es un paso final, está embebida en CI/CD   |
| **SAST**     | Static Application Security Testing          | Analiza el código **sin ejecutarlo** (CodeQL)                         |
| **SCA**      | Software Composition Analysis                | Analiza las **dependencias** en busca de CVEs (Dependabot, `pnpm audit`) |
| **DAST**     | Dynamic Application Security Testing         | Analiza la app **en ejecución** (no incluido aún)                     |

## ¿Qué es GitHub Actions?

Es el motor de CI/CD nativo de GitHub. Funciona así:

```mermaid
flowchart LR
    push[Push o PR] --> read[GitHub lee<br/>.github/workflows/*.yml]
    read --> spawn[Lanza runners<br/>VMs efímeras]
    spawn --> exec[Ejecuta jobs<br/>en paralelo o secuencia]

    classDef trigger fill:#bb9af7,stroke:#7aa2f7,color:#1a1b26
    classDef step fill:#7dcfff,stroke:#7aa2f7,color:#1a1b26
    classDef final fill:#9ece6a,stroke:#7aa2f7,color:#1a1b26
    class push trigger
    class read,spawn step
    class exec final
```

**Conceptos clave:**

- **Workflow**: un archivo YAML en `.github/workflows/`. Define qué se ejecuta y cuándo. Este proyecto tiene uno solo: `ci-security.yml`.
- **Job**: una unidad de trabajo que se ejecuta en una máquina virtual aislada (un *runner*). Los jobs pueden correr en paralelo o en secuencia.
- **Step**: cada paso dentro de un job. Puede ser un comando shell (`run:`) o una acción reutilizable (`uses:`).
- **Action**: una pieza reutilizable mantenida por la comunidad o por GitHub (ej: `actions/checkout@v4` para clonar el repo).
- **Runner**: la máquina virtual (Ubuntu, Windows, macOS) donde corre el job. GitHub provee runners gratuitos para repos públicos.

## ¿Cuándo se dispara nuestro pipeline?

Mira las primeras líneas de `ci-security.yml`:

```yaml
on:
  push:
    branches: [main]
  pull_request:
    branches: [main]
  workflow_dispatch:
```

Esto significa:

1. **`push` a `main`** → se ejecuta el pipeline completo, incluyendo la publicación de imagen.
2. **`pull_request` apuntando a `main`** → se ejecuta todo *excepto* la publicación de imagen (no queremos imágenes etiquetadas como `:latest` desde PRs).
3. **`workflow_dispatch`** → permite a un humano lanzarlo manualmente desde la UI de GitHub. Útil para re-ejecutar tras un cambio en secrets o para probar.

## El gran panorama de este pipeline

```mermaid
flowchart TD
    push[Push o PR a main] --> conc[Concurrency check]
    conc --> install[install-and-lint]
    conc --> dlint[dockerfile-lint]
    install --> test[test]
    install --> sast[sast-codeql]
    install --> sca[sca-audit]
    test --> build[docker-build]
    sast --> build
    sca --> build
    dlint --> build
    build --> cond{¿push a main<br/>y NO PR?}
    cond -->|Sí| publish[push-to-ghcr]
    cond -->|No| fin([Fin · sin publicar])
    publish --> ghcr[(ghcr.io<br/>imagen publicada)]

    classDef trigger fill:#bb9af7,stroke:#7aa2f7,color:#1a1b26,font-weight:bold
    classDef gate fill:#7dcfff,stroke:#7aa2f7,color:#1a1b26
    classDef sec fill:#9ece6a,stroke:#7aa2f7,color:#1a1b26
    classDef build fill:#e0af68,stroke:#7aa2f7,color:#1a1b26
    classDef decision fill:#ff9e64,stroke:#bb9af7,color:#1a1b26
    classDef final fill:#f7768e,stroke:#7aa2f7,color:#1a1b26
    classDef registry fill:#73daca,stroke:#7aa2f7,color:#1a1b26,font-weight:bold

    class push trigger
    class conc,install gate
    class test,sast,sca,dlint sec
    class build,publish build
    class cond decision
    class fin final
    class ghcr registry
```

En el [documento 07](/07-flujo-completo) verás este diagrama con todos los detalles. Por ahora, quédate con la idea: **el pipeline es un embudo de gates de seguridad**. Solo lo que sobrevive a todos los filtros llega a producción.

---

▶ Siguiente: [01 · Estructura de archivos en `.github/`](/01-estructura-archivos)
