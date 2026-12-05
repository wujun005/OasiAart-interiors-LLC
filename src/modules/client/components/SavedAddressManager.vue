<template>
  <section v-if="!props.editorOnly" class="address-manager">
    <header class="address-manager__header">
      <div>
        <h3>{{ locale.startsWith('ar') ? 'عناوين الخدمة المحفوظة' : locale === 'zh' ? '联系信息与服务地址' : 'Saved Service Addresses' }}</h3>
        <p>{{ locale.startsWith('ar') ? 'احفظ مواقع الخدمة لتسريع الحجز.' : locale === 'zh' ? '联系人和服务地址在这里统一维护，下单时直接选择。' : 'Save your service locations for faster booking.' }}</p>
      </div>
      <button class="address-manager__add" type="button" @click="openCreate">
        <span aria-hidden="true">+</span>
        {{ addAddressLabel }}
      </button>
    </header>

    <p v-if="message" class="address-manager__message" :class="{ 'is-error': messageType === 'error' }" role="status">
      {{ message }}
    </p>

    <div v-if="loading" class="address-manager__state">
      {{ t('client.orderConfirm.addressBook.loading') }}
    </div>
    <div v-else-if="loadFailed" class="address-manager__state address-manager__state--error">
      <span>{{ t('client.orderConfirm.addressBook.listFailed') }}</span>
      <button type="button" @click="loadAddresses">{{ locale.startsWith('ar') ? 'إعادة المحاولة' : locale === 'zh' ? '重试' : 'Retry' }}</button>
    </div>
    <div v-else-if="addresses.length" class="address-manager__list">
      <article v-for="item in addresses" :key="item.id" class="address-manager__card">
        <div class="address-manager__tags">
          <span class="address-manager__category">
            <AddressCategoryIcon :category="normalizeCategory(item.category)" />
            {{ categoryLabel(item.category) }}
          </span>
          <span v-if="item.isDefault" class="is-default">{{ locale.startsWith('ar') ? 'افتراضي' : locale === 'zh' ? t('client.orderConfirm.addressBook.defaultTag') : 'Default' }}</span>
        </div>
        <strong>{{ getAddressFullName(item) }}</strong>
        <p>{{ formatPhone(item) }}</p>
        <p class="address-manager__address">{{ formatAddress(item) }}</p>
        <small v-if="item.additionalNotes">{{ item.additionalNotes }}</small>
        <div class="address-manager__actions">
          <button type="button" @click="openEdit(item)">{{ t('client.orderConfirm.addressBook.edit') }}</button>
          <button class="is-danger" type="button" :disabled="deletingId === item.id" @click="removeAddress(item)">
            {{ deletingId === item.id ? (locale.startsWith('ar') ? 'جارٍ الحذف…' : locale === 'zh' ? '删除中…' : 'Deleting…') : t('client.orderConfirm.addressBook.delete') }}
          </button>
        </div>
      </article>
    </div>
    <div v-else class="address-manager__state address-manager__state--empty">
      <strong>{{ locale.startsWith('ar') ? 'لا توجد عناوين اتصال محفوظة بعد' : locale === 'zh' ? '还没有保存的联系地址' : 'No saved contact addresses yet' }}</strong>
      <span>{{ locale.startsWith('ar') ? 'أضف عنواناً لاختياره مباشرة عند الدفع.' : locale === 'zh' ? '新增后即可在订单确认页直接选择。' : 'Add one to select it directly during checkout.' }}</span>
      <button type="button" @click="openCreate">{{ addAddressLabel }}</button>
    </div>
  </section>

  <Teleport to="body">
    <div v-if="editorVisible" class="address-editor" role="dialog" aria-modal="true" aria-labelledby="address-editor-title">
        <form class="address-editor__panel" @submit.prevent="saveAddress">
          <header>
            <div class="address-editor__heading">
              <span>HOURX HOME</span>
              <h3 id="address-editor-title">{{ editorTitle }}</h3>
            </div>
            <div ref="savedAddressSearchTarget" class="address-editor__header-search" />
            <button type="button" :disabled="saving" :aria-label="locale.startsWith('ar') ? 'إغلاق' : locale === 'zh' ? '关闭' : 'Close'" @click="closeEditor">×</button>
          </header>

          <div class="address-editor__stage" :class="{ 'is-expanded': addressDetailsExpanded }">
            <GoogleAddressPicker
              class="address-editor__map"
              :locale="String(locale)"
              :latitude="form.latitude"
              :longitude="form.longitude"
              :locating="locating"
              :status-text="locationStatus"
              :status-type="locationStatusType"
              :mobile-search-target="savedAddressSearchTarget"
              mobile-fullscreen
              @select="applyGoogleAddress"
              @locate="fillWithCurrentLocation(true)"
              @adjust="collapseAddressDetails"
            />

            <div class="address-editor__details" :class="{ 'is-expanded': addressDetailsExpanded }">
              <button
                class="address-editor__details-toggle"
                type="button"
                :aria-expanded="addressDetailsExpanded"
                @click="toggleAddressDetails"
              >
                <span class="address-editor__handle" aria-hidden="true" />
                <span class="address-editor__details-intro">
                  <strong>{{ locale.startsWith('ar') ? 'أكمل تفاصيل العنوان' : locale === 'zh' ? '完善地址详情' : 'Complete address details' }}</strong>
                  <small>{{ locale.startsWith('ar') ? 'بعد تثبيت الدبوس، اضغط هنا لإضافة الوحدة وبيانات الاتصال.' : locale === 'zh' ? '地图定位完成后，点击这里补充门牌与联系人信息。' : 'Once the pin is set, tap here to add unit and contact details.' }}</small>
                </span>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5" /></svg>
              </button>

              <div
                class="address-editor__details-scroll"
                :inert="isMobileEditorViewport && !addressDetailsExpanded ? true : undefined"
                :aria-hidden="isMobileEditorViewport && !addressDetailsExpanded"
              >

            <div class="address-editor__categories" role="radiogroup" :aria-label="locale.startsWith('ar') ? 'نوع العنوان' : locale === 'zh' ? '地址类型' : 'Address type'">
              <button
                v-for="item in categoryOptions"
                :key="item.value"
                type="button"
                role="radio"
                :aria-checked="form.category === item.value"
                :class="{ 'is-active': form.category === item.value }"
                @click="form.category = item.value"
              >
                <AddressCategoryIcon :category="item.value" />
                <span>{{ item.label }}</span>
              </button>
            </div>

            <div class="address-editor__grid">
              <div class="address-editor__section-title is-wide">
                <span aria-hidden="true">⌖</span>
                <div>
                  <strong>{{ locale.startsWith('ar') ? 'تفاصيل العنوان' : locale === 'zh' ? '地址详情' : 'Address Details' }}</strong>
                  <small>{{ locale.startsWith('ar') ? 'أدخل عنوانك في دبي.' : locale === 'zh' ? '请输入您的迪拜地址' : 'Enter your Dubai address.' }}</small>
                </div>
              </div>
              <label class="is-wide"><span>{{ t('client.orderConfirm.fields.areaCommunity') }} *</span><input v-model.trim="form.community" type="text" maxlength="128" :placeholder="t('client.orderConfirm.placeholders.areaCommunity')" /></label>
              <label class="is-wide"><span>{{ t('client.orderConfirm.fields.street') }} *</span><input v-model.trim="form.address" type="text" maxlength="128" autocomplete="street-address" :placeholder="t('client.orderConfirm.placeholders.street')" /></label>
              <label class="is-wide"><span>{{ t('client.orderConfirm.fields.buildingVilla') }} *</span><input v-model.trim="form.building" type="text" maxlength="128" :placeholder="t('client.orderConfirm.placeholders.buildingVilla')" /></label>
              <label class="is-wide"><span>{{ t('client.orderConfirm.fields.apartmentUnitFloor') }} *</span><input v-model.trim="form.roomNo" type="text" maxlength="128" :placeholder="t('client.orderConfirm.placeholders.apartmentUnitFloor')" /></label>

              <div class="address-editor__section-title is-wide">
                <span aria-hidden="true">♙</span>
                <div>
                  <strong>{{ locale.startsWith('ar') ? 'بيانات الاتصال' : locale === 'zh' ? '联系人信息' : 'Contact Details' }}</strong>
                  <small>{{ locale.startsWith('ar') ? 'إلى من نقدم الخدمة؟' : locale === 'zh' ? '我们应该联系谁？' : 'Who should we deliver to?' }}</small>
                </div>
              </div>
              <label class="is-wide"><span>{{ t('client.orderConfirm.fields.fullName') }} *</span><input v-model.trim="form.fullName" type="text" autocomplete="name" :placeholder="t('client.orderConfirm.placeholders.fullName')" /></label>
              <label class="is-wide">
                <span>{{ t('client.orderConfirm.fields.phone') }} *</span>
                <div class="address-editor__phone">
                  <select v-model="form.phoneCountryCode" autocomplete="tel-country-code">
                    <option v-for="item in countryCodes" :key="item" :value="item">{{ item }}</option>
                  </select>
                  <input v-model.trim="form.phone" type="tel" autocomplete="tel-national" />
                </div>
              </label>
              <div class="address-editor__section-title is-wide">
                <span aria-hidden="true">✎</span>
                <div>
                  <strong>{{ t('client.orderConfirm.fields.remark') }}</strong>
                </div>
              </div>
              <label class="is-wide"><textarea v-model.trim="form.additionalNotes" rows="3" :aria-label="t('client.orderConfirm.fields.remark')" :placeholder="t('client.orderConfirm.placeholders.remark')" /></label>
            </div>

                <p v-if="formError" class="address-editor__error" role="alert">{{ formError }}</p>
              </div>

              <footer
                :inert="isMobileEditorViewport && !addressDetailsExpanded ? true : undefined"
                :aria-hidden="isMobileEditorViewport && !addressDetailsExpanded"
              >
                <button type="button" :disabled="saving" @click="closeEditor">{{ t('client.orderConfirm.addressBook.cancel') }}</button>
                <button class="is-primary" type="submit" :disabled="saving">
                  {{ saving ? (locale.startsWith('ar') ? 'جارٍ الحفظ…' : locale === 'zh' ? '保存中…' : 'Saving…') : (editingId ? t('client.orderConfirm.addressBook.saveChanges') : t('client.orderConfirm.addressBook.save')) }}
                </button>
              </footer>
            </div>
          </div>
        </form>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  addClientAddress,
  deleteClientAddress,
  getClientAddressList,
  updateClientAddress,
  type AddressCategory,
  type ClientAddressRecord,
} from '@/modules/client/api';
import {
  locateCurrentAddress,
  LocationLookupError,
  type LocationLookupErrorCode,
} from '@/modules/client/utils/geolocation';
import AddressCategoryIcon from '@/modules/client/components/address-category-icon.vue';
import GoogleAddressPicker from '@/modules/client/components/GoogleAddressPicker.vue';
import type { GoogleAddressSelection } from '@/modules/client/utils/google-maps';

