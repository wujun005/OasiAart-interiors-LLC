<template>
  <div class="customer-page">
    <h1 class="sr-only">{{ t('admin.customers.title') }}</h1>

    <section class="kpis">
      <article>
        <span>{{ t('admin.customers.total') }}</span>
        <strong>{{ summary.totalCustomerCount ?? 0 }}</strong>
      </article>
      <article>
        <span>{{ t('admin.customers.monthNew', { month: summary.month || currentMonth }) }}</span>
        <strong>{{ summary.monthNewCount ?? 0 }}</strong>
      </article>
      <article>
        <span>{{ t('admin.customers.orderedCustomers') }}</span>
        <strong>{{ summary.orderedCustomerCount ?? 0 }}</strong>
      </article>
    </section>

    <el-card shadow="never" class="customer-card">
      <form class="toolbar" @submit.prevent="search">
        <el-input v-model="query.name" clearable :placeholder="t('admin.customers.searchName')" />
        <el-input v-model="query.phone" clearable :placeholder="t('admin.customers.searchPhone')" />
        <el-input v-model="query.email" clearable :placeholder="t('admin.customers.searchEmail')" />
        <el-date-picker
          v-model="registeredRange"
          type="daterange"
          value-format="YYYY-MM-DD"
          :start-placeholder="t('admin.customers.registerStart')"
          :end-placeholder="t('admin.customers.registerEnd')"
        />
        <div class="search-actions">
          <el-button type="primary" native-type="submit" :icon="Search">{{ t('admin.customers.search') }}</el-button>
          <el-button @click="reset">{{ t('admin.customers.reset') }}</el-button>
        </div>
      </form>

      <div v-loading="loading" class="customer-results">
        <table class="customer-table">
          <thead>
            <tr>
              <th scope="col">{{ t('admin.customers.customer') }}</th>
              <th scope="col">{{ t('admin.customers.contact') }}</th>
              <th scope="col" class="registered">{{ t('admin.customers.registered') }}</th>
              <th scope="col">{{ t('admin.customers.tags') }}</th>
              <th scope="col">{{ t('admin.customers.orders') }}</th>
              <th scope="col">{{ t('admin.customers.redeemedCodes') }}</th>
              <th scope="col" class="amount">{{ t('admin.customers.paidAmount') }}</th>
              <th scope="col" class="details-link"><span class="sr-only">{{ t('admin.customers.details') }}</span></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in rows" :key="row.id">
              <th scope="row" class="customer">
                <button type="button" class="person" @click="showDetails(row)">
                  <el-avatar :size="34" :src="row.avatarUrl || undefined">
                    {{ customerName(row).slice(0, 1).toUpperCase() }}
                  </el-avatar>
                  <span class="person-info">
                    <b class="truncate" :title="customerName(row)">{{ customerName(row) }}</b>
                    <span class="person-meta">
                      <small>ID {{ row.id }}</small>
                      <span class="account-status" :class="{ 'is-new': row.newCustomer }">
                        {{ t(row.newCustomer ? 'admin.customers.newCustomer' : 'admin.customers.paidCustomer') }}
                      </span>
                    </span>
                  </span>
                </button>
              </th>
              <td class="contact">
                <span class="truncate" :title="row.phone">{{ row.phone || dash }}</span>
                <small class="truncate" :title="row.email">{{ row.email || dash }}</small>
              </td>
              <td class="registered">
                <time :datetime="row.registerTime">{{ formatDate(row.registerTime) }}</time>
              </td>
              <td class="tags-cell">
                <span class="compact-label">{{ t('admin.customers.tags') }}</span>
                <button
                  v-if="canEditTags(row)"
                  type="button"
                  class="tags-button"
                  :aria-label="t('admin.customers.editTags') + ' · ' + customerName(row)"
                  :title="row.tags?.join(' · ') || t('admin.customers.addTag')"
                  @click="tagTarget = row"
                >
                  <template v-if="row.tags?.length">
                    <span class="label truncate">{{ row.tags[0] }}</span>
                    <span v-if="row.tags.length > 1">+{{ row.tags.length - 1 }}</span>
                    <el-icon><EditPen /></el-icon>
                  </template>
                  <template v-else><el-icon><Plus /></el-icon>{{ t('admin.customers.addTag') }}</template>
                </button>
                <span v-else class="truncate" :title="row.tags?.join(' · ')">{{ row.tags?.join(' · ') || dash }}</span>
              </td>
              <td class="orders-cell">
                <span class="compact-label">{{ t('admin.customers.orders') }}</span>
                <button
                  v-if="row.orders?.length"
                  class="activity-link"
                  type="button"
                  :aria-label="t('admin.customers.orderHistory') + ' · ' + customerName(row)"
                  @click="showDetails(row, 'orders')"
                >
                  {{ row.orderCount ?? row.orders.length }} <el-icon><ArrowRight /></el-icon>
                </button>
                <span v-else>{{ row.orderCount ?? 0 }}</span>
                <small>{{ t('admin.customers.paidCount', { count: row.paidOrderCount ?? 0 }) }}</small>
              </td>
              <td class="coupons-cell">
                <span class="compact-label">{{ t('admin.customers.redeemedCodes') }}</span>
                <button
                  v-if="row.couponCodes?.length"
                  type="button"
                  class="activity-link coupon-link"
                  :aria-label="t('admin.customers.redeemedCodes') + ' · ' + row.couponCodes.length + ' · ' + customerName(row)"
                  :title="row.couponCodes.join(' · ')"
                  @click="showDetails(row, 'coupons')"
                >
                  <el-icon><Ticket /></el-icon>
                  {{ row.couponCodes.length }}
                  <el-icon><ArrowRight /></el-icon>
                </button>
                <span v-else>{{ dash }}</span>
              </td>
              <td class="amount">
                <span class="compact-label">{{ t('admin.customers.paidAmount') }}</span>
                {{ money(row.paidAmount) }}
              </td>
              <td class="details-link">
                <el-button type="primary" link @click="showDetails(row)">
                  {{ t('admin.customers.details') }}
                </el-button>
              </td>
            </tr>
          </tbody>
        </table>
        <p v-if="!rows.length" class="empty">{{ loading ? '' : t('admin.customers.empty') }}</p>
      </div>

      <div class="pager">
        <el-pagination
          v-model:current-page="query.pageNum"
          v-model:page-size="query.pageSize"
          :total="total"
          :page-sizes="[10, 20, 50, 100]"
          :pager-count="5"
          layout="total, sizes, prev, pager, next"
          @current-change="load"
          @size-change="search"
        />
      </div>
    </el-card>

    <CustomerDetails
      v-if="selected"
      :customer="selected"
      :initial-tab="selectedTab"
      :editable="canEditTags(selected)"
      @edit-tags="tagTarget = selected"
      @closed="selected = null"
    />
    <CustomerTagDialog
      v-if="tagTarget"
      :customer="tagTarget"
      @closed="tagTarget = null"
      @saved="updateTags"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { ArrowRight, EditPen, Plus, Search, Ticket } from '@element-plus/icons-vue';
