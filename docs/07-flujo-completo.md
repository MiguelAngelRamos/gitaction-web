# 07 · Flujo completo del pipeline

Este documento conecta todo lo visto. Visualizamos el pipeline de extremo a extremo y respondemos: **¿qué pasa exactamente, en qué orden, cuando alguien empuja código?**

## Diagrama del pipeline

```mermaid
flowchart TD
    push[Push o PR a main<br/>workflow_dispatch] --> conc[Concurrency check<br/>cancela viejos]
    conc --> install[install-and-lint<br/>checkout · node 22 · pnpm 10.33<br/>cache + install + lint]
    conc --> dlint[dockerfile-lint<br/>hadolint · SARIF → Security]

    install --> test[test<br/>vitest + coverage<br/>artifact 30d]
    install --> sast[sast-codeql<br/>init · analyze<br/>SARIF → Security]
    install --> sca[sca-audit<br/>pnpm audit high prod<br/>JSON artifact]

    test --> build[docker-build<br/>buildx · metadata-action<br/>build push=false · cache GHA]
    sast --> build
    sca --> build
    dlint --> build

    build --> cond{¿main && no PR?}
    cond -->|Sí| publish[push-to-ghcr<br/>login · metadata · build push=true]
    cond -->|No| fin([Fin · sin publicar])

    publish --> ghcr[(ghcr.io/owner/repo<br/>:sha-xxxxx · :latest)]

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

## Línea de tiempo de un push a `main`

Vamos a seguir un escenario concreto: **alguien hace `git push origin main`** con un commit que cambia un componente Angular.

### t = 0s · GitHub recibe el push
- Lee `.github/workflows/ci-security.yml`.
- Evalúa `on:` → match con `push.branches[main]`.
- Aplica `concurrency` → si hay un pipeline anterior corriendo en `main`, lo cancela.

### t = 5s · Asigna runners
- 2 runners Ubuntu en paralelo: uno para `install-and-lint`, otro para `dockerfile-lint`.

### t = 30s · `dockerfile-lint` empieza
- Checkout (rápido, repo pequeño).
- Corre hadolint sobre el `Dockerfile`.
- Genera `hadolint.sarif`.
- Sube SARIF a Security tab.
- ✓ Termina en ~1min total.

### t = 30s – 2min · `install-and-lint`
- Checkout.
- Setup Node 22 + pnpm 10.33 (Corepack).
- Restaura cache de pnpm (hit del lockfile → segundos).
- `pnpm install --frozen-lockfile`.
- `pnpm lint`. ✓
- ✓ Termina en ~2min.

### t = 2min · Dispatch en paralelo
- 3 nuevos runners arrancan: `test`, `sast-codeql`, `sca-audit`.

### t = 2min – 3min · `test`
- Setup + cache hit + install.
- `pnpm test:ci` → Vitest con coverage.
- Sube `coverage/` como artifact (retención 30 días).
- ✓ ~1min.

### t = 2min – 8min · `sast-codeql` (el más lento)
- Checkout.
- `codeql-action/init` → extrae base de datos del código (lento).
- `codeql-action/analyze` → ejecuta queries `security-extended`.
- Sube SARIF.
- ✓ ~6min.

### t = 2min – 3min · `sca-audit`
- Setup + cache hit + install.
- `pnpm audit --audit-level=high --prod`. ✓
- Genera `pnpm-audit.json`.
- Sube como artifact.
- ✓ ~1min.

### t = 8min · Punto de sincronización
- Los 4 jobs precedentes (`test`, `sast`, `sca`, `dockerfile-lint`) terminaron OK.
- `docker-build` (que tiene `needs: [test, sast-codeql, sca-audit, dockerfile-lint]`) arranca.

### t = 8min – 11min · `docker-build`
- Setup Buildx.
- `metadata-action` genera tags y labels OCI.
- Build multi-stage con `cache-from: type=gha`.
- `push: false` → no publica.
- ✓ ~3min (gracias al cache).

### t = 11min · `push-to-ghcr` arranca
- Condición `if:` → es push a main y no es PR → procede.

### t = 11min – 12min · `push-to-ghcr`
- Setup Buildx.
- Login en ghcr.io con `GITHUB_TOKEN`.
- `metadata-action` (misma config que `docker-build`).
- Build (reutiliza cache de `docker-build`) + push.
- ✓ ~1min.

### t = 12min · ✓ Pipeline completo
- Imagen disponible en `ghcr.io/usuario/repo:sha-abc1234` y `:latest`.
- Artifacts disponibles: `coverage-<sha>`, `pnpm-audit-<sha>` (30 días).
- Alertas (si las hay) en `Security → Code scanning alerts`.

## Diagrama de tiempos (Gantt)

```mermaid
gantt
    title Línea de tiempo del pipeline · push a main
    dateFormat ss
    axisFormat %M:%S

    section Gates paralelos
    dockerfile-lint     :a1, 00, 60s
    install-and-lint    :a2, 00, 120s

    section Análisis paralelos
    test                :b1, after a2, 60s
    sast-codeql         :b2, after a2, 360s
    sca-audit           :b3, after a2, 60s

    section Build & publish
    docker-build        :c1, after b2, 180s
    push-to-ghcr        :c2, after c1, 60s
