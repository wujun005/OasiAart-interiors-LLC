<template>
  <aside class="reschedule-notice" :aria-label="t('admin.supplierOrders.rescheduled')">
    <strong class="reschedule-notice__title">{{ t('admin.supplierOrders.rescheduled') }}</strong>
    <span class="reschedule-notice__timezone">{{ t('admin.supplierOrders.timezone') }}</span>
    <dl class="reschedule-notice__slots">
      <div>
        <dt>{{ t('admin.supplierOrders.previousAppointment') }}</dt>
        <dd>{{ times.previous || t('admin.supplierOrders.appointmentUnavailable') }}</dd>
      </div>
      <div class="reschedule-notice__current">
        <dt>{{ t('admin.supplierOrders.updatedAppointment') }}</dt>
        <dd>{{ times.current || t('admin.supplierOrders.appointmentUnavailable') }}</dd>
      </div>
    </dl>
  </aside>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { supplierAppointmentTimes } from '@/modules/admin/utils/supplier-mine'
import type { SupplierAppointmentVisit } from '@/modules/admin/utils/supplier-mine'

const props = defineProps<{ visit: SupplierAppointmentVisit }>()
const { t } = useI18n({ useScope: 'global' })
const times = computed(() => supplierAppointmentTimes(props.visit))
</script>

<style scoped>
.reschedule-notice {
  padding: 12px;
  margin-top: 14px;
  border: 1px solid #e4bc6d;
  border-radius: 12px;
  background: #fff4dc;
  color: #482e12;
}

.reschedule-notice__title {
  display: inline-block;
  padding: 4px 9px;
  border-radius: 7px;
  background: #87530a;
  color: #fff;
  font-size: 13px;
  line-height: 1.4;
}

.reschedule-notice__timezone {
  margin-inline-start: 8px;
  color: #694517;
  font-size: 12px;
}

.reschedule-notice__slots {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 13rem), 1fr));
  gap: 8px;
  margin: 10px 0 0;
}

.reschedule-notice__slots > div {
  min-width: 0;
  padding: 9px;
  border-radius: 8px;
  background: #fffbf2;
}

.reschedule-notice__slots .reschedule-notice__current {
  background: #eee0bd;
}

.reschedule-notice__slots dt {
  color: #694517;
  font-size: 12px;
  line-height: 1.4;
}

.reschedule-notice__slots dd {
  margin: 4px 0 0;
  font-size: 13px;
  line-height: 1.45;
  overflow-wrap: anywhere;
  font-variant-numeric: tabular-nums;
}

.reschedule-notice__current dd {
  font-weight: 750;
}
</style>