import { ElMessage } from 'element-plus';
import { useI18n } from 'vue-i18n';
import { pageCustomers, type CustomerRow, type CustomerSummary } from '@/modules/admin/api/clientUser';
import { canAction } from '@/modules/admin/utils/menuPermission';
import CustomerDetails from './CustomerDetails.vue';
import CustomerTagDialog from './CustomerTagDialog.vue';
import { customerName, formatDate, money } from './customer-display';

const { t } = useI18n({ useScope: 'global' });
const dash = computed(() => t('admin.customers.dash'));
const currentMonth = new Date().getMonth() + 1;
const loading = ref(false);
const rows = ref<CustomerRow[]>([]);
const total = ref(0);
const summary = ref<CustomerSummary>({});
const registeredRange = ref<string[]>([]);
const query = reactive({ pageNum: 1, pageSize: 20, name: '', phone: '', email: '' });
const selected = ref<CustomerRow | null>(null);
const selectedTab = ref<'orders' | 'coupons'>('orders');
const tagTarget = ref<CustomerRow | null>(null);

function showDetails(customer: CustomerRow, tab: 'orders' | 'coupons' = 'orders') {
  selectedTab.value = tab;
  selected.value = customer;
}

function canEditTags(customer: CustomerRow) {
  // Older servers omit this field. Never replace an unknown tag list with an empty draft.
  return Array.isArray(customer.tags) && canAction('btn:/admin/customers:edit');
}

