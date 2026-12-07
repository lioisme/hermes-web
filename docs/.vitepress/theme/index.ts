import DefaultTheme from 'vitepress/theme'
import type { Theme } from 'vitepress'
import HomePage from './components/HomePage.vue'
import DriverTable from './components/DriverTable.vue'
import SkillPrompt from './components/SkillPrompt.vue'
import './styles/tokens.css'
import './styles/base.css'
import './styles/home.css'

export default {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    app.component('HomePage', HomePage)
    app.component('DriverTable', DriverTable)
    app.component('SkillPrompt', SkillPrompt)
  },
} satisfies Theme
