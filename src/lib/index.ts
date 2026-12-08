import { isDemo, supabaseApi } from './supabase'
import { demoApi } from './demo'
import type { Api } from './api'
export const api: Api = isDemo ? demoApi() : supabaseApi()
export { isDemo }