function updateTags(userId: number, tags: string[]) {
  const row = rows.value.find(item => item.id === userId);
  if (row) row.tags = tags;
  if (selected.value?.id === userId) selected.value.tags = tags;
}

let requestId = 0;
async function load() {
  const current = ++requestId;
  loading.value = true;
  try {
    const [registerStart, registerEnd] = registeredRange.value || [];
    const page = await pageCustomers({
      pageNum: query.pageNum,
      pageSize: query.pageSize,
      name: query.name.trim() || undefined,
      phone: query.phone.trim() || undefined,
      email: query.email.trim() || undefined,
      registerStart: registerStart || undefined,
      registerEnd: registerEnd || undefined,
    });
    if (current !== requestId) return;
    rows.value = Array.isArray(page?.list) ? page.list : [];
    total.value = Number(page?.total || 0);
    summary.value = page?.summary || {};
  } catch (error) {
    if (current !== requestId) return;
    rows.value = [];
    total.value = 0;
    const message = error instanceof Error ? error.message : '';
    ElMessage.error(message || t('admin.customers.loadFailed'));
  } finally {
    if (current === requestId) loading.value = false;
  }
}

function search() {
  query.pageNum = 1;
  load();
}

function reset() {
  query.name = '';
  query.phone = '';
  query.email = '';
  registeredRange.value = [];
  search();
}

onMounted(load);
</script>

<style scoped>
.customer-page {
  position: relative;
  container: customers / inline-size;
  display: flex;
  flex-direction: column;
  gap: 16px;
  color: var(--hx-ink);
}

