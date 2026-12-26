import { NodeTypes, parse, type TemplateChildNode } from '@vue/compiler-dom'
import { mount } from '@vue/test-utils'
import { h } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import NumberInput from '@/components/app/NumberInput.vue'
import PasswordInput from '@/components/app/PasswordInput.vue'
import SearchInput from '@/components/app/SearchInput.vue'
import SecretTextarea from '@/components/app/SecretTextarea.vue'
import { Command, CommandInput } from '@/components/ui/command'
import { Input } from '@/components/ui/input'
import { InputGroupInput, InputGroupTextarea } from '@/components/ui/input-group'
import { InputOTP } from '@/components/ui/input-otp'
import { Textarea } from '@/components/ui/textarea'

// 按字段而非整页放行：注册页邀请码、管理端代设密码、上游账号和短信不是本站认证。
const authFields = {
  'pages/LoginPage.vue': ['login-username:username', 'login-password:current-password', 'login-otp-email:email', 'login-otp-code:one-time-code'],
  'pages/RegisterPage.vue': ['reg-code:one-time-code', 'reg-username:username', 'reg-email:email', 'reg-password:new-password', 'reg-confirm:new-password'],
  'pages/ForgotPasswordPage.vue': ['forgot-identifier:username', 'forgot-code:one-time-code', 'forgot-password:new-password', 'forgot-confirm:new-password'],
  'pages/VerifyEmailPage.vue': ['verify-identifier:username', 'verify-code:one-time-code'],
  'pages/RewardsPortalPage.vue': ['reauthPassword:current-password'],
  'components/oauth/OAuthIdentitiesCard.vue': ['oauth-link-pw:current-password'],
  'components/account/ProfileEditHost.vue': [
    'set-username:username', 'set-username-pw:current-password', 'set-email:email', 'set-email-pw:current-password',
    'set-email-code:one-time-code', 'set-pw-old:current-password', 'set-pw-new:new-password', 'set-pw-confirm:new-password',
  ],
}

it('全站仅白名单字段启用认证填充，非认证表单显式关闭，原生输入不绕过基础件', () => {
  const files = import.meta.glob<string>(['../**/*.vue', '!**/__tests__/**'], { eager: true, query: '?raw', import: 'default' })
  const found: Record<string, string[]> = {}
  let forms = 0
  function visit(file: string, children: TemplateChildNode[]) {
    for (const node of children) {
      if (node.type !== NodeTypes.ELEMENT) continue
      const at = `${file}:${node.loc.start.line}`
      const attrs: Record<string, string | undefined> = {}
      for (const prop of node.props) {
        if (prop.type === NodeTypes.ATTRIBUTE) attrs[prop.name] = prop.value?.content
        else if (prop.name === 'model') attrs.model = prop.exp?.loc.source
        else if (prop.name === 'bind' && ['autofill', 'autocomplete'].includes(prop.arg?.loc.source ?? ''))
          expect(file, at).toBe('components/app/PasswordInput.vue')
      }
      if (node.tag === 'form') {
        forms++
        if (!node.loc.source.includes('autofill="auth"')) expect(attrs.autocomplete, at).toBe('off')
        else expect(attrs.autocomplete, at).not.toBe('off')
      }
      if (node.tag === 'input' || node.tag === 'textarea') {
        const name = node.tag === 'input' ? 'Input' : 'Textarea'
        expect(file, at).toBe(`components/ui/${node.tag}/${name}.vue`)
      }
      if (attrs.autofill === 'auth') {
        const token = node.tag === 'InputOTP' ? 'one-time-code' : attrs.autocomplete
        ;(found[file] ??= []).push(`${attrs.id ?? attrs.model}:${token}`)
      }
      else if ('autocomplete' in attrs) expect(attrs.autocomplete, at).toBe('off')
      visit(file, node.children)
    }
  }
  for (const [path, source] of Object.entries(files)) {
    visit(path.slice(3), parse(source, { parseMode: 'sfc' }).children)
  }
  expect(forms).toBeGreaterThan(0)
  expect(found).toEqual(authFields)
})

