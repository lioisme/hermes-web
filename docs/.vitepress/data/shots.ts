export interface Shot {
  src: string
  width: number
  height: number
  label: string
  dark?: string
}

export const PUBLIC_SHOTS: Shot[] = [
  { src: '/shots/landing.png', width: 1440, height: 1000, label: '/', dark: '/shots/landing-dark.png' },
  { src: '/shots/models.png', width: 1440, height: 1000, label: '/models', dark: '/shots/models-dark.png' },
  { src: '/shots/rankings.png', width: 1440, height: 1000, label: '/rankings', dark: '/shots/rankings-dark.png' },
  { src: '/shots/ecosystem.png', width: 1440, height: 1000, label: '/ecosystem', dark: '/shots/ecosystem-dark.png' },
]

export const ADMIN_SHOTS: Shot[] = [
  { src: '/shots/admin-usage.png', dark: '/shots/admin-usage-dark.png', width: 1600, height: 1000, label: '/usage' },
  { src: '/shots/admin-billing.png', dark: '/shots/admin-billing-dark.png', width: 1600, height: 1000, label: '/billing' },
  { src: '/shots/admin-global-usage.png', dark: '/shots/admin-global-usage-dark.png', width: 1600, height: 1000, label: '/console/usage' },
  { src: '/shots/admin-models.png', dark: '/shots/admin-models-dark.png', width: 1600, height: 1000, label: '/console/models' },
  { src: '/shots/admin-drivers.png', dark: '/shots/admin-drivers-dark.png', width: 1600, height: 1000, label: '/console/providers/new' },
]