.kpis { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.kpis article {
  padding: 16px 18px;
  background: var(--hx-ivory-25);
  border: 1px solid var(--hx-line);
  border-radius: var(--hx-radius-md);
}

.kpis span, .customer-table small { color: var(--hx-muted); font-size: 13px; }
.kpis strong { display: block; margin-top: 6px; font-size: 26px; font-weight: 650; }
.customer-card { border-radius: var(--hx-radius-md); }
.toolbar {
  display: grid;
  grid-template-columns: 1fr 1fr 1.2fr minmax(240px, 1.55fr) auto;
  gap: 10px;
  margin-bottom: 18px;
}

.toolbar :deep(.el-date-editor) { box-sizing: border-box; min-width: 0; width: 100%; }
.search-actions { display: flex; gap: 8px; }
.customer-table {
  table-layout: fixed;
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
  text-align: left;
  font-variant-numeric: tabular-nums;
}

.customer-table th, .customer-table td { box-sizing: border-box; padding: 13px 9px; font-weight: 400; line-height: 1.5; }
.customer-table thead th {
  font-size: 12px;
  font-weight: 650;
  background: var(--hx-ivory-150);
  color: #61594f;
  padding-block: 11px;
}

.customer-table thead th:first-child { width: 18%; border-radius: 9px 0 0 9px; }
.customer-table thead th:nth-child(2) { width: 20%; }
.customer-table thead th:nth-child(4) { width: 15%; }
.customer-table thead th:nth-child(5) { width: 9%; }
.customer-table .registered { width: 102px; }
.customer-table .details-link { width: 70px; text-align: center; }
.customer-table thead th:last-child { border-radius: 0 9px 9px 0; }
.customer-table tbody tr { border-bottom: 1px solid var(--el-border-color-light); }
.customer-table tbody tr:hover { background: #faf7f1; }
.customer-table small { display: block; font-size: 12px; }
.customer-table .amount { width: 124px; text-align: right; font-weight: 600; overflow-wrap: anywhere; }
.truncate { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.compact-label { display: none; }
.customer-table button:not(.el-button) {
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
  text-align: left;
  color: var(--hx-midnight-700);
  display: inline-flex;
  align-items: center;
  gap: 5px;
  max-width: 100%;
  min-height: 28px;
}

.customer-table button:not(.el-button):hover { color: var(--hx-champagne-600); }
.customer-table button.person { gap: 9px; }
.person :deep(.el-avatar) { flex: none; background: var(--hx-midnight-800); }
.person-info { min-width: 0; }
.person b { font-weight: 650; font-size: 14px; }
.person-meta { display: flex; align-items: center; flex-wrap: wrap; gap: 5px; margin-top: 2px; }
.account-status { border-radius: 5px; padding: 1px 5px; font-size: 11px; color: #1f6b4a; background: #e7f4ec; }
.account-status.is-new { color: #8a5a12; background: #f8efdc; }
.tags-button { font-size: 12px; }
.tags-button .label {
  padding: 3px 7px;
  border-radius: 6px;
  background: var(--hourx-brand-soft);
  color: var(--hx-midnight-700);
}

.tags-button .el-icon, .activity-link .el-icon { flex: none; font-size: 12px; }
.coupon-link .el-icon:first-child { font-size: 15px; color: var(--hx-champagne-600); }
.activity-link { font-weight: 650; }
.activity-link:hover { text-decoration: underline; }
.empty { min-height: 140px; display: grid; place-items: center; color: var(--hx-muted); font-size: 14px; }
.pager { display: flex; justify-content: flex-end; margin-top: 18px; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }

@container customers (max-width: 1090px) {
  .customer-table .registered { display: none; }
  .customer-table thead th:first-child { width: 19%; }
  .customer-table thead th:nth-child(4) { width: 14%; }
  .customer-table thead th:nth-child(5) { width: 10%; }
}

@container customers (max-width: 970px) {
  .toolbar { grid-template-columns: repeat(6, minmax(0, 1fr)); }
  .toolbar :deep(.el-input) { grid-column: span 2; }
  .toolbar :deep(.el-date-editor) { grid-column: span 4; }
  .search-actions { grid-column: span 2; justify-content: flex-end; }
}

@container customers (max-width: 840px) {
  .customer-table, .customer-table tbody { display: block; }
  .customer-table thead { display: none; }
  .customer-table tbody tr {
    display: grid;
    grid-template-columns: 0.8fr 1fr 1.2fr;
    align-items: start;
    gap: 12px;
    padding: 16px 0;
  }
  .customer-table td, .customer-table th { padding: 0; min-width: 0; }
  .customer-table .customer { grid-column: 1 / 3; }
  .customer-table .details-link { grid-area: 1 / 3; justify-self: end; text-align: right; }
  .customer-table .contact { grid-column: 1 / -1; }
  .customer-table .tags-cell { grid-column: 1 / -1; }
  .compact-label { display: block; margin-bottom: 4px; color: var(--hx-muted); font-size: 12px; font-weight: 400; }
  .customer-table .amount { width: auto; text-align: left; }
  .pager :deep(.el-pagination) { justify-content: center; flex-wrap: wrap; row-gap: 8px; }
}

@container customers (max-width: 600px) {
  .customer-card { --el-card-padding: 12px; }
  .kpis { gap: 6px; }
  .kpis article { padding: 12px 8px; }
  .kpis span { font-size: 12px; }
  .kpis strong { font-size: 20px; }
  .toolbar { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .toolbar :deep(.el-input) { grid-column: span 1; }
  .toolbar :deep(.el-input:nth-child(3)), .toolbar :deep(.el-date-editor), .search-actions { grid-column: 1 / -1; }
  .search-actions .el-button { flex: 1; }
}
</style>
