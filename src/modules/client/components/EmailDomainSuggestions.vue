<template>
  <div v-if="addresses.length" class="email-suggestions" role="group"
    :aria-label="t('client.login.verification.emailSuggestionsLabel')">
    <button
      v-for="address in addresses"
      :key="address"
      type="button"
      :aria-label="address"
      @click="emit('select', address)"
    >
      @{{ address.split('@')[1] }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { suggestEmailAddresses } from '@/modules/client/utils/emailDomainSuggestions';

const props = defineProps<{ value: string }>();
const emit = defineEmits<{ (event: 'select', address: string): void }>();
const { t } = useI18n({ useScope: 'global' });
const addresses = computed(() => suggestEmailAddresses(props.value));
</script>

<style scoped>
.email-suggestions {
  display: flex;
  flex-wrap: wrap;
  gap: .375rem;
}

.email-suggestions button {
  min-height: 2.25rem;
  padding: .25rem .625rem;
  border: 1px solid #e2dbcf;
  border-radius: .5rem;
  background: #f8f4ec;
  color: #0b1c30;
  font: inherit;
  font-size: .8125rem;
  font-weight: 600;
  direction: ltr;
  cursor: pointer;
}

.email-suggestions button:hover {
  background: #eee7d8;
}

.email-suggestions button:focus-visible {
  outline: 2px solid #0b1c30;
  outline-offset: 2px;
}
</style>