type AddressEditorPrefill = {
  fullName?: string;
  phoneCountryCode?: string;
  phone?: string;
  category?: AddressCategory;
};

const props = withDefaults(defineProps<{
  editorOnly?: boolean;
}>(), {
  editorOnly: false,
});

const emit = defineEmits<{
  saved: [value: { id: number | null; record: ClientAddressRecord | null }];
}>();

const { t, locale } = useI18n({ useScope: 'global' });
const countryCodes = ['+971', '+966', '+1', '+44', '+91', '+86'];
const addresses = ref<ClientAddressRecord[]>([]);
const loading = ref(false);
const loadFailed = ref(false);
const editorVisible = ref(false);
const editingId = ref<number | null>(null);
const saving = ref(false);
const deletingId = ref<number | null>(null);
const formError = ref('');
const message = ref('');
const messageType = ref<'success' | 'error'>('success');
const locating = ref(false);
const locationStatus = ref('');
const locationStatusType = ref<'info' | 'success' | 'error'>('info');
const savedAddressSearchTarget = ref<HTMLElement | null>(null);
const addressDetailsExpanded = ref(false);
const isMobileEditorViewport = ref(false);
let locationRequestId = 0;
let previousBodyOverflow = '';
let editorViewportQuery: MediaQueryList | null = null;
const form = reactive({
  fullName: '',
  phoneCountryCode: '+971',
  phone: '',
  district: '',
  address: '',
  building: '',
  roomNo: '',
  community: '',
  latitude: null as number | null,
  longitude: null as number | null,
  additionalNotes: '',
  category: 'home' as AddressCategory,
});

