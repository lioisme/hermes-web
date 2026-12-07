export type Lang = 'en' | 'zh-CN' | 'ja' | 'ko' | 'pt-PT'

export const PAGES = {
  home: '/',
  what: '/guide/what-is-hermes-router',
  quick: '/guide/quickstart',
  install: '/guide/install',
  configure: '/guide/configure',
  clients: '/guide/clients',
  operate: '/guide/operate',
  architecture: '/concepts/architecture',
  routing: '/concepts/routing',
  billing: '/concepts/billing',
  security: '/concepts/security',
  newapi: '/migrate/newapi',
  sub2api: '/migrate/sub2api',
  oneapi: '/migrate/one-api',
  api: '/reference/api',
  drivers: '/reference/drivers',
  faq: '/reference/faq',
  legal: '/legal',
} as const

const PREFIX: Record<Lang, string> = {
  en: '',
  'zh-CN': '/zh',
  ja: '/ja',
  ko: '/ko',
  'pt-PT': '/pt',
}

export function pagePath(lang: Lang, path: string): string {
  const prefix = PREFIX[lang] || ''
  if (!prefix) return path
  return path === '/' ? `${prefix}/` : `${prefix}${path}`
}

export function pageKey(lang: Lang, key: keyof typeof PAGES): string {
  return pagePath(lang, PAGES[key])
}