```

## Línea de tiempo de una Pull Request

Idéntica a la anterior **excepto** que en t=11min `push-to-ghcr` evalúa su `if:`:

```yaml
if: github.ref == 'refs/heads/main' && github.event_name != 'pull_request'
```

- `github.event_name` = `pull_request` → condición falsa → **job omitido**.
- El pipeline termina en t=11min sin publicar imagen.

Resultado: la PR queda con todos los checks verdes (o rojos), y solo cuando se merge-a a `main` se publica imagen.

## ¿Qué pasa si un job falla?

GitHub Actions tiene un comportamiento jerárquico:

### Falla un step dentro de un job
- Si el step **no tiene `if: always()`**, los pasos posteriores del **mismo job** se omiten.
- El job se marca como ❌ failed.

### Falla un job entero
- Los jobs que dependen de él (vía `needs:`) **no se ejecutan**.
- Ejemplo: si `sca-audit` falla, `docker-build` no corre, y por lo tanto `push-to-ghcr` tampoco.

### Excepciones con `if: always()`
- Steps con `if: always()` corren aunque haya habido fallos previos en el job.
- Útil para: subir artifacts de cobertura aunque tests fallen, subir SARIF aunque hadolint encuentre errores, etc.

### Visualización en GitHub
- ❌ Roja: el pipeline está roto.
- ⚠️ Amarilla: en progreso o con warnings.
- ✓ Verde: todo OK.
- En la PR aparece como un check, y si hay protecciones de rama configuradas, **bloquea el merge**.

## Conexión con el registry de salida

```mermaid
flowchart LR
    main[Push a main] --> pipe[Pipeline OK]
    pipe --> ghcr[(ghcr.io/owner/repo)]
    ghcr --> sha[:sha-abc1234<br/>inmutable]
    ghcr --> latest[:latest<br/>móvil]
    sha --> prod[Producción<br/>K8s · pending sandbox]
    latest -.-> dev[Dev / staging]

    classDef trigger fill:#bb9af7,stroke:#7aa2f7,color:#1a1b26
    classDef pipe fill:#9ece6a,stroke:#7aa2f7,color:#1a1b26
    classDef registry fill:#73daca,stroke:#7aa2f7,color:#1a1b26,font-weight:bold
    classDef tag fill:#7dcfff,stroke:#7aa2f7,color:#1a1b26
    classDef env fill:#e0af68,stroke:#7aa2f7,color:#1a1b26
    class main trigger
    class pipe pipe
    class ghcr registry
    class sha,latest tag
    class prod,dev env
```

La regla pragmática: **producción siempre referencia tags `sha-xxxxx` inmutables**, nunca `:latest`. `:latest` es útil para desarrollo/staging, no para prod (porque cambia bajo tus pies).

## ¿Qué cambiará en el roadmap?

Lo documentado en la minuta de Banmédica y comentarios del workflow apunta a estos próximos pasos:

1. **Trivy** entre `docker-build` y `push-to-ghcr`: scan de CVEs en la imagen final.
2. **Cosign**: firmar la imagen tras el push para que clientes downstream verifiquen su origen.
3. **Syft**: generar SBOM (Software Bill of Materials) — inventario completo de la imagen.
4. **OWASP ZAP**: DAST contra un entorno de staging.
5. **Umbrales de cobertura** en `test` (cuando la suite crezca).
6. **Deploy a Kubernetes** tras `push-to-ghcr` (cuando exista sandbox corporativo).

---

▶ Siguiente: [08 · Glosario](/08-glosario)