const categoryOptions = computed(() => [
  { value: 'home' as AddressCategory, label: t('client.orderConfirm.addressBook.categories.home') },
  { value: 'office' as AddressCategory, label: t('client.orderConfirm.addressBook.categories.office') },
  { value: 'others' as AddressCategory, label: t('client.orderConfirm.addressBook.categories.others') },
]);
const addAddressLabel = computed(() => locale.value.startsWith('ar') ? 'إضافة عنوان جديد' : locale.value === 'zh' ? '新增地址' : 'Add New Address');
const editorTitle = computed(() => {
  if (editingId.value) return t('client.orderConfirm.addressBook.editTitle');
  return props.editorOnly ? t('client.orderConfirm.addressBook.addTitle') : addAddressLabel.value;
});
const normalize = (value: unknown) => String(value || '').trim();
const normalizeCoordinate = (value: unknown) => {
  if (value === null || value === undefined || String(value).trim() === '') return null;
  const coordinate = Number(value);
  return Number.isFinite(coordinate) ? coordinate : null;
};
const normalizeCategory = (category: unknown): AddressCategory =>
  category === 'home' || category === 'office' || category === 'others' ? category : 'others';
const categoryLabel = (category: unknown) => {
  const normalized = normalizeCategory(category);
  return categoryOptions.value.find((item) => item.value === normalized)?.label || normalized;
};
const formatPhone = (item: ClientAddressRecord) => [normalize(item.phoneCountryCode), normalize(item.phone)].filter(Boolean).join(' ');
const getAddressFullName = (item: ClientAddressRecord) => normalize(item.fullName);
const formatAddress = (item: ClientAddressRecord) => [
  normalize(item.community) || normalize(item.district),
  normalize(item.address),
  normalize(item.building),
  normalize(item.roomNo),
].filter(Boolean).join(', ');

