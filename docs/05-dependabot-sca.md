# 05 · Dependabot y SCA

## ¿Qué es SCA?

**SCA** (Software Composition Analysis) responde una pregunta concreta:

> "¿Alguna de las librerías que estoy usando tiene una vulnerabilidad conocida?"

Tu código puede ser perfecto, pero si dependes de `lodash@4.17.4` y esa versión tiene un CVE de prototype pollution, **eres vulnerable**. SCA se encarga de detectarlo.

Esto cubre **OWASP A06:2021 — Vulnerable and Outdated Components**.

## Dos capas de SCA en este proyecto

```mermaid
flowchart TD
    cve[Nuevo CVE publicado]
    cve --> dep[Dependabot<br/>semanal · lunes 06:00 SCL]
    cve --> audit[pnpm audit<br/>en cada push/PR]
    dep --> pr[Abre PR de update]
    audit --> gate{¿high o<br/>critical?}
    gate -->|Sí| block[Bloquea merge]
    gate -->|No| pass[Pipeline sigue]
    pr --> review[Equipo revisa y merge-a]

    classDef alert fill:#f7768e,stroke:#7aa2f7,color:#1a1b26,font-weight:bold
    classDef tool fill:#7dcfff,stroke:#7aa2f7,color:#1a1b26
    classDef gate fill:#e0af68,stroke:#bb9af7,color:#1a1b26
    classDef block fill:#f7768e,stroke:#7aa2f7,color:#1a1b26
    classDef pass fill:#9ece6a,stroke:#7aa2f7,color:#1a1b26
    class cve alert
    class dep,audit tool
    class gate gate
    class block block
    class pass,review,pr pass
```

| Capa                                     | Cuándo                | Cómo actúa                                       |
| ---------------------------------------- | --------------------- | ------------------------------------------------ |
| **Dependabot**                           | Background (semanal)  | Abre PRs proponiendo subir versión               |
| **`pnpm audit`** (job `sca-audit`)       | En cada push/PR       | Falla el pipeline si encuentra CVE high/critical |

**Sin la segunda capa**, una vulnerabilidad recién publicada el martes podría merge-arse a `main` antes del lunes siguiente, cuando Dependabot abriría la PR. Con la segunda capa, **ninguna PR puede merge-arse si introduce un CVE conocido**.

---

## Configuración de Dependabot

Archivo: `.github/dependabot.yml`

```yaml
version: 2

updates:
  - package-ecosystem: "npm"
    directory: "/"
    schedule:
      interval: "weekly"
      day: "monday"
      time: "06:00"
      timezone: "America/Santiago"
    open-pull-requests-limit: 5
    labels:
      - "dependencies"
      - "security"
    commit-message:
      prefix: "chore(deps)"
      include: "scope"

  - package-ecosystem: "github-actions"
    directory: "/"
    schedule:
      interval: "weekly"
      day: "monday"
      time: "06:00"
      timezone: "America/Santiago"
    open-pull-requests-limit: 5
    labels:
      - "ci"
      - "security"
    commit-message:
      prefix: "chore(ci)"
      include: "scope"
```

### Bloque por bloque

#### `package-ecosystem`

Dice qué tipo de dependencias vigilar. Tenemos **dos**:

##### `npm`
- Vigila `package.json` y `pnpm-lock.yaml`.
- Aunque la opción se llame "npm", **desde 2024 cubre pnpm-lock.yaml** automáticamente. No existe un ecosystem separado llamado `pnpm`.

##### `github-actions`
- Vigila las versiones de las propias actions que usa el workflow (`actions/checkout`, `codeql-action`, `hadolint-action`, etc.).
- ¿Por qué importa? Porque las actions también tienen CVEs. En 2024, la acción `tj-actions/changed-files` fue comprometida y robó secrets de miles de repos. Tener Dependabot vigilando las versiones de actions es una capa más de defensa.

#### `directory: "/"`

Dónde buscar el manifiesto. `/` significa raíz del repo. Para monorepos podrías tener varios bloques con `directory: "/frontend"`, `directory: "/api"`, etc.

#### `schedule:`

```yaml
schedule:
  interval: "weekly"
  day: "monday"
  time: "06:00"
  timezone: "America/Santiago"
```

Las PRs llegan **los lunes a las 6 AM hora de Santiago**. Pedagógicamente útil: aparecen antes del standup matinal, los alumnos las ven y revisan en grupo.

