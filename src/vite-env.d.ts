/// <reference types="vite/client" />

// OPAL_V1 D2(lucide 数据包无 types 字段/无 exports map,main 指向 CJS 而声明在
// dist/lucide.d.ts ⇒ TS 自动解析失败):显式 ambient 模块映射。
// 运行时由 Vite 按 module 字段(dist/esm/lucide.mjs)树摇加载,声明仅管类型。
declare module 'lucide' {
  export * from 'lucide/dist/lucide'
}

interface ImportMetaEnv {
  /** 网关 origin(OGANESSON_V1 T2.2):静态站独立托管本应用时在构建期注入;缺省 = 同源。
   *  合法性由 `vite.config.ts` 在构建期校验(规则 = `lib/domain/apiBase.ts`)。 */
  readonly VITE_API_BASE_URL?: string
  /** 站点挂载的子路径(GitHub Pages 项目站等);经 `import.meta.env.BASE_URL` 消费 */
  readonly VITE_BASE_PATH?: string
}

/**
 * NICKEL_V1 D6:项目版本(构建期注入;OGANESSON_V1 T2.1 分仓后来源 = 本仓 `package.json`
 * 的 `version`,与网关已发布版本锁步)。
 */
declare const __PROJECT_VERSION__: string