function expectOff(el: Element) {
  expect(el.getAttribute('autocomplete')).toBe('off')
  expect(el.getAttribute('autocapitalize')).toBe('off')
  expect(el.getAttribute('autocorrect')).toBe('off')
  expect(el.getAttribute('spellcheck')).toBe('false')
  for (const name of ['data-1p-ignore', 'data-lpignore', 'data-bwignore']) expect(el.getAttribute(name)).toBe('true')
  expect(el.getAttribute('data-form-type')).toBe('other')
}

describe('自动填充策略落到真实输入元素', () => {
  it('普通、文件、搜索、组合、命令、数字和 OTP 输入都不能靠 autocomplete 越权', () => {
    const attrs = { autocomplete: 'username', 'aria-label': 'field', 'data-1p-ignore': 'false' }
    const w = mount({ render: () => h('div', [
      h(Input, attrs), h(Input, { ...attrs, type: 'file' }), h(Textarea, attrs),
      h(InputGroupInput, attrs), h(InputGroupTextarea, attrs),
      h(SearchInput, { ...attrs, modelValue: '', placeholder: 'Search' }),
      h(Command, {}, { default: () => h(CommandInput, attrs) }),
      h(NumberInput, attrs), h(InputOTP, { ...attrs, maxlength: 6 }),
    ]) })
    const fields = w.findAll('input:not([type=hidden]), textarea')
    expect(fields).toHaveLength(9)
    for (const field of fields) {
      expect(field.attributes('aria-label')).toBe('field')
      expectOff(field.element)
    }
    w.unmount()
  })

  it('仅显式 auth + 合法 token 放行；验证码保留 one-time-code，标记不泄漏到 DOM', async () => {
    const input = mount(Input, { props: { autofill: 'auth', autocomplete: 'email' } })
    const otp = mount(InputOTP, { props: { autofill: 'auth', maxlength: 6 }, attrs: { id: 'code' } })
    const pw = mount(PasswordInput, { props: { autofill: 'auth', autocomplete: 'current-password' } })
    expect(input.get('input').attributes('autocomplete')).toBe('email')
    expect(otp.get('input#code').attributes('autocomplete')).toBe('one-time-code')
    expect(pw.get('input').attributes('autocomplete')).toBe('current-password')
    for (const w of [input, otp, pw]) {
      expect(w.find('[autofill], [data-1p-ignore], [data-lpignore], [data-bwignore], [data-form-type]').exists()).toBe(false)
    }
    await input.setProps({ autocomplete: 'tel' })
    expectOff(input.get('input').element)
    await otp.setProps({ autofill: undefined })
    expectOff(otp.get('input').element)
    input.unmount()
    otp.unmount()
    pw.unmount()
  })

  it.each([PasswordInput, SecretTextarea])('密钥显隐两态保留原生属性、失焦事件和禁用态', async (component) => {
    const blur = vi.fn()
    const w = mount(component, {
      attrs: { id: 'secret', name: 'secret', required: true, 'aria-label': 'Secret', onBlur: blur, autocomplete: 'new-password' },
    })
    for (const visible of [false, true]) {
      const field = w.get('input, textarea')
      expectOff(field.element)
      expect(field.attributes()).toMatchObject({ id: 'secret', name: 'secret', required: '', 'aria-label': 'Secret' })
      expect(field.attributes('type') === 'password').toBe(!visible)
      await field.trigger('blur')
      await w.get('button').trigger('click')
    }
    expect(blur).toHaveBeenCalledTimes(2)
    await w.setProps({ disabled: true })
    expect(w.get('input').attributes('disabled')).toBeDefined()
    expect(w.get('button').attributes('disabled')).toBeDefined()
    w.unmount()
  })
})
