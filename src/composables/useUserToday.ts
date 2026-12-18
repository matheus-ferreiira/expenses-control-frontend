import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useAuthStore } from '@/stores/auth'
import { today as deviceToday } from '@/utils/date'

/** Hoje (YYYY-MM-DD) no fuso do perfil: é o "hoje" que o backend usa. */
export function userToday(): string {
  const timeZone = useAuthStore().user?.timezone
  if (!timeZone) return deviceToday()
  try {
    return new Date().toLocaleDateString('en-CA', { timeZone })
  } catch {
    return deviceToday() // fuso inválido no perfil
  }
}

/**
 * Hoje numa tela que fica aberta (o app instalado passa a noite na memória). Ao voltar para o app confere
 * o dia e chama `onReturn`, para a tela buscar os dados de novo.
 */
export function useUserToday(onReturn?: () => void) {
  const today = ref(userToday())

  function onVisible() {
    if (document.visibilityState !== 'visible') return
    today.value = userToday()
    onReturn?.()
  }

  onMounted(() => document.addEventListener('visibilitychange', onVisible))
  onBeforeUnmount(() => document.removeEventListener('visibilitychange', onVisible))

  return today
}
