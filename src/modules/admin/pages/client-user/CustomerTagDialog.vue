<template>
  <el-dialog
    v-model="visible"
    append-to-body
    width="min(460px, 94vw)"
    class="customer-tag-dialog"
    :title="t('admin.customers.editTags')"
    :close-on-click-modal="false"
    :close-on-press-escape="!saving"
    :show-close="!saving"
    @closed="emit('closed')"
  >
    <div class="tag-customer">
      <strong>{{ customer.name || customer.email || customer.phone }}</strong>
      <span>ID {{ customer.id }}</span>
    </div>
    <div class="tag-input">
      <el-input
        ref="input"
        v-model="draft"
        :disabled="saving"
        :placeholder="t('admin.customers.tagPlaceholder')"
        :aria-label="t('admin.customers.addTag')"
        @input="saveError = ''"
        @keydown.enter="onEnter"
      />
      <el-button :disabled="saving || !draft.trim() || !!result.error" @click="add">
        {{ t('admin.customers.add') }}
      </el-button>
    </div>
    <div class="tag-hint">
      <span>{{ t('admin.customers.tagHint', limits) }}</span>
      <span>{{ tags.length }} / {{ MAX_TAGS }}</span>
    </div>
    <div v-if="tags.length" class="tag-list">
      <span v-for="(tag, index) in tags" :key="tag" class="tag-chip">
        {{ tag }}
        <button
          type="button"
          :aria-label="t('admin.customers.removeTag', { tag })"
          :disabled="saving"
          @click="remove(index)"
        >
          <el-icon><Close /></el-icon>
        </button>
      </span>
    </div>
    <p v-if="customer.tags?.length && !result.tags.length" class="clear-hint">
      {{ t('admin.customers.clearHint') }}
    </p>
    <p v-if="result.error || saveError" class="tag-error" role="alert">
      {{ result.error ? t('admin.customers.' + result.error, limits) : saveError }}
    </p>
    <template #footer>
      <el-button :disabled="saving" @click="visible = false">{{ t('admin.customers.cancel') }}</el-button>
      <el-button type="primary" :loading="saving" :disabled="!changed || !!result.error" @click="save">
        {{ t('admin.customers.saveTags') }}
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { Close } from '@element-plus/icons-vue';
import { ElMessage, type InputInstance } from 'element-plus';
import { useI18n } from 'vue-i18n';
import { saveCustomerTags, type CustomerRow } from '@/modules/admin/api/clientUser';
import { MAX_TAGS, MAX_TAG_LENGTH, prepareCustomerTags } from './customer-tags';

const props = defineProps<{ customer: CustomerRow }>();
const emit = defineEmits<{ closed: []; saved: [userId: number, tags: string[]] }>();
const { t } = useI18n({ useScope: 'global' });
const limits = { count: MAX_TAGS, length: MAX_TAG_LENGTH };
const visible = ref(true);
const saving = ref(false);
const saveError = ref('');
const input = ref<InputInstance>();
const draft = ref('');
const tags = ref([...(props.customer.tags ?? [])]);
const result = computed(() => prepareCustomerTags(tags.value, draft.value));
const changed = computed(() => {
  const original = props.customer.tags;
  return Array.isArray(original) && (original.length !== result.value.tags.length
    || result.value.tags.some((tag, index) => original[index] !== tag));
});

function onEnter(event: KeyboardEvent) {
  if (event.isComposing) return;
  event.preventDefault();
  add();
}

function add() {
  if (saving.value || !draft.value.trim() || result.value.error) return;
  tags.value = result.value.tags;
  draft.value = '';
  saveError.value = '';
  input.value?.focus();
}

function remove(index: number) {
  tags.value.splice(index, 1);
  saveError.value = '';
}

async function save() {
  if (saving.value || !changed.value || result.value.error) return;
  saving.value = true;
  saveError.value = '';
  try {
    const saved = await saveCustomerTags(props.customer.id, result.value.tags);
    emit('saved', saved.userId, saved.tags);
    ElMessage.success(t('admin.customers.saved'));
    visible.value = false;
  } catch (error) {
    saveError.value = error instanceof Error && error.message ? error.message : t('admin.customers.saveFailed');
  } finally {
    saving.value = false;
  }
}
</script>

<style scoped>
.tag-customer, .tag-input, .tag-list, .tag-hint, .tag-chip {
  display: flex;
  align-items: center;
  gap: 8px;
}

.tag-customer { margin-bottom: 16px; overflow-wrap: anywhere; }
.tag-customer strong { color: var(--hx-ink); font-size: 16px; }
.tag-customer span, .tag-hint { color: var(--hx-muted); font-size: 12px; }
.tag-customer span, .tag-hint span:last-child { flex: none; }
.tag-hint { justify-content: space-between; margin-top: 8px; }
.tag-list { flex-wrap: wrap; margin-top: 18px; max-height: 32vh; overflow-y: auto; }
.tag-chip {
  background: var(--hourx-brand-soft);
  color: var(--hx-midnight-700);
  border-radius: 7px;
  padding: 4px 6px 4px 10px;
  font-size: 13px;
  overflow-wrap: anywhere;
}

.tag-chip button {
  flex: none;
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  padding: 0;
  background: transparent;
  color: inherit;
  border: 0;
  border-radius: 50%;
  cursor: pointer;
}

.tag-chip button:hover { background: white; color: var(--hx-danger); }
.clear-hint, .tag-error { margin: 14px 0 0; font-size: 13px; color: var(--hx-warning); }
.tag-error { color: var(--hx-danger); }
</style>
