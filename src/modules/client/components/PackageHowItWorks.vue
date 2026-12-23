<template>
  <section class="package-how" aria-labelledby="package-how-title">
    <h2 id="package-how-title">{{ t('client.home.packages.howItWorks') }}</h2>
    <ul>
      <li>{{ t('client.home.packages.howPayOnce') }}</li>
      <li>{{ t('client.home.packages.howRescheduleOnce') }}</li>
      <li v-if="days === 1">{{ t('client.home.packages.howValidOneDay') }}</li>
      <li v-else-if="days > 1">{{ t('client.home.packages.howValidDays', { days }) }}</li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'

defineProps<{ days: number }>()
const { t } = useI18n()
</script>

<style scoped>
.package-how {
  margin-top: 14px;
  padding: 12px;
  border-radius: 12px;
  background: #f6f1e8;
  color: #1c2430;
}
.package-how h2 {
  margin: 0;
  font-size: 14px;
  font-weight: 700;
  line-height: 1.35;
}
.package-how ul {
  margin: 8px 0 0;
  padding: 0;
  list-style: none;
}
.package-how li {
  position: relative;
  margin: 0;
  padding-inline-start: 22px;
  font-size: 13px;
  line-height: 1.45;
}
.package-how li + li {
  margin-top: 6px;
}
.package-how li::before {
  content: "✓";
  position: absolute;
  inset-inline-start: 0;
  font-weight: 700;
}
</style>