const loadAddresses = async () => {
  loading.value = true;
  loadFailed.value = false;
  try {
    addresses.value = await getClientAddressList();
  } catch (error) {
    console.error('load address list failed:', error);
    addresses.value = [];
    loadFailed.value = true;
  } finally {
    loading.value = false;
  }
};

const resetForm = () => Object.assign(form, {
  fullName: '',
  phoneCountryCode: '+971', phone: '',
  district: '', address: '', building: '', roomNo: '', community: '',
  latitude: null, longitude: null,
  additionalNotes: '', category: 'home' as AddressCategory,
});

const locationErrorKeyMap: Record<LocationLookupErrorCode, string> = {
  UNSUPPORTED: 'unsupported',
  PERMISSION_DENIED: 'permissionDenied',
  UNAVAILABLE: 'unavailable',
  TIMEOUT: 'timeout',
  LOOKUP_FAILED: 'lookupFailed',
};

const toggleAddressDetails = () => {
  addressDetailsExpanded.value = isMobileEditorViewport.value
    ? !addressDetailsExpanded.value
    : true;
};

const collapseAddressDetails = () => {
  if (isMobileEditorViewport.value) addressDetailsExpanded.value = false;
};

const handleEditorViewportChange = (event: MediaQueryListEvent) => {
  isMobileEditorViewport.value = event.matches;
  if (editorVisible.value) addressDetailsExpanded.value = !event.matches;
};

const fillWithCurrentLocation = async (overwrite = false) => {
  if (locating.value) return;
  const requestId = ++locationRequestId;
  locating.value = true;
  locationStatusType.value = 'info';
  locationStatus.value = locale.value.startsWith('ar') ? 'جارٍ تحديد موقعك الحالي وتعبئة المنطقة والشارع…' : locale.value === 'zh'
    ? '正在获取当前位置并填写区域和街道…'
    : 'Getting your current location and filling the area and street…';
  try {
    const result = await locateCurrentAddress(String(locale.value));
    if (requestId !== locationRequestId || !editorVisible.value) return;
    if (overwrite || !normalize(form.community)) {
      const area = result.district || result.address;
      form.community = area;
      form.district = area;
      form.address = result.street || result.address;
    }
    form.latitude = result.latitude;
    form.longitude = result.longitude;
    locationStatusType.value = 'success';
    locationStatus.value = locale.value.startsWith('ar') ? 'تمت إضافة المنطقة والشارع. أدخل تفاصيل المبنى أو الفيلا أو الشقة أو الوحدة أو الطابق.' : locale.value === 'zh'
      ? '已自动填写区域和街道，请补充楼栋、别墅、公寓或楼层信息。'
      : 'Area and street added. Enter the building, villa, apartment, unit, or floor details.';
  } catch (error) {
    if (requestId !== locationRequestId || !editorVisible.value) return;
    const code = error instanceof LocationLookupError ? error.code : 'LOOKUP_FAILED';
    locationStatusType.value = 'error';
    locationStatus.value = t(`client.orderConfirm.location.errors.${locationErrorKeyMap[code]}`);
  } finally {
    if (requestId === locationRequestId) locating.value = false;
  }
};

const openCreate = (prefill: AddressEditorPrefill = {}) => {
  locationRequestId += 1;
  locating.value = false;
  editingId.value = null;
  resetForm();
  form.fullName = normalize(prefill.fullName);
  form.phoneCountryCode = normalize(prefill.phoneCountryCode) || '+971';
  form.phone = normalize(prefill.phone);
  form.category = normalizeCategory(prefill.category || 'home');
  formError.value = '';
  locationStatus.value = '';
  locationStatusType.value = 'info';
  addressDetailsExpanded.value = !isMobileEditorViewport.value;
  editorVisible.value = true;
};

