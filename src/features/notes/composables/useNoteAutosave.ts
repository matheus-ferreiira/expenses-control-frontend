import { ref } from 'vue'
import { useNoteStore } from '@/stores/notes'
import { useToast } from '@/composables/useToast'

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'

interface SaveJob {
  id: string
  title: string
  content: string
}

/**
 * Debounced save of a note's title and content.
 * - The note id is captured when the edit happens, so switching notes or going back on the
 *   phone still saves the text typed just before (`flush`).
 * - Saves run one after another, so an older response never overwrites a newer one.
 */
export function useNoteAutosave(delay = 600) {
  const store = useNoteStore()
  const toast = useToast()
  const status = ref<SaveStatus>('idle')
  let timer: ReturnType<typeof setTimeout> | null = null
  let pending: SaveJob | null = null
  let queue: Promise<void> = Promise.resolve()

  function clearTimer() {
    if (timer) {
      clearTimeout(timer)
      timer = null
    }
  }

  async function run(job: SaveJob) {
    status.value = 'saving'
    try {
      await store.updateNote(job.id, { title: job.title, content: job.content })
      if (!pending) {
        status.value = 'saved'
        setTimeout(() => {
          if (status.value === 'saved') status.value = 'idle'
        }, 2000)
      }
    } catch {
      status.value = 'error'
      toast.error('Não foi possível salvar a nota')
    }
  }

  /** Saves now whatever is waiting for the debounce. */
  function flush(): Promise<void> {
    clearTimer()
    const job = pending
    pending = null
    if (!job) return queue
    queue = queue.then(() => run(job))
    return queue
  }

  function schedule(id: string, title: string, content: string) {
    clearTimer()
    pending = { id, title, content }
    status.value = 'saving'
    timer = setTimeout(() => void flush(), delay)
  }

  /** Drops the pending save (e.g. the note is being deleted). */
  function cancel() {
    clearTimer()
    pending = null
    if (status.value === 'saving') status.value = 'idle'
  }

  return { status, schedule, flush, cancel }
}
