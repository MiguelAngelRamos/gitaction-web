# web-documentacion

Sitio web estático con la documentación del pipeline CI/CD DevSecOps del proyecto `angular-test-actions`.

- **Generador:** [VitePress](https://vitepress.dev) (Vue + Vite, markdown-first).
- **Tema:** Tokyo Night (paleta personalizada vía CSS variables).
- **Diagramas:** [Mermaid](https://mermaid.js.org) integrado vía `vitepress-plugin-mermaid`.

## Cómo correrlo

```bash
# Instalar dependencias (una sola vez)
pnpm install
# o npm install

# Servidor de desarrollo (hot reload)
pnpm dev

# Build para producción
pnpm build

# Servir el build localmente
pnpm preview
```

El servidor de desarrollo arranca por defecto en `http://localhost:5173`.

## Estructura

```
web-documentacion/
├── docs/
│   ├── .vitepress/
│   │   ├── config.ts        ← navegación, sidebar, Mermaid
│   │   └── theme/
│   │       ├── index.ts     ← extiende el tema default
│   │       └── style.css    ← paleta Tokyo Night
│   ├── index.md             ← landing
│   ├── 00-introduccion.md
│   ├── 01-estructura-archivos.md
│   ├── 02-anatomia-workflow.md
│   ├── 03-jobs-detallados.md
│   ├── 04-codeql-sast.md
│   ├── 05-dependabot-sca.md
│   ├── 06-conceptos-devsecops.md
│   ├── 07-flujo-completo.md
│   └── 08-glosario.md
├── package.json
└── .gitignore
```

## Editar contenido

Cada `.md` en `docs/` es una página. Para añadir una nueva:

1. Crea el archivo `docs/nueva-pagina.md`.
2. Añade la entrada al `sidebar` en `docs/.vitepress/config.ts`.

## Personalizar el tema

Los colores Tokyo Night están como variables CSS en `docs/.vitepress/theme/style.css`. Cámbialos ahí.

## Diagramas Mermaid

Dentro de cualquier `.md`:

````markdown
```mermaid
flowchart TD
    A --> B
```
````