const applyGoogleAddress = (selection: GoogleAddressSelection) => {
  const community = normalize(selection.community);
  const street = normalize(selection.street) || normalize(selection.formattedAddress);
  if (community) {
    form.community = community;
    form.district = community;
  }
  if (street) form.address = street;
  if (normalize(selection.building) && !normalize(form.building)) {
    form.building = normalize(selection.building);
  }
  form.latitude = selection.latitude;
  form.longitude = selection.longitude;
  locationStatusType.value = 'success';
  locationStatus.value = locale.value.startsWith('ar') ? 'تمت إضافة المنطقة والشارع من خرائط Google. أكدها ثم أضف المبنى أو الوحدة أو الطابق.' : locale.value === 'zh'
    ? '已从 Google 地图填写区域和街道，请确认并补充楼栋、房间或楼层信息。'
    : 'Area and street added from Google Maps. Confirm them and add the building, unit, or floor.';
};
const openEdit = (item: ClientAddressRecord) => {
  locationRequestId += 1;
  locating.value = false;
  editingId.value = item.id;
  Object.assign(form, {
    fullName: getAddressFullName(item),
    phoneCountryCode: normalize(item.phoneCountryCode) || '+971', phone: normalize(item.phone),
    district: normalize(item.district), address: normalize(item.address),
    building: normalize(item.building),
    roomNo: normalize(item.roomNo), community: normalize(item.community) || normalize(item.district),
    latitude: normalizeCoordinate(item.latitude),
    longitude: normalizeCoordinate(item.longitude),
    additionalNotes: normalize(item.additionalNotes), category: item.category || 'others',
  });
  formError.value = '';
  locationStatus.value = '';
  addressDetailsExpanded.value = !isMobileEditorViewport.value;
  editorVisible.value = true;
};
const closeEditor = () => {
  if (!saving.value) {
    locationRequestId += 1;
    locating.value = false;
    editorVisible.value = false;
  }
};

const validate = () => {
  const fields: Array<[string, string]> = [
    [form.fullName, t('client.orderConfirm.fields.fullName')],
    [form.phone, t('client.orderConfirm.fields.phone')],
    [form.community, t('client.orderConfirm.fields.areaCommunity')],
    [form.address, t('client.orderConfirm.fields.street')],
    [form.building, t('client.orderConfirm.fields.buildingVilla')],
    [form.roomNo, t('client.orderConfirm.fields.apartmentUnitFloor')],
  ];
  const missing = fields.find(([value]) => !normalize(value));
  if (missing) return t('client.orderConfirm.validation.requiredField', { field: missing[1] });
  return '';
};

const saveAddress = async () => {
  formError.value = validate();
  if (formError.value) {
    addressDetailsExpanded.value = true;
    return;
  }
  if (saving.value) return;
  saving.value = true;
  try {
    const payload = {
      fullName: normalize(form.fullName),
      phoneCountryCode: normalize(form.phoneCountryCode) || '+971', phone: normalize(form.phone),
      district: normalize(form.community) || undefined,
      address: normalize(form.address), building: normalize(form.building),
      roomNo: normalize(form.roomNo),
      community: normalize(form.community) || undefined,
      latitude: normalizeCoordinate(form.latitude) ?? undefined,
      longitude: normalizeCoordinate(form.longitude) ?? undefined,
      additionalNotes: normalize(form.additionalNotes) || undefined,
      category: form.category,
    };
    let savedId: number | null = editingId.value;
    let savedRecord: ClientAddressRecord | null = null;
    if (editingId.value) {
      await updateClientAddress({ id: editingId.value, ...payload });
      savedRecord = { id: editingId.value, ...payload } as ClientAddressRecord;
    } else {
      const added = await addClientAddress(payload);
      savedId = Number(typeof added === 'number' ? added : added?.id);
      if (!Number.isFinite(savedId)) savedId = null;
      if (savedId !== null) {
        savedRecord = {
          ...(added && typeof added === 'object' ? added : {}),
          ...payload,
          id: savedId,
        } as ClientAddressRecord;
      }
    }
    editorVisible.value = false;
    messageType.value = 'success';
    message.value = editingId.value
      ? t('client.orderConfirm.addressBook.editSuccess')
      : t('client.orderConfirm.addressBook.addSuccess');
    if (!props.editorOnly) await loadAddresses();
    emit('saved', { id: savedId, record: savedRecord });
  } catch (error: any) {
    formError.value = error?.message || (locale.value.startsWith('ar') ? 'فشل حفظ العنوان. يرجى المحاولة مرة أخرى.' : locale.value === 'zh' ? '地址保存失败，请重试。' : 'Failed to save address. Please try again.');
    addressDetailsExpanded.value = true;
  } finally {
    saving.value = false;
  }
};

