import tailwindcss from '@tailwindcss/vite'
import { defineNuxtConfig } from 'nuxt/config'

// Canonical public base URL. Override via NUXT_PUBLIC_BASE_URL for a custom domain.
const BASE_URL = process.env.NUXT_PUBLIC_BASE_URL || 'https://trading-bot-dxt.pages.dev'

export default defineNuxtConfig({
  future: {
    compatibilityVersion: 4,
  },

  app: {
    head: {
      // A document-level script, not a Nuxt plugin: a client plugin here registered correctly and never
      // executed. The beacon's absence is silent, so it goes where it cannot fail to load.
      script: [{ src: '/beacon.js', defer: true }],
    },
  },

  components: {
    dirs: [
      { path: '~/components/atoms', pathPrefix: false },
      { path: '~/components/molecules', pathPrefix: false },
      { path: '~/components/organisms', pathPrefix: false },
    ],
  },

  modules: [
    '@nuxtjs/i18n',
    '@vite-pwa/nuxt',
    '@nuxtjs/seo',
    'nuxt-security',
    '@pinia/nuxt',
  ],

  css: ['~/assets/css/main.css'],

  vite: {
    plugins: [tailwindcss()],
    optimizeDeps: {
      include: [
        '@vue/devtools-core',
        '@vue/devtools-kit',
      ]
    }
  },

  runtimeConfig: {
    public: {
      baseUrl: BASE_URL,
      // Supabase Auth — real auth replacing the old localStorage shim. Empty
      // until the owner creates a Supabase project; auth is disabled then.
      supabaseUrl: process.env.NUXT_PUBLIC_SUPABASE_URL || '',
      supabaseAnonKey: process.env.NUXT_PUBLIC_SUPABASE_ANON_KEY || '',
      // Comma-separated email allowlist for the /admin panel (which Supabase
      // users may access admin). UI-level gate; real enforcement is Supabase Auth.
      adminEmails: (process.env.NUXT_PUBLIC_ADMIN_EMAILS || '')
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean),
      // Affiliate / tracking URLs — empty by default, fall back to the
      // official non-tracking `url` in the resources store. Set these env
      // vars (and rebuild) to switch every outward link to the affiliate URL.
      affiliates: {
        scrambly: process.env.NUXT_PUBLIC_AFFILIATE_SCRAMBLY || '',
        webull: process.env.NUXT_PUBLIC_AFFILIATE_WEBULL || '',
        mercor: process.env.NUXT_PUBLIC_AFFILIATE_MERCOR || '',
        'upwork-fiverr': process.env.NUXT_PUBLIC_AFFILIATE_UPWORK_FIVERR || '',
        'amazon-associates': process.env.NUXT_PUBLIC_AFFILIATE_AMAZON_ASSOCIATES || '',
        depop: process.env.NUXT_PUBLIC_AFFILIATE_DEPOP || '',
      },
    },
  },

  i18n: {
    strategy: 'prefix_except_default',
    defaultLocale: 'en',
    // `language`, not `iso`: @nuxtjs/i18n v10 renamed the BCP-47 field, and `iso` is a deprecated alias.
    // The values are deliberately BARE codes. `useLocaleHead({ addSeoAttributes: true })` copies this
    // field into `<html lang>` and into every `hreflang` alternate, so `en-US` here produced
    // `lang="en-US"` and hreflang="en-US" while the locale keys — and every spec, link and sitemap entry
    // — are `en`/`es`/`am`. Two vocabularies for one concept is how the e2e suite ended up asserting a
    // contract nobody had agreed to. Decided 2026-12-12: the app emits the bare codes.
    locales: [
      {
        code: 'en',
        language: 'en',
        name: 'English',
        file: 'en.json',
      },
      {
        code: 'es',
        language: 'es',
        name: 'Español',
        file: 'es.json',
      },
      {
        code: 'am',
        language: 'am',
        name: 'አማርኛ',
        file: 'am.json',
      },
    ],
    lazy: true,
    baseUrl: BASE_URL,
    // Decision A (2026-12-12): the URL is the only source of truth for locale. The module's default is
    // browser-language detection with a cookie (`i18n_redirected`) and a redirect on `/`, which meant the
    // same page answered in a different language depending on the visitor's browser — and made "what does
    // `/` render" untestable without first seeding a cookie. The portfolio's AGENTS.md already requires
    // `false`; this brings TradingBot onto the same rule.
    detectBrowserLanguage: false,
  },

  pwa: {
    registerType: 'autoUpdate',
    manifest: {
      name: 'Money Conversion SPA',
      short_name: 'MoneySPA',
      start_url: '/',
      id: '/',
      scope: '/',
      display: 'standalone',
      theme_color: '#6750A4',
      background_color: '#FFFBFE',
      icons: [
        {
          src: '/icons/icon-192x192.png',
          sizes: '192x192',
          type: 'image/png',
          purpose: 'any',
        },
        {
          src: '/icons/icon-512x512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'any',
        },
        {
          src: '/icons/icon-maskable-512x512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'maskable',
        },
      ],
    },
    workbox: {
      skipWaiting: true,
      clientsClaim: true,
      navigateFallback: '/offline.html',
      runtimeCaching: [
        {
          urlPattern: /\/(?:[^.]+(?:\?.*)?)?$/,
          handler: 'NetworkFirst',
          options: {
            cacheName: 'pages-cache',
            networkTimeoutSeconds: 3,
            expiration: {
              maxEntries: 50,
            },
          },
        },
        {
          urlPattern: /\/_nuxt\/.*\.[a-f0-9]+\.\w+$/,
          handler: 'CacheFirst',
          options: {
            cacheName: 'hashed-bundles-cache',
            expiration: {
              maxAgeSeconds: 60 * 60 * 24 * 365,
              maxEntries: 200,
            },
          },
        },
        {
          urlPattern: /\.(?:png|jpg|jpeg|svg|gif|webp|ico)$/,
          handler: 'CacheFirst',
          options: {
            cacheName: 'images-cache',
            expiration: {
              maxAgeSeconds: 60 * 60 * 24 * 30,
              maxEntries: 60,
            },
          },
        },
        {
          urlPattern: /\/i18n\/locales\/.*\.json$/,
          handler: 'StaleWhileRevalidate',
          options: {
            cacheName: 'translations-cache',
            expiration: {
              maxEntries: 10,
            },
          },
        },
      ],
    },
  },

  site: {
    url: BASE_URL,
    name: 'Money Conversion SPA',
    description: 'Discover curated, vetted money-making resources and tools. Free calculators, checklists, and expert-selected opportunities.',
    defaultLocale: 'en',
  },

  sitemap: {
    urls: [
      { loc: '/', changefreq: 'weekly', priority: 1.0 },
      { loc: '/resources', changefreq: 'daily', priority: 0.9 },
    ],
  },

  robots: {
    allow: ['*'],
  },

  ogImage: {
    enabled: true,
  },

  security: {
    // `rateLimiter: false`, NOT `{ enabled: false }`. This build registers the limiter middleware
    // unconditionally and gates it per request on `rules.enabled && rules.rateLimiter`; `{ enabled: false }`
    // is a truthy object, so the limiter kept running and never read the inner flag. Measured after the first
    // attempt: 151 requests answered 200 and the next 49 answered 429 — exactly its default
    // `tokensPerInterval: 150` — which is what made three i18n tests fail with `language-switcher` missing
    // from the DOM: the page was nuxt-security's 429, not the app. `false` makes that gate falsy.
    // Playwright's webServer sets E2E_NO_RATE_LIMIT=1 for the test build; production keeps the limiter.
    rateLimiter: process.env.E2E_NO_RATE_LIMIT ? (false as never) : {},
    ssg: {
      hashScripts: false,
    },
    headers: {
      contentSecurityPolicy: {
        'default-src': ["'self'"],
        'script-src': ["'self'", "'unsafe-inline'"],
        'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        'font-src': ["'self'", 'https://fonts.gstatic.com'],
        'img-src': ["'self'", 'data:', 'https:'],
        'connect-src': ["'self'", 'https://shiro-portfolio.rasisg.workers.dev'],
        'report-uri': ['/api/csp-report'],
      },
      xContentTypeOptions: 'nosniff',
      xFrameOptions: 'DENY',
      referrerPolicy: 'strict-origin-when-cross-origin',
    },
  },

  $development: {
    ogImage: {
      enabled: false,
    },
  },

  compatibilityDate: '2025-01-01',
  nitro: { prerender: { failOnError: false } },
})
