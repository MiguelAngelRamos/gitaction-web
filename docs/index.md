---
layout: home

hero:
  name: "CI · Seguridad"
  text: "Pipeline DevSecOps explicado"
  tagline: Documentación pedagógica del workflow GitHub Actions del proyecto Angular 21 · Banmédica · Kibernum IT Academy
  actions:
    - theme: brand
      text: Empezar lectura
      link: /00-introduccion
    - theme: alt
      text: Ver flujo completo
      link: /07-flujo-completo
    - theme: alt
      text: Glosario
      link: /08-glosario

features:
  - icon: 🚀
    title: GitHub Actions
    details: Pipeline con 7 jobs encadenados, paralelización inteligente y caché optimizada. Reemplaza Jenkins según minuta Banmédica.
    link: /02-anatomia-workflow
    linkText: Ver anatomía →

  - icon: 🔒
    title: CodeQL · SAST
    details: Análisis estático nativo de GitHub con suite security-extended sobre TypeScript. Detecta XSS, SSRF, auth failures.
    link: /04-codeql-sast
    linkText: Cómo funciona →

  - icon: 📦
    title: Dependabot · SCA
    details: Bot automático que abre PRs cuando aparece un CVE. Complementado por pnpm audit como gate bloqueante en CI.
    link: /05-dependabot-sca
    linkText: Ver configuración →

  - icon: 🐳
    title: ghcr.io
    details: Publicación de imagen Docker multi-stage en GitHub Container Registry. Tags inmutables sha-xxxxx + latest.
    link: /03-jobs-detallados
    linkText: Ver jobs →

  - icon: 🛡️
    title: OWASP Top 10
    details: Cobertura explícita de A01, A03, A06, A07, A08. Defensa en profundidad con múltiples capas independientes.
    link: /06-conceptos-devsecops
    linkText: Conceptos clave →

  - icon: 📊
    title: Diagramas Mermaid
    details: Flujo del pipeline visualizado con diagramas SVG interactivos. Tema Tokyo Night nativo en cada gráfico.
    link: /07-flujo-completo
    linkText: Ver diagrama →
---

## Stack del pipeline

| Categoría                  | Herramienta elegida           | Reemplaza a       |
| -------------------------- | ----------------------------- | ----------------- |
| Orquestador CI/CD          | **GitHub Actions**            | Jenkins           |
| SAST (análisis estático)   | **CodeQL** (security-extended)| SonarQube         |
| SCA (vulns en dependencias)| **Dependabot** + `pnpm audit` | Snyk              |
| Lint de Dockerfile         | **hadolint**                  | —                 |
| Secret scanning            | GitHub Secret Scanning        | Gitleaks          |
| Registry de imágenes       | **ghcr.io**                   | Docker Hub privado|

## ¿Cómo está organizada esta documentación?

La lectura está pensada para ir de menos a más. Cada documento construye sobre el anterior.

<div class="tn-badge">Recomendado</div> Lee del 00 al 08 en orden. Si solo tienes 10 minutos, empieza por [00 · Introducción](/00-introduccion) y salta directo a [07 · Flujo completo](/07-flujo-completo).

::: tip Sobre este sitio
Generado con **VitePress** + tema **Tokyo Night** + diagramas **Mermaid**.  
El contenido vive como markdown en `docs/`. Las páginas se renderizan estáticas en build.
:::
