<script setup lang="ts">
// Load Material Icons font and base SEO.
//
// `useLocaleHead` returns a REF, so this block used to read `.link` / `.htmlAttrs` off the ref object itself
// and got `undefined` for both — the app emitted no `hreflang` alternates, no `og:locale`, and the `<html lang>`
// it did show came from the i18n module's own default, not from here. Same for the option name:
// `addSeoAttributes` was removed in @nuxtjs/i18n v10 (silently ignored); it is `seo` now. Measured 2026-12-12.
const i18nHead = useLocaleHead({ seo: true })

useHead({
  link: computed(() => [
    ...(i18nHead.value.link || []),
    { rel: 'stylesheet', href: 'https://fonts.googleapis.com/icon?family=Material+Icons' },
  ]),
  htmlAttrs: computed(() => i18nHead.value.htmlAttrs || {}),
  meta: computed(() => i18nHead.value.meta || []),
})

// Apply reduced motion based on user preference
onMounted(() => {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

  function updateReducedMotion() {
    if (prefersReducedMotion.matches) {
      document.documentElement.style.setProperty('scroll-behavior', 'auto')
    } else {
      document.documentElement.style.setProperty('scroll-behavior', 'smooth')
    }
  }

  updateReducedMotion()
  prefersReducedMotion.addEventListener('change', updateReducedMotion)

  onUnmounted(() => {
    prefersReducedMotion.removeEventListener('change', updateReducedMotion)
  })
})
</script>

<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>
