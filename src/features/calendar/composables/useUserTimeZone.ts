import { computed } from 'vue'
import { useAuthStore } from '@/stores/auth'
import { DEFAULT_TIME_ZONE } from '../utils/calendarHelpers'

/** Timezone of the user's profile: the agenda's days and hours are read in it. */
export function useUserTimeZone() {
  const auth = useAuthStore()
  return computed(() => {
    const zone = auth.user?.timezone
    if (zone) {
      try {
        new Intl.DateTimeFormat('en-US', { timeZone: zone })
        return zone
      } catch {
        // invalid zone in the profile: fall back below
      }
    }
    return Intl.DateTimeFormat().resolvedOptions().timeZone || DEFAULT_TIME_ZONE
  })
}
