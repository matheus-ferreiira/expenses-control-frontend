import type { Router } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useToast } from '@/composables/useToast'
import { ROUTES } from '@/constants/routes'
import type { ModuleKey } from '@/constants/modules'

declare module 'vue-router' {
  interface RouteMeta {
    requiresAuth?: boolean
    requiresGuest?: boolean
    /** Módulo que pode ser ocultado em Configurações: oculto → volta para Hoje */
    module?: ModuleKey
    /** A própria página usa a tecla N para criar; o "+" global não abre nela */
    handlesNewKey?: boolean
  }
}

export function registerGuards(router: Router) {
  router.beforeEach(async (to) => {
    const auth = useAuthStore()

    if (to.meta.requiresAuth && !auth.isAuthenticated) {
      return { name: ROUTES.LOGIN, query: { redirect: to.fullPath } }
    }

    if (to.meta.requiresGuest && auth.isAuthenticated) {
      return { name: ROUTES.DASHBOARD }
    }

    const moduleKey = to.meta.module
    if (moduleKey && auth.isAuthenticated) {
      // Ao abrir o app direto numa rota de módulo, a escolha do usuário ainda não chegou
      if (!auth.user) await auth.fetchMe()
      if (!auth.isAuthenticated) {
        return { name: ROUTES.LOGIN, query: { redirect: to.fullPath } }
      }
      if (!auth.moduleEnabled(moduleKey)) {
        useToast().info('Módulo oculto — ative em Configurações')
        return { name: ROUTES.DASHBOARD }
      }
    }
  })
}