const removeAddress = async (item: ClientAddressRecord) => {
  if (deletingId.value !== null) return;
  const confirmed = window.confirm(t('client.orderConfirm.addressBook.deleteConfirmMessage'));
  if (!confirmed) return;
  deletingId.value = item.id;
  try {
    await deleteClientAddress(item.id);
    messageType.value = 'success';
    message.value = t('client.orderConfirm.addressBook.deleteSuccess');
    await loadAddresses();
  } catch (error: any) {
    messageType.value = 'error';
    message.value = error?.message || t('client.orderConfirm.addressBook.deleteFailed');
  } finally {
    deletingId.value = null;
  }
};

defineExpose({ openCreate });

onMounted(() => {
  editorViewportQuery = window.matchMedia('(max-width: 700px)');
  isMobileEditorViewport.value = editorViewportQuery.matches;
  editorViewportQuery.addEventListener('change', handleEditorViewportChange);
  if (!props.editorOnly) void loadAddresses();
});

watch(editorVisible, (visible) => {
  if (visible) {
    previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return;
  }
  document.body.style.overflow = previousBodyOverflow;
});

onBeforeUnmount(() => {
  editorViewportQuery?.removeEventListener('change', handleEditorViewportChange);
  if (editorVisible.value) document.body.style.overflow = previousBodyOverflow;
});
</script>

