export interface HomeCopy {
  eyebrow: string
  titleA: string
  titleB: string
  lead: string
  ctaPrimary: string
  ctaSecondary: string
  meta: string
  diagram: { clients: string[]; providers: string[]; caption: string }
  stats: { value: string; label: string }[]
  problem: {
    kicker: string
    title: string
    lead: string
    items: { title: string; body: string }[]
    conclusion: string
  }
  features: {
    kicker: string
    title: string
    lead: string
    items: { icon: string; title: string; body: string }[]
  }
  gallery: {
    kicker: string
    title: string
    lead: string
    note: string
    tabs: string[]
    captions: string[]
  }
  console: {
    kicker: string
    title: string
    lead: string
    note: string
    tabs: string[]
    captions: string[]
  }
  pipeline: {
    kicker: string
    title: string
    lead: string
    steps: { title: string; body: string }[]
    note: string
  }
  routing: {
    kicker: string
    title: string
    lead: string
    strategiesTitle: string
    statesTitle: string
    states: { name: string; body: string }[]
    link: string
  }
  operate: {
    kicker: string
    title: string
    lead: string
    points: { title: string; body: string }[]
    link: string
  }
  compare: {
    kicker: string
    title: string
    lead: string
    hermes: string
    typical: string
    rows: { label: string; hermes: string; typical: string }[]
    footnote: string
  }
  migrate: {
    kicker: string
    title: string
    lead: string
    cards: { title: string; body: string; link: string }[]
  }
  quickstart: {
    kicker: string
    title: string
    lead: string
    steps: { title: string; body: string }[]
    note: string
    link: string
  }
  final: { title: string; lead: string; primary: string; secondary: string }
}
