import { defineConfig } from 'vitepress'
import { withMermaid } from 'vitepress-plugin-mermaid'

export default withMermaid(
  defineConfig({
    title: 'CI · Seguridad',
    titleTemplate: ':title · DevSecOps Angular',
    description: 'Documentación pedagógica del pipeline GitHub Actions del proyecto Angular 21 · Banmédica',
    lang: 'es-ES',
    cleanUrls: true,
    lastUpdated: true,

    head: [
      ['meta', { name: 'theme-color', content: '#7aa2f7' }],
      ['meta', { property: 'og:title', content: 'CI · Seguridad · DevSecOps Angular' }],
      ['meta', { property: 'og:description', content: 'Pipeline CI/CD DevSecOps explicado paso a paso' }]
    ],

    themeConfig: {
      siteTitle: 'CI · Seguridad',
      logo: { src: '/logo.svg', width: 24, height: 24 },

      nav: [
        { text: 'Inicio', link: '/' },
        { text: 'Empezar', link: '/00-introduccion' },
        { text: 'Flujo completo', link: '/07-flujo-completo' },
        { text: 'Glosario', link: '/08-glosario' }
      ],

      sidebar: [
        {
          text: 'Empezar',
          collapsed: false,
          items: [
            { text: '00 · Introducción', link: '/00-introduccion' },
            { text: '01 · Estructura de archivos', link: '/01-estructura-archivos' }
          ]
        },
        {
          text: 'El workflow',
          collapsed: false,
          items: [
            { text: '02 · Anatomía del workflow', link: '/02-anatomia-workflow' },
            { text: '03 · Jobs detallados', link: '/03-jobs-detallados' }
          ]
        },
        {
          text: 'Seguridad · DevSecOps',
          collapsed: false,
          items: [
            { text: '04 · CodeQL · SAST', link: '/04-codeql-sast' },
            { text: '05 · Dependabot · SCA', link: '/05-dependabot-sca' },
            { text: '06 · Conceptos DevSecOps', link: '/06-conceptos-devsecops' }
          ]
        },
        {
          text: 'Referencia',
          collapsed: false,
          items: [
            { text: '07 · Flujo completo', link: '/07-flujo-completo' },
            { text: '08 · Glosario', link: '/08-glosario' }
          ]
        }
      ],

      outline: { level: [2, 3], label: 'En esta página' },
      docFooter: { prev: '⟵ Anterior', next: 'Siguiente ⟶' },
      darkModeSwitchLabel: 'Apariencia',
      lightModeSwitchTitle: 'Cambiar a modo claro',
      darkModeSwitchTitle: 'Cambiar a modo oscuro',
      sidebarMenuLabel: 'Menú',
      returnToTopLabel: 'Volver arriba',
      langMenuLabel: 'Idioma',

      search: {
        provider: 'local',
        options: {
          translations: {
            button: { buttonText: 'Buscar', buttonAriaLabel: 'Buscar' },
            modal: {
              displayDetails: 'Mostrar detalles',
              resetButtonTitle: 'Limpiar',
              backButtonTitle: 'Cerrar',
              noResultsText: 'Sin resultados para',
              footer: {
                selectText: 'seleccionar',
                navigateText: 'navegar',
                closeText: 'cerrar'
              }
            }
          }
        }
      },

      footer: {
        message: 'Curso Desarrollo Seguro Avanzado · Kibernum IT Academy · Banmédica',
        copyright: 'Documentación pedagógica · 2026'
      },

      socialLinks: [
        { icon: 'github', link: 'https://github.com' }
      ]
    },

    markdown: {
      lineNumbers: true,
      theme: {
        light: 'github-light',
        dark: 'tokyo-night'
      }
    },

    mermaid: {
      theme: 'dark',
      themeVariables: {
        primaryColor: '#7aa2f7',
        primaryTextColor: '#c0caf5',
        primaryBorderColor: '#bb9af7',
        lineColor: '#7dcfff',
        secondaryColor: '#bb9af7',
        tertiaryColor: '#292e42',
        background: '#1a1b26',
        mainBkg: '#292e42',
        secondBkg: '#1f2335',
        tertiaryBkg: '#16161e',
        nodeBorder: '#7aa2f7',
        clusterBkg: '#1f2335',
        clusterBorder: '#3b4261',
        edgeLabelBackground: '#1a1b26',
        titleColor: '#c0caf5',
        fontFamily: 'ui-monospace, "JetBrains Mono", Menlo, monospace'
      }
    },

    mermaidPlugin: {
      class: 'mermaid tokyo-night-diagram'
    }
  })
)
