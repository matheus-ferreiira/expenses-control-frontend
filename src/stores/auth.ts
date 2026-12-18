import { ref, computed } from 'vue'
import { defineStore } from 'pinia'
import { authApi } from '@/services/api/auth'
import type { User, LoginCredentials, RegisterPayload } from '@/types/auth'
import { useFinanceStore } from '@/stores/finance'
import { isModuleEnabled, type ModuleKey } from '@/constants/modules'
import { forgetThisDevice } from '@/features/notifications/utils/pushDevice'

const TOKEN_KEY = 'auth_token'

export const useAuthStore = defineStore('auth', () => {
  const user = ref<User | null>(null)
  const token = ref<string | null>(localStorage.getItem(TOKEN_KEY))
  const loading = ref(false)
  const error = ref<string | null>(null)

  const isAuthenticated = computed(() => !!token.value)

  function setToken(value: string) {
    token.value = value
    localStorage.setItem(TOKEN_KEY, value)
  }

  function clearAuth() {
    token.value = null
    user.value = null
    localStorage.removeItem(TOKEN_KEY)
  }

  async function login(credentials: LoginCredentials) {
    loading.value = true
    error.value = null
    try {
      const data = await authApi.login(credentials)
      setToken(data.token)
      user.value = data.user
    } catch (e: unknown) {
      error.value = extractError(e)
      throw e
    } finally {
      loading.value = false
    }
  }

  async function register(payload: RegisterPayload) {
    loading.value = true
    error.value = null
    try {
      const data = await authApi.register(payload)
      setToken(data.token)
      user.value = data.user
    } catch (e: unknown) {
      error.value = extractError(e)
      throw e
    } finally {
      loading.value = false
    }
  }

  async function logout() {
    try {
      // Antes do logout: o pedido ao servidor ainda precisa do token
      if (token.value) await forgetThisDevice().catch(() => {})
      if (token.value) await authApi.logout()
    } finally {
      clearAuth()
      useFinanceStore().resetState()
    }
  }

  // A guarda de rotas e o App.vue podem pedir o usuário ao mesmo tempo: uma requisição só
  let mePromise: Promise<void> | null = null

  function fetchMe(): Promise<void> {
    if (!token.value) return Promise.resolve()
    if (mePromise) return mePromise
    mePromise = authApi
      .me()
      .then((me) => {
        user.value = me
      })
      .catch(() => {
        clearAuth()
      })
      .finally(() => {
        mePromise = null
      })
    return mePromise
  }

  async function loginWithToken(tokenValue: string) {
    setToken(tokenValue)
    loading.value = true
    try {
      user.value = await authApi.me()
    } catch {
      clearAuth()
      throw new Error('Failed to fetch user')
    } finally {
      loading.value = false
    }
  }

  async function updateSettings(settings: Record<string, unknown>) {
    const updated = await authApi.updateSettings(settings)
    user.value = updated
    return updated
  }

  /** Escolha gravada em settings.modules vence; sem escolha, vale o padrão de constants/modules.ts */
  function moduleEnabled(moduleKey: string): boolean {
    return isModuleEnabled(user.value?.settings, moduleKey)
  }

  /** Grava só a escolha explícita do usuário; o backend mescla settings no 1º nível */
  async function setModuleEnabled(moduleKey: ModuleKey, enabled: boolean) {
    const current =
      (user.value?.settings as { modules?: Record<string, boolean> } | undefined)?.modules ?? {}
    return updateSettings({ modules: { ...current, [moduleKey]: enabled } })
  }

  return {
    user,
    token,
    loading,
    error,
    isAuthenticated,
    login,
    register,
    logout,
    fetchMe,
    clearAuth,
    loginWithToken,
    updateSettings,
    moduleEnabled,
    setModuleEnabled,
  }
})

function extractError(e: unknown): string {
  if (e && typeof e === 'object' && 'response' in e) {
    const res = (e as { response?: { data?: { message?: string } } }).response
    return res?.data?.message ?? 'Erro inesperado'
  }
  return 'Erro inesperado'
}
