import type { HeadConfig, TransformContext } from 'vitepress'
import { LOCALE_PREFIX, OG_FILE, OG_LOCALE, SITE } from '../data/site'

const LANGS = ['en', 'zh-CN', 'ja', 'ko', 'pt-PT'] as const

function localePath(relativePath: string): string {
  if (!relativePath || relativePath === 'index.md') return '/'
  if (relativePath.endsWith('index.md')) return `/${relativePath.slice(0, -'index.md'.length)}`
  return `/${relativePath.replace(/\.md$/, '.html')}`
}

function stripLocale(path: string): string {
  return path.replace(/^\/(zh|ja|ko|pt)(?=\/|$)/, '') || '/'
}

function withLocale(base: string, prefix: string): string {
  if (!prefix) return base
  return base === '/' ? `${prefix}/` : `${prefix}${base}`
}

function absolute(path: string): string {
  return `${SITE.url}${path}`
}

function isHome(path: string): boolean {
  return /^\/(zh\/|ja\/|ko\/|pt\/)?$/.test(path)
}

export function transformHead({ pageData }: TransformContext): HeadConfig[] {
  const base = localePath(pageData.relativePath)
  const bare = stripLocale(base)
  const lang = pageData.lang || 'en'
  const canonical = absolute(base)
  const description =
    (pageData.frontmatter?.description as string | undefined) ||
    pageData.description ||
    SITE.description
  const title = pageData.title || SITE.name
  const ogImage = absolute(`/og/${OG_FILE[lang] || 'en'}.png`)

  const head: HeadConfig[] = [
    ['link', { rel: 'canonical', href: canonical }],
    ['meta', { property: 'og:site_name', content: SITE.name }],
    ['meta', { property: 'og:type', content: isHome(base) ? 'website' : 'article' }],
    ['meta', { property: 'og:title', content: title }],
    ['meta', { property: 'og:description', content: description }],
    ['meta', { property: 'og:url', content: canonical }],
    ['meta', { property: 'og:image', content: ogImage }],
    ['meta', { property: 'og:image:width', content: '1200' }],
    ['meta', { property: 'og:image:height', content: '630' }],
    ['meta', { property: 'og:image:alt', content: title }],
    ['meta', { property: 'og:locale', content: OG_LOCALE[lang] || 'en_US' }],
    ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
    ['meta', { name: 'twitter:title', content: title }],
    ['meta', { name: 'twitter:description', content: description }],
    ['meta', { name: 'twitter:image', content: ogImage }],
    ['meta', { name: 'description', content: description }],
  ]

  for (const alt of LANGS) {
    const href = absolute(withLocale(bare, LOCALE_PREFIX[alt]))
    head.push(['link', { rel: 'alternate', hreflang: alt, href }])
  }
  head.push(['link', { rel: 'alternate', hreflang: 'x-default', href: absolute(withLocale(bare, '')) }])

  if (isHome(base)) {
    head.push([
      'script',
      { type: 'application/ld+json' },
      JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'SoftwareApplication',
        name: SITE.name,
        description: SITE.description,
        url: SITE.url,
        codeRepository: SITE.repo,
        applicationCategory: 'DeveloperApplication',
        operatingSystem: 'Linux, macOS, Windows, Android',
        softwareVersion: SITE.version,
        license: 'https://www.gnu.org/licenses/agpl-3.0.html',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      }),
    ])
  } else if (!pageData.isNotFound) {
    head.push([
      'script',
      { type: 'application/ld+json' },
      JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: SITE.name, item: SITE.url },
          { '@type': 'ListItem', position: 2, name: title, item: canonical },
        ],
      }),
    ])
  }

  head.push(['link', { rel: 'alternate', type: 'text/plain', href: '/llms.txt', title: 'llms.txt' }])

  return head
}

export function cleanHead(head: HeadConfig[]): HeadConfig[] {
  return head.filter(([tag, attrs]) => {
    if (tag !== 'meta' && tag !== 'link') return true
    const a = attrs as Record<string, string>
    if (tag === 'meta' && (a.name === 'description' || a.name?.startsWith('twitter:'))) return false
    if (tag === 'meta' && a.property?.startsWith('og:')) return false
    if (tag === 'link' && (a.rel === 'canonical' || a.rel === 'alternate')) return false
    return true
  })
}
