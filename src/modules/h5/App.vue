<template>
  <div class="h5-app">
    <RouterView />
    <PromotionPopup />
    <!-- <van-button class="lang-toggle" size="small" type="primary" plain @click="toggleLocale">
      {{ locale === 'zh' ? 'EN' : '中' }}
    </van-button> -->
  </div>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n"
import { watch } from "vue"
import { Locale } from "vant"
import vantEnUS from "vant/es/locale/lang/en-US"
import vantZhCN from "vant/es/locale/lang/zh-CN"
import vantArSA from "vant/es/locale/lang/ar-SA"
import { nextClientLocale, normalizeClientLocale, setClientLocale } from "@/modules/client/locales"
import PromotionPopup from "@/modules/client/components/PromotionPopup.vue"

const { locale } = useI18n()

watch(
  () => locale.value,
  (val) => {
    const targetLocale = normalizeClientLocale(val)
    localStorage.setItem("h5-locale", targetLocale)
    setClientLocale(targetLocale)
    if (targetLocale === "zh") {
      Locale.use("zh-CN", vantZhCN)
    } else if (targetLocale === "ar") {
      Locale.use("ar-SA", vantArSA)
    } else {
      Locale.use("en-US", vantEnUS)
    }
  },
  { immediate: true },
)

const toggleLocale = () => {
  locale.value = nextClientLocale(locale.value)
}
</script>

<style scoped>
.h5-app {
  min-height: 100vh;
  background: #f7f8fa;
}

.lang-toggle {
  position: fixed;
  right: 12px;
  bottom: 90px;
  z-index: 999;
}
</style>