Otras cadencias posibles: `daily`, `monthly`. Más frecuente = más ruido pero respuesta más rápida a CVEs.

#### `open-pull-requests-limit: 5`

Tope de PRs **abiertas simultáneamente** por ecosistema. Sin esto, podrías despertar un lunes con 40 PRs abiertas y abandonarlas. Con tope de 5, Dependabot espera a que cierres alguna antes de abrir más.

#### `labels:` y `commit-message:`

Cosméticos pero útiles:

- Labels (`dependencies`, `security`, `ci`) permiten filtrar las PRs en la UI.
- El prefijo del commit (`chore(deps):`, `chore(ci):`) sigue **Conventional Commits**, facilitando los changelogs automáticos.

---

## Pull Requests automáticas: cómo se ven

Cuando Dependabot detecta una actualización, abre una PR como esta:

```
chore(deps): bump @angular/core from 21.0.1 to 21.0.2

Bumps @angular/core from 21.0.1 to 21.0.2.

- Release notes: https://github.com/angular/angular/releases
- Commits: https://github.com/angular/angular/compare/21.0.1...21.0.2

✓ All checks passed
```

Cada PR **dispara el pipeline completo** sobre la nueva versión. Si los tests pasan, la cobertura no baja y CodeQL/audit no detectan nada nuevo, puedes merge-arla con confianza.

## Alertas en la pestaña Security

Además de las PRs, Dependabot registra alertas en:

```
Repositorio → Security → Dependabot alerts
```

::: tip Activación manual requerida
La pestaña de Dependabot alerts requiere activación manual en `Settings → Code security and analysis → Dependabot alerts`.
:::

Cada alerta incluye:

- **Paquete y versión vulnerable**.
- **CVE asociado** (ej: `CVE-2024-12345`).
- **CVSS score** (severidad de 0 a 10).
- **Ruta de dependencia** (si es transitiva: `tu-app → libreria-A → libreria-vulnerable`).
- **Versión de fix**.

---

## El segundo nivel: `pnpm audit` en CI

Recordatorio del job `sca-audit`:

```yaml
- name: Auditoría bloqueante (high/critical, solo prod)
  run: pnpm audit --audit-level=high --prod

- name: Generar reporte JSON (informativo)
  if: always()
  run: pnpm audit --json > pnpm-audit.json || true
```

### `--audit-level=high`

Solo bloquea ante vulnerabilidades **high** o **critical** (en escala low / moderate / high / critical). Las moderate/low se reportan pero no rompen el pipeline.

**¿Por qué no bloquear con moderate?** Porque suelen ser falsos positivos o problemas en código no alcanzable. Bloquear todo paraliza el equipo y entrena a la gente a usar `--audit-level=critical` o, peor, a saltarse el gate.

### `--prod`

Ignora `devDependencies`. Razonamiento:

- Una vulnerabilidad en `vitest` o `eslint` solo es explotable mientras corres tests/lint **en local o en CI**.
- Esa vulnerabilidad **no llega a la imagen Docker**: el Dockerfile compila con `--prod` y solo el bundle final llega a producción.
- Por lo tanto, bloquear un deploy por un CVE en una devDependency no protege a los usuarios — solo retrasa al equipo.

---

## Flujo end-to-end ante un nuevo CVE

Imagina que el martes se publica un CVE crítico en `axios@1.6.0`. Tu proyecto usa esa versión.

### Caso A — sin Dependabot/audit
1. Tu pipeline sigue verde porque no detecta nada.
2. Sigues merge-ando código.
3. La imagen vulnerable llega a producción.
4. Atacantes la encuentran. Datos comprometidos.

### Caso B — con este pipeline
1. **Martes 13:00**: alguien empuja una feature. El job `sca-audit` corre `pnpm audit --audit-level=high --prod`.
2. Detecta el CVE en axios → **el pipeline falla**. El merge queda bloqueado.
3. **Miércoles**: el equipo investiga. Si hay parche, suben la versión. Si no, evalúan workaround.
4. **Lunes siguiente 06:00**: Dependabot abre una PR formal con la actualización. Pero el equipo ya la había aplicado manualmente porque el CI lo forzó.

::: tip Resultado
La imagen vulnerable **nunca llega a producción**.
:::

---

▶ Siguiente: [06 · Conceptos DevSecOps](/06-conceptos-devsecops)
