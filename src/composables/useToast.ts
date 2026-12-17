import { toast as sonnerToast } from 'vue-sonner'

export interface ToastAction {
  label: string
  onClick: () => void
}

export function useToast() {
  /** `action`: botão no aviso, ex.: { label: 'Desfazer', onClick } */
  function success(message: string, description?: string, action?: ToastAction) {
    sonnerToast.success(message, { description, action })
  }

  function error(message: string, description?: string) {
    sonnerToast.error(message, { description })
  }

  function info(message: string, description?: string) {
    sonnerToast.info(message, { description })
  }

  function warning(message: string, description?: string) {
    sonnerToast.warning(message, { description })
  }

  function toast(message: string, description?: string) {
    sonnerToast(message, { description })
  }

  return { toast, success, error, info, warning }
}