<style scoped>
.address-manager { display: grid; gap: 18px; }
.address-manager__header { display: flex; justify-content: space-between; align-items: flex-start; gap: 18px; }
.address-manager__header h3 { margin: 0; color: var(--hourx-client-text); font: 600 1.0625rem/1.3 var(--hourx-client-font-family); }
.address-manager__header p { margin: 6px 0 0; color: var(--hourx-client-muted); font: 400 0.8125rem/1.55 var(--hourx-client-font-family); }
.address-manager button { font: 600 var(--hourx-client-size-action)/1 var(--hourx-client-font-family); }
.address-manager__add, .address-manager__state button { min-height: 38px; padding: 0 16px; border: 0; border-radius: 10px; background: var(--hourx-client-text); color: #fff; cursor: pointer; white-space: nowrap; }
.address-manager__add span { margin-right: 5px; font-size: 18px; }
.address-manager__message { margin: 0; padding: 10px 12px; border-radius: 10px; background: #ecfdf5; color: #047857; font-size: 13px; }
.address-manager__message.is-error { background: #fef2f2; color: #b91c1c; }
.address-manager__state { min-height: 88px; display: flex; align-items: center; justify-content: center; gap: 10px; border: 1px dashed #cbd5e1; border-radius: 14px; color: #64748b; font-size: 13px; }
.address-manager__state--empty { flex-direction: column; padding: 20px; text-align: center; }
.address-manager__state--empty strong { color: #334155; }
.address-manager__state--error { color: #b91c1c; }
.address-manager__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.address-manager__card { min-width: 0; padding: 16px; border: 1px solid #e2e8f0; border-radius: 14px; background: #fff; box-shadow: 0 8px 20px rgb(15 23 42 / 5%); }
.address-manager__card > strong { display: block; margin-top: 10px; color: var(--hourx-client-text); font: 600 var(--hourx-client-size-body)/1.35 var(--hourx-client-font-family); }
.address-manager__card p { margin: 5px 0 0; color: var(--hourx-client-muted); font-size: 0.8125rem; overflow-wrap: anywhere; }
.address-manager__card small { display: block; margin-top: 6px; color: #94a3b8; }
.address-manager__address { color: #334155 !important; line-height: 1.5; }
.address-manager__tags { display: flex; gap: 6px; }
.address-manager__tags span { padding: 3px 8px; border-radius: 999px; background: #eff6ff; color: #1769c2; font-size: 10px; font-weight: 800; }
.address-manager__tags .address-manager__category { display: inline-flex; align-items: center; gap: 5px; }
.address-manager__category :deep(.address-category-icon) { font-size: 13px; }
.address-manager__tags .is-default { background: #ecfdf5; color: #047857; }
.address-manager__actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 14px; padding-top: 12px; border-top: 1px solid #f1f5f9; }
.address-manager__actions button { min-height: 32px; padding: 0 12px; border: 1px solid var(--hourx-client-border); border-radius: 9px; background: #fff; color: var(--hourx-client-text); cursor: pointer; }
.address-manager__actions .is-danger { color: #dc2626; }
.address-manager__actions button:disabled { opacity: .5; cursor: wait; }
.address-editor { position: fixed; inset: 0; z-index: 3000; padding: 24px; display: grid; place-items: center; background: rgb(5 21 43 / 58%); backdrop-filter: blur(5px); }
.address-editor__panel { width: min(680px, 100%); max-height: calc(100dvh - 48px); overflow: auto; overscroll-behavior: contain; scroll-padding-bottom: 96px; border-radius: 20px; background: #f6f8fb; box-shadow: 0 28px 80px rgb(5 21 43 / 30%); }
.address-editor__panel header { position: sticky; top: 0; z-index: 8; padding: 20px 22px 16px; display: flex; justify-content: space-between; align-items: flex-start; gap: 14px; border-bottom: 1px solid #eef2f7; background: rgb(255 255 255 / 96%); backdrop-filter: blur(14px); }
.address-editor__heading { min-width: 0; }
.address-editor__panel header span { color: #1769c2; font-size: 10px; font-weight: 900; letter-spacing: .14em; }
.address-editor__panel header h3 { margin: 5px 0 0; color: var(--hourx-client-text); font: 700 1.375rem/1.2 var(--hourx-client-heading-font); }
.address-editor__header-search { min-width: 0; display: none; }
.address-editor__panel header button { width: 34px; height: 34px; border: 0; border-radius: 50%; background: #f1f5f9; color: #334155; font-size: 22px; cursor: pointer; }
.address-editor__stage { position: relative; }
.address-editor__map { margin-top: 16px; }
.address-editor__details { position: relative; margin-top: 16px; border-radius: 22px 22px 0 0; background: #fff; box-shadow: 0 -8px 28px rgb(5 21 43 / 6%); }
.address-editor__details-toggle { width: 100%; padding: 0; display: block; border: 0; background: transparent; text-align: start; }
.address-editor__details-toggle > svg { display: none; }
.address-editor__handle { display: none; }
.address-editor__details-intro { padding: 20px 22px 0; display: grid; gap: 4px; }
.address-editor__details-intro strong { color: #05152b; font-size: 15px; }
.address-editor__details-intro small { color: #7a899d; font-size: 11px; line-height: 1.5; }
.address-editor__details-scroll { min-height: 0; }
.address-editor__categories { padding: 16px 22px 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.address-editor__categories button { min-width: 0; min-height: 54px; padding: 8px 12px; border: 1px solid #dbe3ec; border-radius: 13px; background: #fff; color: #64748b; display: flex; align-items: center; justify-content: center; gap: 7px; font-weight: 800; cursor: pointer; transition: border-color .18s ease, background-color .18s ease, box-shadow .18s ease; }
.address-editor__categories button :deep(.address-category-icon) { font-size: 19px; }
.address-editor__categories button.is-active { border-color: #1769c2; background: #eff6ff; color: #1769c2; box-shadow: inset 0 0 0 1px #1769c2; }
.address-editor__grid { padding: 18px 22px; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 15px; }
.address-editor__section-title { margin-top: 2px; padding-top: 4px; display: flex; align-items: center; gap: 10px; }
.address-editor__section-title:not(:first-child) { margin-top: 6px; padding-top: 18px; border-top: 1px solid #eef2f7; }
.address-editor__section-title > span { width: 32px; height: 32px; flex: 0 0 auto; border-radius: 10px; display: grid; place-items: center; background: #edf5ff; color: #1769c2; font-size: 18px; font-weight: 900; }
.address-editor__section-title div { min-width: 0; display: grid; gap: 2px; }
.address-editor__section-title strong { color: #17233a; font-size: 13px; }
.address-editor__section-title small { color: #8a99aa; font-size: 10px; font-weight: 600; }
.address-editor__grid label { min-width: 0; display: grid; gap: 7px; color: #475569; font-size: 12px; font-weight: 800; }
.address-editor__grid label.is-wide { grid-column: 1 / -1; }
.address-editor__grid input, .address-editor__grid select, .address-editor__grid textarea { width: 100%; box-sizing: border-box; border: 1px solid #dbe3ec; border-radius: 10px; background: #fff; color: #0f172a; font: inherit; outline: none; }
.address-editor__grid input, .address-editor__grid select { height: 42px; padding: 0 11px; }
.address-editor__grid textarea { padding: 11px; resize: vertical; }
.address-editor__grid input:focus, .address-editor__grid select:focus, .address-editor__grid textarea:focus { border-color: #1769c2; box-shadow: 0 0 0 3px rgb(23 105 194 / 12%); }
.address-editor__phone { display: grid; grid-template-columns: 92px 1fr; gap: 8px; }
.address-editor__error { margin: 0 22px 16px; padding: 10px 12px; border-radius: 9px; background: #fef2f2; color: #b91c1c; font-size: 12px; }
.address-editor__panel footer { position: sticky; bottom: 0; z-index: 8; padding: 14px 22px 18px; display: flex; justify-content: flex-end; gap: 10px; border-top: 1px solid #e8edf3; background: rgb(255 255 255 / 96%); box-shadow: 0 -10px 24px rgb(5 21 43 / 8%); backdrop-filter: blur(14px); }
.address-editor__panel footer button { min-height: 40px; padding: 0 18px; border: 1px solid #dbe3ec; border-radius: 10px; background: #fff; color: #475569; font-weight: 800; cursor: pointer; }
.address-editor__panel footer .is-primary { min-width: 150px; border-color: #05152b; background: #05152b; color: #fff; }
.address-editor__panel footer button:disabled { opacity: .55; cursor: wait; }
@media (max-width: 700px) {
  .address-manager__header { align-items: stretch; flex-direction: column; }
  .address-manager__add { width: 100%; }
  .address-manager__list, .address-editor__grid { grid-template-columns: 1fr; }
  .address-editor { padding: 0; display: block; background: #fff; backdrop-filter: none; }
  .address-editor__panel { width: 100%; height: 100dvh; max-height: 100dvh; display: flex; flex-direction: column; overflow: hidden; border-radius: 0; box-shadow: none; }
  .address-editor__panel header { min-height: 56px; padding: calc(8px + env(safe-area-inset-top)) 12px 8px; grid-template-columns: auto minmax(0, 1fr) 38px; gap: 8px; }
  .address-editor__panel header { position: relative; flex: 0 0 auto; display: grid; align-items: center; overflow: visible; background: rgb(239 247 255 / 97%); }
  .address-editor__heading { display: flex; flex-direction: column; }
  .address-editor__header-search { position: relative; z-index: 1; display: block; min-width: 0; overflow: visible; }
  .address-editor__panel header span { display: none; }
  .address-editor__panel header h3 { margin: 0; font-size: 14px; white-space: nowrap; }
  .address-editor__panel header button { width: 38px; height: 38px; }
  .address-editor__stage { --address-drawer-peek: 116px; position: relative; flex: 1 1 auto; min-height: 0; overflow: hidden; }
  .address-editor__map { margin: 0; border: 0; border-radius: 0; box-shadow: none; }
  .address-editor__details { position: absolute; z-index: 6; top: clamp(24px, 8dvh, 72px); right: 0; bottom: 0; left: 0; min-height: 0; margin: 0; display: grid; grid-template-rows: auto minmax(0, 1fr) auto; overflow: hidden; border-radius: 24px 24px 0 0; box-shadow: 0 -10px 30px rgb(5 21 43 / 14%); transform: translateY(calc(100% - var(--address-drawer-peek))); transition: transform .24s cubic-bezier(.2, .8, .2, 1); }
  .address-editor__details.is-expanded { transform: translateY(0); }
  .address-editor__details-toggle { position: relative; min-height: var(--address-drawer-peek); padding: 0 52px 14px 16px; cursor: pointer; }
  .address-editor__details-toggle > svg { position: absolute; top: 50px; right: 18px; width: 22px; height: 22px; display: block; fill: none; stroke: #526176; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; transition: transform .2s ease; }
  .address-editor__details.is-expanded .address-editor__details-toggle > svg { transform: rotate(180deg); }
  .address-editor__handle { width: 42px; height: 15px; margin: 0 auto; display: block; border-radius: 999px; background: linear-gradient(to bottom, transparent 10px, #cbd3dd 10px, #cbd3dd 15px); }
  .address-editor__details-scroll { min-height: 0; overflow-y: auto; overscroll-behavior: contain; scroll-padding-bottom: 20px; }
  .address-editor__details-intro { padding: 12px 0 0; }
  .address-editor__details-intro strong { font-size: 16px; }
  .address-editor__details-intro small { font-size: 12px; }
  .address-editor__categories { padding: 16px 16px 0; }
  .address-editor__categories button { min-height: 48px; padding: 7px 8px; border-radius: 12px; font-size: 13px; }
  .address-editor__categories button :deep(.address-category-icon) { font-size: 18px; }
  .address-editor__grid { padding: 18px 16px 20px; gap: 14px; }
  .address-editor__grid label.is-wide { grid-column: auto; }
  .address-editor__grid label { gap: 8px; font-size: 13px; }
  .address-editor__grid input, .address-editor__grid select { height: 48px; padding: 0 13px; font-size: 16px; }
  .address-editor__grid textarea { min-height: 88px; padding: 12px 13px; font-size: 16px; }
  .address-editor__phone { grid-template-columns: 104px minmax(0, 1fr); }
  .address-editor__error { margin: 0 16px 16px; }
  .address-editor__panel footer { position: static; padding: 12px 16px calc(12px + env(safe-area-inset-bottom)); }
  .address-editor__panel footer button { min-height: 48px; }
  .address-editor__panel footer button:first-child { flex: 0 0 88px; }
  .address-editor__panel footer .is-primary { flex: 1 1 auto; min-width: 0; }
}
</style>
