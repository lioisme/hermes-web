import { SITE } from '../data/site'
import { pagePath, PAGES, type Lang } from '../utils/paths'

export type { Lang }

const pages = PAGES
const prefix = (lang: Lang, path: string) => pagePath(lang, path)

interface Copy {
  nav: { product: string; guide: string; migrate: string; reference: string; demo: string; overview: string; architecture: string; routing: string; billing: string; security: string; quickstart: string; install: string; configure: string; clients: string; operate: string; newapi: string; sub2api: string; oneapi: string; api: string; drivers: string; faq: string }
  sidebar: { start: string; concepts: string; operate: string; migrate: string; reference: string }
  doc: { onThisPage: string; prev: string; next: string }
  footer: { message: string; copyright: string }
}

const EN: Copy = {
  nav: {
    product: 'Product', guide: 'Guide', migrate: 'Migrate', reference: 'Reference', demo: 'Live demo',
    overview: 'Overview', architecture: 'Architecture', routing: 'Routing', billing: 'Billing', security: 'Security',
    quickstart: 'Quickstart', install: 'Installation', configure: 'Configuration', clients: 'Connect a client', operate: 'Operate & monitor',
    newapi: 'From NewAPI', sub2api: 'From Sub2API', oneapi: 'From one-api',
    api: 'API surface', drivers: 'Built-in drivers', faq: 'FAQ',
  },
  sidebar: { start: 'Getting started', concepts: 'Core concepts', operate: 'Operations', migrate: 'Migrate', reference: 'Reference' },
  doc: { onThisPage: 'On this page', prev: 'Previous', next: 'Next' },
  footer: { message: 'Independent self-hosted project. Not affiliated with Hermes Agent.', copyright: `© 2026 lioisme · ${SITE.license}` },
}

const ZH: Copy = {
  nav: {
    product: '产品', guide: '指南', migrate: '迁移', reference: '参考', demo: '在线演示',
    overview: '产品概览', architecture: '架构', routing: '分流规则', billing: '计费', security: '安全',
    quickstart: '快速开始', install: '安装', configure: '配置', clients: '接入客户端', operate: '运维与监控',
    newapi: '从 NewAPI 迁移', sub2api: '从 Sub2API 迁移', oneapi: '从 one-api 迁移',
    api: 'API 面', drivers: '内置驱动', faq: '常见问题',
  },
  sidebar: { start: '开始使用', concepts: '核心概念', operate: '运维', migrate: '迁移', reference: '参考' },
  doc: { onThisPage: '本页目录', prev: '上一篇', next: '下一篇' },
  footer: { message: '独立的自托管项目，与 Hermes Agent 无隶属关系。', copyright: `© 2026 lioisme · ${SITE.license}` },
}

const JA: Copy = {
  nav: {
    product: '製品', guide: 'ガイド', migrate: '移行', reference: 'リファレンス', demo: 'ライブデモ',
    overview: '概要', architecture: 'アーキテクチャ', routing: 'ルーティング', billing: '課金', security: 'セキュリティ',
    quickstart: 'クイックスタート', install: 'インストール', configure: '設定', clients: 'クライアント接続', operate: '運用と監視',
    newapi: 'NewAPI から', sub2api: 'Sub2API から', oneapi: 'one-api から',
    api: 'API サーフェス', drivers: '内蔵ドライバー', faq: 'FAQ',
  },
  sidebar: { start: 'はじめに', concepts: 'コアコンセプト', operate: '運用', migrate: '移行', reference: 'リファレンス' },
  doc: { onThisPage: 'このページ', prev: '前へ', next: '次へ' },
  footer: { message: '独立したセルフホスト型プロジェクトです。Hermes Agent とは関係ありません。', copyright: `© 2026 lioisme · ${SITE.license}` },
}

const KO: Copy = {
  nav: {
    product: '제품', guide: '가이드', migrate: '마이그레이션', reference: '레퍼런스', demo: '라이브 데모',
    overview: '개요', architecture: '아키텍처', routing: '라우팅', billing: '청구', security: '보안',
    quickstart: '빠른 시작', install: '설치', configure: '구성', clients: '클라이언트 연결', operate: '운영 및 모니터링',
    newapi: 'NewAPI에서', sub2api: 'Sub2API에서', oneapi: 'one-api에서',
    api: 'API 표면', drivers: '내장 드라이버', faq: 'FAQ',
  },
  sidebar: { start: '시작하기', concepts: '핵심 개념', operate: '운영', migrate: '마이그레이션', reference: '레퍼런스' },
  doc: { onThisPage: '이 페이지', prev: '이전', next: '다음' },
  footer: { message: '독립적인 셀프 호스팅 프로젝트입니다. Hermes Agent와 무관합니다.', copyright: `© 2026 lioisme · ${SITE.license}` },
}

const PT: Copy = {
  nav: {
    product: 'Produto', guide: 'Guia', migrate: 'Migrar', reference: 'Referência', demo: 'Demo ao vivo',
    overview: 'Visão geral', architecture: 'Arquitetura', routing: 'Encaminhamento', billing: 'Faturação', security: 'Segurança',
    quickstart: 'Início rápido', install: 'Instalação', configure: 'Configuração', clients: 'Ligar um cliente', operate: 'Operação e monitorização',
    newapi: 'A partir do NewAPI', sub2api: 'A partir do Sub2API', oneapi: 'A partir do one-api',
    api: 'Superfície da API', drivers: 'Drivers integrados', faq: 'FAQ',
  },
  sidebar: { start: 'Começar', concepts: 'Conceitos essenciais', operate: 'Operação', migrate: 'Migrar', reference: 'Referência' },
  doc: { onThisPage: 'Nesta página', prev: 'Anterior', next: 'Seguinte' },
  footer: { message: 'Projeto independente e auto-alojado. Sem afiliação com o Hermes Agent.', copyright: `© 2026 lioisme · ${SITE.license}` },
}


