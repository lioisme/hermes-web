import { defineConfig } from 'vitepress'
import { SITE } from './data/site'
import { themeConfig } from './i18n/locales'
import { transformHead } from './utils/seo'
import { asciiSlug } from './utils/slugify'

const commonTheme = {
  logo: { src: '/icon.svg', width: 24, height: 24, alt: 'Hermes Router' },
  siteTitle: SITE.name,
  socialLinks: [{ icon: 'github' as const, link: SITE.repo }],
  search: { provider: 'local' as const },
  editLink: undefined,
  lastUpdated: false,
}

export default defineConfig({
  lang: 'en',
  title: SITE.name,
  titleTemplate: ':title · Hermes Router',
  description: SITE.description,
  cleanUrls: false,
  srcExclude: ['public/**/*.md'],
  ignoreDeadLinks: [/^\/skills\//, /^\/tools\//],
  lastUpdated: false,
  appearance: true,
  sitemap: { hostname: SITE.url },
  head: [
    ['link', { rel: 'icon', href: '/favicon.ico', sizes: '32x32' }],
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/icon.svg' }],
    ['link', { rel: 'apple-touch-icon', href: '/icon-touch.png' }],
    ['link', { rel: 'manifest', href: '/site.webmanifest' }],
    ['meta', { name: 'theme-color', content: '#FAF9F6', media: '(prefers-color-scheme: light)' }],
    ['meta', { name: 'theme-color', content: '#0B0B0C', media: '(prefers-color-scheme: dark)' }],
    ['meta', { name: 'author', content: 'Hermes Router contributors' }],
  ],
  locales: {
    root: { label: 'English', lang: 'en', themeConfig: { ...commonTheme, ...themeConfig('en') } },
    zh: { label: '简体中文', lang: 'zh-CN', link: '/zh/', themeConfig: { ...commonTheme, ...themeConfig('zh-CN') } },
    ja: { label: '日本語', lang: 'ja', link: '/ja/', themeConfig: { ...commonTheme, ...themeConfig('ja') } },
    ko: { label: '한국어', lang: 'ko', link: '/ko/', themeConfig: { ...commonTheme, ...themeConfig('ko') } },
    pt: { label: 'Português', lang: 'pt-PT', link: '/pt/', themeConfig: { ...commonTheme, ...themeConfig('pt-PT') } },
  },
  themeConfig: {
    ...commonTheme,
    ...themeConfig('en'),
  },
  transformHead,
  markdown: {
    anchor: { slugify: asciiSlug },
    theme: { light: 'github-light', dark: 'github-dark' },
    lineNumbers: false,
  },
})
