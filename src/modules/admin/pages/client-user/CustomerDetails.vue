<template>
  <el-drawer
    v-model="visible"
    append-to-body
    size="min(550px, 100vw)"
    class="customer-details"
    :title="t('admin.customers.profile')"
    @closed="emit('closed')"
  >
    <div class="profile">
      <el-avatar :size="46" :src="customer.avatarUrl || undefined">
        {{ customerName(customer).slice(0, 1).toUpperCase() }}
      </el-avatar>
      <div class="identity">
        <strong>{{ customerName(customer) }}</strong>
        <span>ID {{ customer.id }}</span>
      </div>
      <el-tag :type="customer.newCustomer ? 'warning' : 'success'" round>
        {{ t(customer.newCustomer ? 'admin.customers.newCustomer' : 'admin.customers.paidCustomer') }}
      </el-tag>
    </div>

    <dl class="facts">
      <dt>{{ t('admin.customers.phone') }}</dt>
      <dd>{{ customer.phone || dash }}</dd>
      <dt>{{ t('admin.customers.email') }}</dt>
      <dd>{{ customer.email || dash }}</dd>
      <dt>{{ t('admin.customers.whatsapp') }}</dt>
      <dd>{{ pickI18nText(customer.whatsappReachableI18n, locale, dash) }}</dd>
      <dt>{{ t('admin.customers.registered') }}</dt>
      <dd>{{ formatDate(customer.registerTime) }}</dd>
      <dt>{{ t('admin.customers.lastOrder') }}</dt>
      <dd>{{ formatDate(customer.lastOrderTime) }}</dd>
    </dl>

    <div class="tag-heading">
      <strong>{{ t('admin.customers.tags') }}</strong>
      <el-button v-if="editable" link type="primary" :icon="EditPen" @click="emit('editTags')">
        {{ t(customer.tags?.length ? 'admin.customers.editTags' : 'admin.customers.addTag') }}
      </el-button>
    </div>
    <div v-if="customer.tags?.length" class="profile-tags">
      <span v-for="tag in customer.tags" :key="tag">{{ tag }}</span>
    </div>
    <p v-else class="hint">{{ t(customer.tags ? 'admin.customers.noTags' : 'admin.customers.missingData') }}</p>

    <dl class="order-metrics">
      <div><dt>{{ t('admin.customers.orders') }}</dt><dd>{{ customer.orderCount ?? customer.orders?.length ?? 0 }}</dd></div>
      <div><dt>{{ t('admin.customers.paidOrders') }}</dt><dd>{{ customer.paidOrderCount ?? 0 }}</dd></div>
      <div><dt>{{ t('admin.customers.paidAmount') }}</dt><dd>{{ money(customer.paidAmount) }}</dd></div>
    </dl>

    <el-tabs v-model="tab" class="customer-activity">
      <el-tab-pane name="orders">
        <template #label>
          {{ t('admin.customers.orderHistory') }}
          <span v-if="customer.orders" class="count">{{ customer.orders.length }}</span>
        </template>
        <template v-if="customer.orders?.length">
          <table class="order-list">
            <thead>
              <tr>
                <th scope="col">{{ t('admin.customers.orderNo') }}</th>
                <th scope="col">{{ t('admin.customers.orderStatus') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="order in orderPage" :key="order.orderNo">
                <td>
                  <router-link
                    v-if="canViewOrders && order.orderNo"
                    :to="{ path: '/admin/orders', query: { customerOrderNo: order.orderNo } }"
                    target="_blank"
                    rel="noopener noreferrer"
                    :aria-label="t('admin.customers.openOrder', { no: order.orderNo })"
                  >
                    {{ order.orderNo }} <el-icon><TopRight /></el-icon>
                  </router-link>
                  <span v-else>{{ order.orderNo || dash }}</span>
                </td>
                <td>
                  <el-tag :type="statusType(order.orderStatus)" size="small" round effect="light">
                    {{ statusLabel(order) }}
                  </el-tag>
                </td>
              </tr>
            </tbody>
          </table>
          <el-pagination
            v-if="customer.orders.length > pageSize"
            v-model:current-page="page"
            :page-size="pageSize"
            :pager-count="5"
            :total="customer.orders.length"
            layout="prev, pager, next"
            size="small"
          />
        </template>
        <p v-else class="empty">{{ t(customer.orders ? 'admin.customers.noOrders' : 'admin.customers.missingData') }}</p>
      </el-tab-pane>
      <el-tab-pane name="coupons">
        <template #label>
          {{ t('admin.customers.redeemedCodes') }}
          <span v-if="customer.couponCodes" class="count">{{ customer.couponCodes.length }}</span>
        </template>
        <template v-if="customer.couponCodes?.length">
          <p class="hint">{{ t('admin.customers.uniqueCodes') }}</p>
          <ul class="code-list">
            <li v-for="code in customer.couponCodes" :key="code">
              <el-icon><Ticket /></el-icon>
              <span>{{ code }}</span>
              <el-button
                text
                :icon="CopyDocument"
                :aria-label="t('admin.customers.copy', { text: code })"
                :title="t('admin.customers.copy', { text: code })"
                @click="copy(code)"
              />
            </li>
          </ul>
        </template>
        <p v-else class="empty">{{ t(customer.couponCodes ? 'admin.customers.noCodes' : 'admin.customers.missingData') }}</p>
      </el-tab-pane>
    </el-tabs>
  </el-drawer>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { CopyDocument, EditPen, Ticket, TopRight } from '@element-plus/icons-vue';
import { ElMessage } from 'element-plus';
import { useI18n } from 'vue-i18n';
import type { CustomerOrderBrief, CustomerRow } from '@/modules/admin/api/clientUser';
import { pickI18nText } from '@/modules/admin/utils/i18n';
import { hasAdminMenuAccess } from '@/modules/admin/utils/menuPermission';
import { customerName, formatDate, money } from './customer-display';

const props = defineProps<{
  customer: CustomerRow;
  initialTab: 'orders' | 'coupons';
  editable: boolean;
}>();
const emit = defineEmits<{ closed: []; editTags: [] }>();
const { t, locale } = useI18n({ useScope: 'global' });
const dash = computed(() => t('admin.customers.dash'));
const visible = ref(true);
const tab = ref(props.initialTab);
const page = ref(1);
const pageSize = 10;
const orderPage = computed(() => props.customer.orders?.slice((page.value - 1) * pageSize, page.value * pageSize));
const canViewOrders = computed(() => hasAdminMenuAccess('/admin/orders'));

const statusKeys = [
  'paymentUnpaid', 'orderConfirmed', 'orderCompleted', 'orderCancelled',
  'orderRefunding', 'orderRefunded', 'orderRefundRejected',
];

function statusLabel(order: CustomerOrderBrief) {
  const key = order.orderStatus != null ? statusKeys[order.orderStatus] : undefined;
  const fallback = key ? t('admin.orders.status.' + key) : dash.value;
  const label = pickI18nText(order.orderStatusI18n, locale.value, fallback);
  return label === 'RefundRefuse' ? fallback : label;
}

function statusType(status?: number) {
  if (status === 1) return 'primary';
  if (status === 2) return 'success';
  if (status === 0 || status === 4) return 'warning';
  if (status === 6) return 'danger';
  return 'info';
}

async function copy(code: string) {
  try {
    await navigator.clipboard.writeText(code);
    ElMessage.success(t('admin.customers.copied'));
  } catch {
    ElMessage.error(t('admin.customers.copyFailed'));
  }
}
</script>

<style scoped>
.profile, .tag-heading, .profile-tags, .code-list li {
  display: flex;
  align-items: center;
  gap: 10px;
}

.profile :deep(.el-avatar) { flex: none; background: var(--hx-midnight-800); }
.identity { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.identity strong { display: block; color: var(--hx-ink); font-size: 18px; }
.identity span, .facts dt, .hint, .empty, .order-metrics dt { color: var(--hx-muted); font-size: 13px; }
.identity span { display: block; margin-top: 3px; }
.facts {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 10px 24px;
  margin: 20px 0 12px;
  padding-bottom: 18px;
  border-bottom: 1px solid var(--hx-line);
}

dd { margin: 0; font-size: 14px; color: var(--hx-ink); overflow-wrap: anywhere; }
.tag-heading { justify-content: space-between; font-size: 14px; color: var(--hx-ink); }
.profile-tags { flex-wrap: wrap; gap: 6px; margin-top: 8px; }
.profile-tags span {
  background: var(--hourx-brand-soft);
  border-radius: 6px;
  padding: 5px 9px;
  color: var(--hx-midnight-700);
  font-size: 13px;
  overflow-wrap: anywhere;
}

.hint { margin: 6px 0; line-height: 1.5; }
.order-metrics {
  display: grid;
  grid-template-columns: 0.8fr 1fr 1.55fr;
  gap: 10px;
  padding: 16px;
  margin: 20px 0 14px;
  border-radius: var(--hx-radius-md);
  background: var(--hx-ivory-100);
}

.order-metrics dd { margin-top: 6px; font-size: 17px; font-weight: 650; font-variant-numeric: tabular-nums; }
.count { margin-left: 6px; color: var(--hx-muted); font-size: 12px; }
.order-list { width: 100%; border-collapse: collapse; font-size: 14px; text-align: left; }
.order-list th { color: var(--hx-muted); font-weight: 500; font-size: 12px; padding-bottom: 8px; }
.order-list th:last-child, .order-list td:last-child { text-align: right; }
.order-list td { padding: 12px 0; border-top: 1px solid var(--el-border-color-light); overflow-wrap: anywhere; }
.order-list a { color: var(--hx-midnight-700); font-weight: 600; text-decoration: none; }
.order-list a:hover { text-decoration: underline; }
.order-list .el-icon { vertical-align: -2px; }
.el-pagination { justify-content: center; margin: 16px 0; }
.empty { text-align: center; margin: 24px 0; }
.code-list { list-style: none; padding: 0; margin: 12px 0; }
.code-list li { padding: 7px 0; border-bottom: 1px solid var(--el-border-color-light); }
.code-list li > .el-icon { color: var(--hx-champagne-600); }
.code-list span { flex: 1; color: var(--hx-ink); font-weight: 650; font-size: 14px; overflow-wrap: anywhere; }

@media (max-width: 420px) {
  .order-metrics { padding: 12px 8px; gap: 6px; }
  .order-metrics dd { font-size: 14px; }
  .order-metrics dt { font-size: 12px; }
  .facts { column-gap: 12px; }
}
</style>
