<template>
  <button
    class="phone-country-trigger"
    type="button"
    dir="ltr"
    aria-haspopup="dialog"
    :aria-expanded="open"
    :aria-label="`${copy.title}: ${current.name} +${current.dial}`"
    :disabled="disabled"
    @click="showPicker"
  >
    <span class="phone-country-flag" aria-hidden="true">{{ current.flag }}</span>
    <bdi>+{{ current.dial }}</bdi>
    <span class="phone-country-chevron" aria-hidden="true"></span>
  </button>

  <Teleport to="body">
    <dialog
      ref="dialog"
      class="phone-country-dialog"
      :dir="locale.startsWith('ar') ? 'rtl' : 'ltr'"
      :aria-labelledby="titleId"
      @close="open = false"
      @click.self="closeOnBackdrop"
    >
      <div class="phone-country-header">
        <h2 :id="titleId">{{ copy.title }}</h2>
        <button class="phone-country-close" type="button" :aria-label="copy.close" @click="dialog?.close()">
          <span aria-hidden="true">×</span>
        </button>
      </div>
      <input
        ref="searchInput"
        v-model="query"
        type="search"
        class="phone-country-search"
        :aria-label="copy.search"
        :placeholder="copy.search"
        autocomplete="off"
        dir="auto"
      />
      <div class="phone-country-results">
        <template v-for="section in sections" :key="section.label">
          <h3 v-if="section.label">{{ section.label }}</h3>
          <ul>
            <li v-for="option in section.countries" :key="option.region">
              <button
                type="button"
                class="phone-country-option"
                :aria-pressed="option.region === modelValue"
                @click="selectCountry(option.region)"
              >
                <span class="phone-country-flag" aria-hidden="true">{{ option.flag }}</span>
                <span class="phone-country-name">{{ option.name }}</span>
                <bdi class="phone-country-dial" dir="ltr">+{{ option.dial }}</bdi>
              </button>
            </li>
          </ul>
        </template>
        <p v-if="!sections.length" class="phone-country-empty" role="status">{{ copy.noResults }}</p>
      </div>
    </dialog>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, useId } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  authPhoneCountryOptions,
  phoneCountryMatches,
  type CountryCode,
} from '@/modules/client/utils/auth-phone';

const props = defineProps<{ modelValue: CountryCode; disabled?: boolean }>();
const emit = defineEmits<{ 'update:modelValue': [value: CountryCode] }>();
const { locale } = useI18n({ useScope: 'global' });
const titleId = useId();
const dialog = ref<HTMLDialogElement | null>(null);
const searchInput = ref<HTMLInputElement | null>(null);
const open = ref(false);
const query = ref('');

const copy = computed(() => locale.value.startsWith('zh')
  ? { title: '选择国家或地区', search: '搜索国家、地区或区号', close: '关闭', frequent: '常用', all: '其他国家和地区', noResults: '未找到匹配的国家或地区' }
  : locale.value.startsWith('ar')
    ? { title: 'اختر الدولة أو المنطقة', search: 'ابحث عن دولة أو منطقة أو رمز اتصال', close: 'إغلاق', frequent: 'الأكثر استخدامًا', all: 'دول ومناطق أخرى', noResults: 'لا توجد دول أو مناطق مطابقة' }
    : { title: 'Choose country or region', search: 'Search country, region or code', close: 'Close', frequent: 'Commonly used', all: 'Other countries and regions', noResults: 'No matching countries or regions' });

const options = computed(() => authPhoneCountryOptions(locale.value));
const current = computed(() => {
  const { frequent, other } = options.value;
  return [...frequent, ...other].find((option) => option.region === props.modelValue) || frequent[0]!;
});
const sections = computed(() => {
  const { frequent, other } = options.value;
  if (!query.value.trim()) {
    return [
      { label: copy.value.frequent, countries: frequent },
      { label: copy.value.all, countries: other },
    ];
  }
  const countries = [...frequent, ...other].filter((option) => phoneCountryMatches(option, query.value));
  return countries.length ? [{ label: '', countries }] : [];
});

const showPicker = () => {
  if (!dialog.value) return;
  query.value = '';
  dialog.value.showModal();
  open.value = true;
  void nextTick(() => searchInput.value?.focus({ preventScroll: true }));
};
const selectCountry = (region: CountryCode) => {
  emit('update:modelValue', region);
  dialog.value?.close();
};
const closeOnBackdrop = (event: MouseEvent) => {
  if (!dialog.value) return;
  const bounds = dialog.value.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right
    || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.value.close();
};
</script>

<style scoped>
.phone-country-trigger {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  padding: 0 10px;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
}

.phone-country-trigger:disabled {
  cursor: default;
  opacity: .65;
}

.phone-country-flag {
  font-family: "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif;
  font-size: 17px;
}

.phone-country-chevron {
  width: 6px;
  height: 6px;
  border: solid currentColor;
  border-width: 0 1.5px 1.5px 0;
  transform: translateY(-2px) rotate(45deg);
}

.phone-country-dialog {
  position: fixed;
  inset: 0;
  box-sizing: border-box;
  width: min(420px, calc(100% - 24px));
  max-height: min(590px, calc(100dvh - 32px));
  margin: auto;
  padding: 16px;
  overflow: hidden;
  border: 1px solid #e0e6ec;
  border-radius: 16px;
  background: #fff;
  color: #0b1c2d;
  box-shadow: 0 16px 55px #071b3433;
}

.phone-country-dialog[open] {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.phone-country-dialog::backdrop { background: #05152b85; }

.phone-country-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.phone-country-header h2 {
  margin: 0;
  font-size: 18px;
  line-height: 1.3;
}

.phone-country-close {
  flex: none;
  width: 38px;
  height: 38px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: inherit;
  font-size: 24px;
  cursor: pointer;
}

.phone-country-search {
  flex: none;
  box-sizing: border-box;
  width: 100%;
  min-height: 42px;
  padding: 8px 11px;
  border: 1px solid #c9d4e0;
  border-radius: 8px;
  color: inherit;
  font: inherit;
  font-size: 16px;
}

.phone-country-results {
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
}

.phone-country-results h3 {
  margin: 8px 8px 4px;
  color: #516478;
  font-size: 12px;
}

.phone-country-results ul {
  margin: 0;
  padding: 0;
  list-style: none;
}

.phone-country-option {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-height: 43px;
  padding: 8px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: start;
  cursor: pointer;
}

.phone-country-name { flex: 1; }

.phone-country-dial {
  flex: none;
  color: #405366;
}

.phone-country-option:hover,
.phone-country-close:hover { background: #f1f5f9; }

.phone-country-option[aria-pressed='true'] {
  background: #e7eff8;
  font-weight: 600;
}

.phone-country-option:focus-visible,
.phone-country-trigger:focus-visible,
.phone-country-close:focus-visible {
  outline: 2px solid #28619d;
  outline-offset: -2px;
}

.phone-country-empty { margin: 12px 8px; }
</style>
