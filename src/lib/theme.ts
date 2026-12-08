export type Theme = 'light' | 'dark' | 'auto'
const mq = () => window.matchMedia('(prefers-color-scheme: dark)')
export const getTheme = (): Theme => (localStorage.getItem('theme') as Theme) || 'light'
export function applyTheme(t: Theme = getTheme()) {
  const dark = t === 'dark' || (t === 'auto' && mq().matches)
  document.documentElement.classList.toggle('dark', dark)
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#121619' : '#4f7d8c')
}
export function setTheme(t: Theme) { localStorage.setItem('theme', t); applyTheme(t) }
if (typeof window !== 'undefined') mq().addEventListener?.('change', () => applyTheme())
