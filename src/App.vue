<script setup lang="ts">
import { onMounted } from 'vue'
import { useMediaQuery } from '@vueuse/core'
import { Toaster } from '@ui/sonner'
import { TooltipProvider } from '@ui/tooltip'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()

// No celular o aviso fica no topo: embaixo estão a barra de navegação, os botões dos sheets e o teclado
const desktop = useMediaQuery('(min-width: 1024px)')

onMounted(() => {
  if (auth.token) auth.fetchMe()
})
</script>

<template>
  <TooltipProvider :delay-duration="300">
    <RouterView />
    <Toaster
      :position="desktop ? 'bottom-right' : 'top-center'"
      :mobile-offset="{ top: 'calc(env(safe-area-inset-top, 0px) + 12px)' }"
      theme="dark"
      :duration="4000"
    />
  </TooltipProvider>
</template>