const SEARCH: Record<Lang, unknown> = {
  en: { provider: 'local' },
  'zh-CN': {
    provider: 'local',
    options: {
      translations: {
        button: { buttonText: '搜索', buttonAriaLabel: '搜索文档' },
        modal: {
          noResultsText: '没有找到结果',
          resetButtonTitle: '清除查询',
          footer: { selectText: '选择', navigateText: '切换', closeText: '关闭' },
        },
      },
    },
  },
  ja: {
    provider: 'local',
    options: {
      translations: {
        button: { buttonText: '検索', buttonAriaLabel: 'ドキュメントを検索' },
        modal: {
          noResultsText: '結果が見つかりません',
          resetButtonTitle: '検索をクリア',
          footer: { selectText: '選択', navigateText: '移動', closeText: '閉じる' },
        },
      },
    },
  },
  ko: {
    provider: 'local',
    options: {
      translations: {
        button: { buttonText: '검색', buttonAriaLabel: '문서 검색' },
        modal: {
          noResultsText: '결과를 찾을 수 없습니다',
          resetButtonTitle: '검색어 지우기',
          footer: { selectText: '선택', navigateText: '이동', closeText: '닫기' },
        },
      },
    },
  },
  'pt-PT': {
    provider: 'local',
    options: {
      translations: {
        button: { buttonText: 'Pesquisar', buttonAriaLabel: 'Pesquisar documentação' },
        modal: {
          noResultsText: 'Sem resultados',
          resetButtonTitle: 'Limpar pesquisa',
          footer: { selectText: 'selecionar', navigateText: 'navegar', closeText: 'fechar' },
        },
      },
    },
  },
}

export const COPY: Record<Lang, Copy> = { en: EN, 'zh-CN': ZH, ja: JA, ko: KO, 'pt-PT': PT }

export function themeConfig(lang: Lang) {
  const c = COPY[lang]
  const p = (path: string) => prefix(lang, path)
  return {
    nav: [
      {
        text: c.nav.product,
        items: [
          { text: c.nav.overview, link: p(pages.what) },
          { text: c.nav.architecture, link: p(pages.architecture) },
          { text: c.nav.routing, link: p(pages.routing) },
          { text: c.nav.billing, link: p(pages.billing) },
          { text: c.nav.security, link: p(pages.security) },
          { text: c.nav.demo, link: SITE.demo, target: '_blank', rel: 'noopener noreferrer' },
        ],
      },
      {
        text: c.nav.guide,
        items: [
          { text: c.nav.quickstart, link: p(pages.quick) },
          { text: c.nav.install, link: p(pages.install) },
          { text: c.nav.configure, link: p(pages.configure) },
          { text: c.nav.clients, link: p(pages.clients) },
          { text: c.nav.operate, link: p(pages.operate) },
        ],
      },
      {
        text: c.nav.migrate,
        items: [
          { text: c.nav.newapi, link: p(pages.newapi) },
          { text: c.nav.sub2api, link: p(pages.sub2api) },
          { text: c.nav.oneapi, link: p(pages.oneapi) },
        ],
      },
      {
        text: c.nav.reference,
        items: [
          { text: c.nav.api, link: p(pages.api) },
          { text: c.nav.drivers, link: p(pages.drivers) },
          { text: c.nav.faq, link: p(pages.faq) },
        ],
      },
    ],
    sidebar: [
      {
        text: c.sidebar.start,
        items: [
          { text: c.nav.overview, link: p(pages.what) },
          { text: c.nav.quickstart, link: p(pages.quick) },
          { text: c.nav.install, link: p(pages.install) },
          { text: c.nav.configure, link: p(pages.configure) },
        ],
      },
      {
        text: c.sidebar.concepts,
        items: [
          { text: c.nav.architecture, link: p(pages.architecture) },
          { text: c.nav.routing, link: p(pages.routing) },
          { text: c.nav.billing, link: p(pages.billing) },
          { text: c.nav.security, link: p(pages.security) },
        ],
      },
      {
        text: c.sidebar.migrate,
        items: [
          { text: c.nav.newapi, link: p(pages.newapi) },
          { text: c.nav.sub2api, link: p(pages.sub2api) },
          { text: c.nav.oneapi, link: p(pages.oneapi) },
        ],
      },
      {
        text: c.sidebar.operate,
        items: [{ text: c.nav.operate, link: p(pages.operate) }],
      },
      {
        text: c.sidebar.reference,
        items: [
          { text: c.nav.api, link: p(pages.api) },
          { text: c.nav.drivers, link: p(pages.drivers) },
          { text: c.nav.faq, link: p(pages.faq) },
          { text: 'License', link: p(pages.legal) },
        ],
      },
    ],
    outline: { level: [2, 3] as [number, number], label: c.doc.onThisPage },
    docFooter: { prev: c.doc.prev, next: c.doc.next },
    footer: { message: c.footer.message, copyright: c.footer.copyright },
    search: SEARCH[lang],
  }
}
