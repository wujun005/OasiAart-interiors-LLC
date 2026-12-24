<template>
  <div class="page" :class="{ 'page--h5': isOrdersH5 }">
    <section v-if="isOrdersH5" class="orders-h5">
      <header class="orders-h5__bar">
        <div class="orders-h5__search">
          <el-input
            v-model.trim="query.orderNo"
            :placeholder="t('admin.orders.filters.orderNo')"
            clearable
            @clear="handleSearch"
            @keyup.enter="handleSearch"
          />
          <el-select
            v-model="query.packageOrder"
            class="orders-h5__kind"
            :placeholder="t('admin.orders.filters.packageOrder')"
            @change="handleSearch"
          >
            <el-option :label="t('admin.orders.filters.packageAll')" value="" />
            <el-option :label="t('admin.orders.filters.packageYes')" value="true" />
            <el-option :label="t('admin.orders.filters.packageNo')" value="false" />
          </el-select>
          <el-select
            v-model="query.acceptStatuses"
            class="orders-h5__kind"
            multiple
            collapse-tags
            collapse-tags-tooltip
            :placeholder="t('admin.orders.filters.acceptStatus')"
            clearable
            @change="handleSearch"
          >
            <el-option
              v-for="item in acceptStatusOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
          <button type="button" class="orders-h5__filter" @click="handleSearch">
            {{ t("admin.orders.actions.search") }}
          </button>
        </div>
        <p class="orders-h5__count">{{ total }}</p>
      </header>

      <section v-if="attentionNotices.length" class="order-attention">
        <strong>{{ t("admin.orders.table.attentionTitle") }}</strong>
        <button
          v-for="item in attentionNotices"
          :key="`${item.orderId}-${item.kind}`"
          type="button"
          @click="openAttention(item)"
        >
          <em>{{ attentionNoticeLabel(item) }}</em>
          <span>{{ item.productName || item.orderNo }}</span>
        </button>
      </section>

      <p v-if="!tableLoading && !orders.length" class="orders-h5__empty">
        {{ t("admin.orders.empty") }}
      </p>
      <div v-else class="orders-h5__list" v-loading="tableLoading">
        <div
          v-for="row in orders"
          :key="row.id"
          class="orders-h5__row"
          :class="orderRowClassName({ row })"
          role="button"
          tabindex="0"
          @click="openOrderDetail(row)"
          @keydown.enter="openOrderDetail(row)"
        >
          <span class="orders-h5__rail" aria-hidden="true"></span>
          <span class="orders-h5__main">
            <span class="orders-h5__top">
              <span class="orders-h5__no">
                {{ row.orderNo || "-" }}
                <small v-if="orderSourceLabel(row.orderSource)">{{ orderSourceLabel(row.orderSource) }}</small>
              </span>
              <span class="orders-h5__amount">{{ row.amountText || "-" }}</span>
            </span>
            <span class="orders-h5__service">{{ row.productName || "-" }}</span>
            <span v-if="row.paidAddonDetails.length" class="order-paid-addons">
              <strong>{{ t("admin.orders.table.paidAddons") }}</strong>
              <small
                v-for="(item, index) in row.paidAddonDetails"
                :key="index"
                class="order-paid-addons__item"
              >{{ item }}</small>
            </span>
            <span class="orders-h5__sub">
              {{ row.customerName || "-" }}
              <span aria-hidden="true">·</span>
              {{ row.serviceTime || "-" }}
            </span>
            <span class="orders-h5__pills">
              <span class="orders-h5__status-wrap" @click.stop @keydown.enter.stop>
                <el-select
                  class="orders-h5__status"
                  :class="`order-status-select--${orderStatusTone(row.orderStatusCode)}`"
                  :model-value="row.orderStatusCode"
                  :disabled="!canAction('btn:/admin/orders:status') || !row.orderId || updatingStatusOrderId !== null"
                  :loading="updatingStatusOrderId === row.id"
                  @change="(value: number) => handleOrderStatusChange(row, value)"
                >
                  <el-option
                    v-for="item in orderStatusOptions"
                    :key="item.value"
                    :label="item.label"
                    :value="item.value"
                  />
                </el-select>
              </span>
              <span class="orders-h5__pill orders-h5__pill--quiet">{{ row.paymentStatusText }}</span>
              <span v-if="row.packageAppointmentStatus" class="orders-h5__pill orders-h5__pill--alert">
                {{ row.packageAppointmentStatus }}
              </span>
              <span v-if="isFulfilmentUnavailable(row)" class="orders-h5__pill orders-h5__pill--alert">
                {{ t("admin.orders.fulfilmentAvailability.unavailable") }}
              </span>
              <span
                class="orders-h5__pill"
                :class="row.packageOrder ? 'orders-h5__pill--package' : 'orders-h5__pill--quiet'"
              >
                {{
                  row.packageOrder
                    ? t("admin.orders.table.packageOrder")
                    : t("admin.orders.table.regularOrder")
                }}
              </span>
              <span v-if="row.packageVisitText" class="orders-h5__pill orders-h5__pill--quiet">
                {{ row.packageVisitText }}
              </span>
              <span
                v-if="row.acceptStatusText"
                class="orders-h5__pill orders-h5__pill--quiet"
                :title="row.acceptStatusDesc || row.acceptStatusText"
              >
                {{ row.acceptStatusText }}
              </span>
              <span v-if="showsNoRefundNote(row)" class="orders-h5__pill orders-h5__pill--alert">
                {{ t("admin.orders.table.noRefund") }}
              </span>
              <span
                v-for="tag in row.tags"
                :key="tag.code"
                class="orders-h5__pill"
                :class="`orders-h5__pill--${tag.code === 'URGENT' ? 'urgent' : 'tag'}`"
              >
                {{ tag.name }}
              </span>
              <span v-if="row.attentionUnread" class="order-attention-badge">
                <span
                  class="orders-h5__pill"
                  :class="hasUnreadPaidAddon(row) ? 'orders-h5__pill--addon' : 'orders-h5__pill--alert'"
                >
                  {{ attentionLabel(row) }}
                </span>
                <em v-if="row.attentionCount > 0">{{ row.attentionCount }}</em>
              </span>
              <span
                v-for="supplier in trackedSuppliers(row)"
                :key="supplier.id"
                class="orders-h5__pill orders-h5__pill--quiet"
              >
                {{ supplierProgressLabel(supplier) }}
              </span>
            </span>
          </span>
          <span class="orders-h5__chevron" aria-hidden="true">›</span>
        </div>
      </div>

      <footer class="orders-h5__pager">
        <button type="button" :disabled="query.pageNum <= 1" @click="onPageChange(query.pageNum - 1)">
          {{ t("admin.orders.actions.prev") }}
        </button>
        <span>{{ query.pageNum }} / {{ h5PageCount }}</span>
        <button type="button" :disabled="query.pageNum >= h5PageCount" @click="onPageChange(query.pageNum + 1)">
          {{ t("admin.orders.actions.next") }}
        </button>
      </footer>
    </section>

    <el-card v-else>
      <div class="toolbar">
        <div class="toolbar-row">
          <el-input
            v-model.trim="query.orderNo"
            :placeholder="t('admin.orders.filters.orderNo')"
            clearable
            @keyup.enter="handleSearch"
          />
          <el-input
            v-model.trim="query.customerName"
            :placeholder="t('admin.orders.filters.customerName')"
            clearable
            @keyup.enter="handleSearch"
          />
          <el-input
            v-model.trim="query.contactPhone"
            :placeholder="t('admin.orders.filters.contactPhone')"
            clearable
            @keyup.enter="handleSearch"
          />
          <el-select
            v-model="query.productIds"
            multiple
            filterable
            collapse-tags
            collapse-tags-tooltip
            :placeholder="t('admin.orders.filters.productName')"
            clearable
          >
            <el-option
              v-for="item in serviceOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
          <div class="toolbar-time">
            <span class="toolbar-time__label">
              {{ t("admin.orders.table.serviceTime") }}
            </span>
            <el-date-picker
              v-model="query.serviceTimeRange"
              type="daterange"
              unlink-panels
              value-format="YYYY-MM-DD"
              :range-separator="t('admin.orders.filters.rangeSeparator')"
              :start-placeholder="t('admin.orders.filters.serviceTimeStart')"
              :end-placeholder="t('admin.orders.filters.serviceTimeEnd')"
              clearable
            />
          </div>
        </div>
        <div class="toolbar-row">
          <el-select
            v-model="query.orderStatuses"
            multiple
            collapse-tags
            collapse-tags-tooltip
            :placeholder="t('admin.orders.filters.orderStatus')"
            clearable
          >
            <el-option
              v-for="item in orderStatusOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
          <el-select
            v-model="query.paymentStatuses"
            multiple
            collapse-tags
            collapse-tags-tooltip
            :placeholder="t('admin.orders.filters.paymentStatus')"
            clearable
          >
            <el-option
              v-for="item in paymentStatusOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
          <el-select
            v-model="query.acceptStatuses"
            multiple
            collapse-tags
            collapse-tags-tooltip
            :placeholder="t('admin.orders.filters.acceptStatus')"
            clearable
          >
            <el-option
              v-for="item in acceptStatusOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
          <el-select
            v-model="query.packageOrder"
            :placeholder="t('admin.orders.filters.packageOrder')"
            @change="handleSearch"
          >
            <el-option :label="t('admin.orders.filters.packageAll')" value="" />
            <el-option :label="t('admin.orders.filters.packageYes')" value="true" />
            <el-option :label="t('admin.orders.filters.packageNo')" value="false" />
          </el-select>
          <el-select
            v-model="query.rescheduleFilter"
            :placeholder="t('admin.orders.filters.rescheduled')"
          >
            <el-option
              :label="t('admin.orders.filters.rescheduledAll')"
              value="ALL"
            />
            <el-option
              :label="t('admin.orders.filters.rescheduledUnprocessed')"
              value="UNPROCESSED"
            />
            <el-option
              :label="t('admin.orders.filters.rescheduledProcessed')"
              value="PROCESSED"
            />
            <el-option
              :label="t('admin.orders.filters.rescheduledYes')"
              value="RESCHEDULED"
            />
            <el-option
              :label="t('admin.orders.filters.rescheduledNo')"
              value="NOT_RESCHEDULED"
            />
          </el-select>
          <el-select
            v-model="query.serviceTimeSort"
            :placeholder="t('admin.orders.filters.serviceTimeSort')"
            clearable
            @change="handleSearch"
          >
            <el-option
              :label="t('admin.orders.filters.serviceTimeEarliest')"
              value="SERVICE_TIME_ASC"
            />
            <el-option
              :label="t('admin.orders.filters.serviceTimeLatest')"
              value="SERVICE_TIME_DESC"
            />
          </el-select>
          <el-button type="primary" @click="handleSearch">
            {{ t("admin.orders.actions.search") }}
          </el-button>
          <el-button @click="reset">
            {{ t("admin.orders.actions.reset") }}
          </el-button>
          <el-dropdown v-if="canAction('btn:/admin/orders:export')" :disabled="exportLoading" @command="handleExportCommand">
            <el-button :loading="exportLoading">
              {{ t("admin.orders.actions.export") }}
              <span class="export-caret">⌄</span>
            </el-button>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="current">
                  {{ t("admin.orders.export.currentPage") }}
                </el-dropdown-item>
                <el-dropdown-item command="all">
                  {{ t("admin.orders.export.allOrders") }}
                </el-dropdown-item>
                <el-dropdown-item command="date">
                  {{ t("admin.orders.export.byDate") }}
                </el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </div>

      <section v-if="attentionNotices.length" class="order-attention">
        <strong>{{ t("admin.orders.table.attentionTitle") }}</strong>
        <button
          v-for="item in attentionNotices"
          :key="`${item.orderId}-${item.kind}`"
          type="button"
          @click="openAttention(item)"
        >
          <em>{{ attentionNoticeLabel(item) }}</em>
          <span>{{ item.productName || item.orderNo }}</span>
        </button>
      </section>

      <div
        class="order-status-legend"
        role="group"
        :aria-label="t('admin.orders.statusColourKey')"
      >
        <strong>{{ t("admin.orders.statusColourKey") }}</strong>
        <span
          v-for="item in orderStatusLegend"
          :key="item.value"
          class="order-status-legend__item"
          :class="`order-status--${orderStatusTone(item.value)}`"
        >
          {{ item.label }}
        </span>
      </div>

      <el-table
        class="orders-table"
        :data="orders"
        border
        v-loading="tableLoading"
        row-key="id"
        :row-class-name="orderRowClassName"
        @selection-change="handleSelectionChange"
      >
        <el-table-column type="selection" width="36" />
        <el-table-column
          prop="orderNo"
          :label="t('admin.orders.table.orderNo')"
          width="228"
        >
          <template #default="{ row }">
            <div class="order-number-cell">
              <el-tooltip
                v-if="row.orderNo"
                :content="row.orderNo"
                placement="top"
                :show-after="250"
              >
                <el-button
                  class="order-number-link"
                  link
                  type="primary"
                  @click="openOrderDetail(row)"
                >
                  {{ row.orderNo }}
                </el-button>
              </el-tooltip>
              <span
                v-for="tag in row.tags"
                :key="tag.code"
                class="order-list-tag"
                :class="`order-list-tag--${tag.code}`"
              >
                {{ tag.name }}
              </span>
              <span v-if="row.attentionUnread" class="order-attention-badge">
                <el-tag
                  class="order-reschedule-alert"
                  :type="hasUnreadPaidAddon(row) ? 'success' : 'danger'"
                  size="small"
                >
                  {{ attentionLabel(row) }}
                </el-tag>
                <em v-if="row.attentionCount > 0">{{ row.attentionCount }}</em>
              </span>
              <span v-if="!row.orderNo">-</span>
              <small v-if="orderSourceLabel(row.orderSource)" class="order-source-mark">
                {{ orderSourceLabel(row.orderSource) }}
              </small>
            </div>
          </template>
        </el-table-column>
        <el-table-column
          :label="t('admin.orders.table.orderKind')"
          width="128"
        >
          <template #default="{ row }">
            <el-tag
              :type="row.packageOrder ? 'warning' : 'info'"
              effect="plain"
              size="small"
            >
              {{
                row.packageOrder
                  ? t("admin.orders.table.packageOrder")
                  : t("admin.orders.table.regularOrder")
              }}
            </el-tag>
            <small v-if="row.packageVisitText" class="package-visit-text">{{ row.packageVisitText }}</small>
          </template>
        </el-table-column>
        <el-table-column
          :label="t('admin.orders.table.createdAt')"
          width="156"
        >
          <template #default="{ row }">
            {{ formatDateTime(row.createdAt) }}
          </template>
        </el-table-column>
        <el-table-column
          :label="t('admin.orders.table.customerContact')"
          width="196"
        >
          <template #default="{ row }">
            <div class="table-stack">
              <el-tooltip :content="row.customerName || '-'" placement="top" :show-after="250">
                <strong class="table-stack__ellipsis">{{ row.customerName || "-" }}</strong>
              </el-tooltip>
              <el-tooltip
                :content="row.contactPhone || row.userPhone || '-'"
                placement="top"
                :show-after="250"
              >
                <span class="table-stack__ellipsis">{{ row.contactPhone || row.userPhone || "-" }}</span>
              </el-tooltip>
            </div>
          </template>
        </el-table-column>
        <el-table-column
          :label="t('admin.orders.table.serviceDetails')"
          min-width="180"
        >
          <template #default="{ row }">
            <div class="table-stack">
              <el-tooltip :content="row.productName || '-'" placement="top" :show-after="250">
                <strong class="table-stack__ellipsis">{{ row.productName || "-" }}</strong>
              </el-tooltip>
              <div v-if="row.paidAddonDetails.length" class="order-paid-addons">
                <strong>{{ t("admin.orders.table.paidAddons") }}</strong>
                <small
                  v-for="(item, index) in row.paidAddonDetails"
                  :key="index"
                  class="order-paid-addons__item"
                >{{ item }}</small>
              </div>
              <el-tooltip :content="row.specDescText || '-'" placement="top" :show-after="250">
                <span class="table-stack__ellipsis">{{ row.specDescText || "-" }}</span>
              </el-tooltip>
              <el-tooltip
                v-if="row.specRemarkText && row.specRemarkText !== '-'"
                :content="row.specRemarkText"
                placement="top"
                :show-after="250"
              >
                <small class="table-stack__ellipsis spec-remark-text">
                  {{ t("admin.orders.table.specRemark") }}: {{ row.specRemarkText }}
                </small>
              </el-tooltip>
              <el-tooltip
                v-if="row.initialAttachDetailsText"
                :content="row.initialAttachDetailsText"
                placement="top"
                :show-after="250"
              >
                <small class="table-stack__ellipsis">{{ row.initialAttachDetailsText }}</small>
              </el-tooltip>
            </div>
          </template>
        </el-table-column>
        <el-table-column
          prop="serviceTime"
          :label="t('admin.orders.table.scheduledTime')"
          width="188"
        >
          <template #default="{ row }">
            <div class="table-stack">
              <el-tooltip :content="row.serviceTime || '-'" placement="top" :show-after="250">
                <strong class="table-stack__ellipsis">{{ row.serviceTime || "-" }}</strong>
              </el-tooltip>
              <span
                v-if="formatServiceDayLabel(row.serviceTime)"
                class="service-day-label"
                :class="`service-day-label--${serviceDayKind(row.serviceTime)}`"
              >
                {{ formatServiceDayLabel(row.serviceTime) }}
              </span>
              <el-tooltip :content="formatServiceAddress(row)" placement="top" :show-after="250">
                <span class="table-stack__ellipsis">{{ formatServiceAddress(row) }}</span>
              </el-tooltip>
              <el-tooltip
                v-if="row.additionalNotes"
                :content="row.additionalNotes"
                placement="top"
                :show-after="250"
              >
                <small class="table-stack__ellipsis">{{ t('admin.orders.detail.additionalNotes') }}: {{ row.additionalNotes }}</small>
              </el-tooltip>
            </div>
          </template>
        </el-table-column>
        <el-table-column
          :label="t('admin.orders.table.bookingNotes')"
          min-width="160"
        >
          <template #default="{ row }">
            <el-tooltip
              :content="row.customerRemark || '-'"
              placement="top"
              :show-after="250"
              :disabled="!row.customerRemark"
            >
              <span class="table-stack__ellipsis order-remark-text">{{ row.customerRemark || "-" }}</span>
            </el-tooltip>
          </template>
        </el-table-column>
        <el-table-column
          :label="t('admin.orders.table.rescheduleChanges')"
          width="164"
        >
          <template #default="{ row }">
            <div v-if="row.rescheduleChanges.length" class="reschedule-compact">
              <span>{{ row.rescheduleChanges.length }}</span>
              <el-button link type="primary" size="small" @click="openRescheduleHistory(row)">
                {{ t('admin.orders.actions.viewReschedule') }}
              </el-button>
            </div>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column
          prop="amountText"
          :label="t('admin.orders.table.amount')"
          width="96"
          show-overflow-tooltip
        />
        <el-table-column
          :label="t('admin.orders.table.paymentStatus')"
          width="128"
        >
          <template #default="{ row }">
            <div class="payment-status-cell">
              <el-tag :type="paymentStatusTag(row.paymentStatusCode)">
                {{ row.paymentStatusText }}
              </el-tag>
              <small v-if="showsNoRefundNote(row)">{{ t("admin.orders.table.noRefund") }}</small>
            </div>
          </template>
        </el-table-column>
        <el-table-column
          :label="t('admin.orders.table.orderStatus')"
          min-width="220"
        >
          <template #default="{ row }">
            <div class="order-status-cell">
              <el-select
                class="order-status-select"
                :class="`order-status-select--${orderStatusTone(row.orderStatusCode)}`"
                :model-value="row.orderStatusCode"
                :disabled="!canAction('btn:/admin/orders:status') || !row.orderId || updatingStatusOrderId !== null"
                :loading="updatingStatusOrderId === row.id"
                @change="(value: number) => handleOrderStatusChange(row, value)"
              >
                <el-option
                  v-for="item in orderStatusOptions"
                  :key="item.value"
                  :label="item.label"
                  :value="item.value"
                />
              </el-select>
              <el-tag v-if="isFulfilmentUnavailable(row)" type="danger" size="small" round>
                {{ t("admin.orders.fulfilmentAvailability.unavailable") }}
              </el-tag>
              <small v-if="row.packageAppointmentStatus" class="package-appointment-status">
                {{ row.packageAppointmentStatus }}
              </small>
            </div>
          </template>
        </el-table-column>
        <el-table-column
          :label="t('admin.orders.table.acceptStatus')"
          min-width="180"
        >
          <template #default="{ row }">
            <el-tooltip
              :content="row.acceptStatusDesc || row.acceptStatusText || '-'"
              placement="top"
              :show-after="250"
              :disabled="!row.acceptStatusDesc && !row.acceptStatusText"
            >
              <span class="accept-status-text">{{ row.acceptStatusText || "-" }}</span>
            </el-tooltip>
          </template>
        </el-table-column>
        <el-table-column
          prop="supplierName"
          :label="t('admin.orders.table.supplierName')"
          min-width="200"
        >
          <template #default="{ row }">
            <div class="supplier-cell">
              <el-button
                v-if="canAction('btn:/admin/orders:assign')"
                link
                :type="
                  !isSupplierReadOnly(row) && hasAssignedSupplier(row)
                    ? 'success'
                    : 'primary'
                "
                size="small"
                :disabled="!row.orderId"
                @click="openAssignDialog(row)"
              >
                {{ t(supplierActionKey(row)) }}
              </el-button>
              <el-tooltip :content="orderSupplierHint(row)" placement="top" :show-after="250">
                <span>{{ orderSupplierHint(row) }}</span>
              </el-tooltip>
              <div v-if="trackedSuppliers(row).length" class="supplier-progress">
                <span
                  v-for="supplier in trackedSuppliers(row)"
                  :key="supplier.id"
                  class="supplier-progress__line"
                >
                  <small v-if="trackedSuppliers(row).length > 1">{{ supplierOptionLabel(supplier) }}</small>
                  <el-tag :type="supplierProgressTag(supplier.serviceStatus)" effect="light">
                    {{ supplierProgressLabel(supplier) }}
                  </el-tag>
                </span>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column
          :label="t('admin.orders.table.actions')"
          width="128"
        >
          <template #default="{ row }">
            <div class="order-table-actions">
              <el-button
                v-if="canRecommendSupplier(row)"
                link
                type="primary"
                size="small"
                @click="openRecommendDialog(row)"
              >
                {{ t("admin.orders.actions.recommendSupplier") }}
              </el-button>
              <el-badge
                :is-dot="hasOrderRemark(row)"
                type="warning"
                class="order-remark-badge"
              >
                <el-button
                  v-if="canAction('btn:/admin/orders:remark')"
                  link
                  :type="hasOrderRemark(row) ? 'warning' : 'primary'"
                  size="small"
                  :title="
                    hasOrderRemark(row)
                      ? t('admin.orders.actions.remarkAdded')
                      : t('admin.orders.actions.remark')
                  "
                  :disabled="!row.orderId"
                  @click="openRemarkDialog(row)"
                >
                  {{ t("admin.orders.actions.remark") }}
                </el-button>
              </el-badge>
              <el-button
                link
                type="primary"
                size="small"
                :disabled="!row.orderNo"
                @click="openOrderDetail(row)"
              >
                {{ t("admin.orders.actions.details") }}
              </el-button>
              <el-button
                link
                type="primary"
                size="small"
                :disabled="!row.orderNo"
                @click="openOperationLogs(row)"
              >
                {{ t("admin.orders.actions.operationLogs") }}
              </el-button>
              <el-button
                link
                type="primary"
                size="small"
                v-if="canAction('btn:/admin/orders:copy')"
                :loading="copyingOrderId === row.id"
                @click="copySupplierInfo(row)"
              >
                {{ t("admin.orders.actions.copySupplier") }}
              </el-button>
              <el-button
                v-if="canAction('btn:/admin/orders:refund') && isStripeRefundAllowed(row)"
                link
                type="danger"
                size="small"
                :loading="refundingOrderId === row.orderId"
                @click="handleStripeRefund(row)"
              >
                {{ t("admin.orders.actions.stripeRefund") }}
              </el-button>
            </div>
          </template>
        </el-table-column>
      </el-table>

      <div v-if="selectedRows.length" class="bulk-bar">
        <span class="bulk-bar__count">
          {{ t("admin.orders.bulk.selected", { count: selectedRows.length }) }}
        </span>
        <span class="bulk-bar__label">
          {{ t("admin.orders.bulk.label") }}
        </span>
        <div class="bulk-bar__actions">
          <el-button v-if="canAction('btn:/admin/orders:assign')" type="primary" plain @click="openBulkAssignDialog">
            {{ t("admin.orders.actions.bulkAssignSupplier") }}
          </el-button>
          <el-button
            v-if="canAction('btn:/admin/orders:complete')"
            type="success"
            plain
            :loading="bulkCompleting"
            @click="handleBulkMarkCompleted"
          >
            {{ t("admin.orders.actions.markCompleted") }}
          </el-button>
          <el-button v-if="canAction('btn:/admin/orders:export')" :loading="exportLoading" @click="handleExportSelected">
            {{ t("admin.orders.actions.exportSelected") }}
          </el-button>
        </div>
      </div>

      <div class="pager">
        <el-pagination
          v-model:current-page="query.pageNum"
          v-model:page-size="query.pageSize"
          layout="prev, pager, next, jumper, ->, total, sizes"
          :total="total"
          :page-sizes="[10, 20, 50, 100]"
          @current-change="onPageChange"
          @size-change="onSizeChange"
        />
      </div>
    </el-card>

    <el-drawer
      v-model="detailDrawerVisible"
      :class="{ 'orders-h5-detail': isOrdersH5 }"
      :title="t('admin.orders.dialog.detailTitle')"
      :with-header="!isOrdersH5"
      direction="rtl"
      :z-index="isOrdersH5 ? 2100 : undefined"
      :size="isOrdersH5 ? '100%' : 'min(980px, 100%)'"
      @closed="closeOrderDetail"
    >
      <button
        v-if="isOrdersH5"
        type="button"
        class="h5-nav"
        @click="detailDrawerVisible = false"
      >
        <span aria-hidden="true">‹</span>
        {{ t("admin.orders.actions.back") }}
      </button>
      <el-skeleton v-if="detailLoading" :rows="12" animated />
      <div v-else-if="detailRow" class="order-detail">
        <section v-if="detailRow.attentionEvents.length" class="order-attention-events">
          <strong>{{ t("admin.orders.detail.attentionEvents") }}</strong>
          <p
            v-for="event in detailRow.attentionEvents"
            :key="event.eventId || `${event.kind}-${event.createdAt}`"
          >
            <em>{{ attentionEventLabel(event) }}</em>
            <span v-if="event.createdAt">{{ formatDateTime(event.createdAt) }}</span>
          </p>
        </section>
        <header class="order-detail__hero">
          <div>
            <div class="order-detail__eyebrow">
              {{ t("admin.orders.detail.orderId") }}
            </div>
            <h2 class="order-detail__title">
              #{{ displayValue(detailRow.orderNo) }}
              <span
                v-for="tag in detailRow.tags"
                :key="tag.code"
                class="order-list-tag"
                :class="`order-list-tag--${tag.code}`"
              >
                {{ tag.name }}
              </span>
            </h2>
            <p class="order-detail__booked-at">
              {{ t("admin.orders.detail.bookedAt") }}:
              {{ formatDateTime(detailRow.createdAt) }}
            </p>
            <p v-if="orderSourceLabel(detailRow.orderSource)" class="order-detail__booked-at">
              {{ t("admin.orders.detail.source") }}:
              {{ orderSourceLabel(detailRow.orderSource) }}
            </p>
          </div>
          <div class="order-detail__amount">
            <span>{{ t("admin.orders.detail.totalAmount") }}</span>
            <strong>{{ displayValue(detailRow.amountText) }}</strong>
          </div>
        </header>

        <div class="order-detail__toolbar">
          <el-button
            v-if="detailRow && canRecommendSupplier(detailRow)"
            type="primary"
            plain
            @click="openRecommendDialog(detailRow)"
          >
            {{ t("admin.orders.actions.recommendSupplier") }}
          </el-button>
          <el-button v-if="canAction('btn:/admin/orders:edit')" type="primary" @click="openDetailEdit">
            <span aria-hidden="true">✎</span>
            {{ t("admin.orders.detail.editOrder") }}
          </el-button>
          <el-button
            plain
            :disabled="!detailRow.orderNo"
            @click="openOperationLogs(detailRow)"
          >
            {{ t("admin.orders.actions.operationLogs") }}
          </el-button>
          <el-button
            v-if="canAction('btn:/admin/orders:invoice') && !isOrdersH5"
            type="primary"
            plain
            :disabled="!detailRow.receiptUrl"
            @click="openReceipt"
          >
            {{ t("admin.orders.detail.generateInvoice") }}
          </el-button>
          <el-button
            v-if="canAction('btn:/admin/orders:refund') && isStripeRefundAllowed(detailRow)"
            type="danger"
            plain
            :loading="refundingOrderId === detailRow.orderId"
            @click="handleStripeRefund(detailRow)"
          >
            {{ t("admin.orders.actions.stripeRefund") }}
          </el-button>
          <el-button v-if="!isOrdersH5" @click="printOrderDetail">
            {{ t("admin.orders.detail.print") }}
          </el-button>
          <el-button
            v-if="canAction('btn:/admin/orders:notify') && !isOrdersH5"
            circle
            :title="t('admin.orders.detail.notifyCustomer')"
            @click="notifyCustomer"
          >
            <span aria-hidden="true">✉</span>
          </el-button>
        </div>

        <section class="order-detail__status-bar">
          <strong>{{ t("admin.orders.detail.statusControl") }}</strong>
          <div class="order-detail__tags">
            <span class="payment-status-cell">
              <el-tag :type="paymentStatusTag(detailRow.paymentStatusCode)" round>
                {{ detailRow.paymentStatusText }}
              </el-tag>
              <small v-if="showsNoRefundNote(detailRow)">{{ t("admin.orders.table.noRefund") }}</small>
            </span>
            <el-select
              v-if="isOrdersH5"
              class="h5-status-select"
              :model-value="detailRow.orderStatusCode"
              :disabled="!canAction('btn:/admin/orders:status') || !detailRow.orderId || updatingStatusOrderId !== null || fulfilmentAvailabilityOrderId !== null"
              :loading="updatingStatusOrderId === detailRow.id"
              @change="(value: number) => handleOrderStatusChange(detailRow, value)"
            >
              <el-option
                v-for="item in orderStatusOptions"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              />
            </el-select>
            <el-tag v-else :type="orderStatusTag(detailRow.orderStatusCode)" round>
              {{ detailRow.orderStatusText }}
            </el-tag>
            <el-tag v-if="detailRow.packageAppointmentStatus" type="warning" round>
              {{ detailRow.packageAppointmentStatus }}
            </el-tag>
            <el-tag v-if="detailRow.packageVisitText" type="info" round>
              {{ detailRow.packageVisitText }}
            </el-tag>
            <el-tooltip
              v-if="detailRow.acceptStatusText"
              :content="detailRow.acceptStatusDesc || detailRow.acceptStatusText"
              placement="top"
            >
              <el-tag type="info" round>{{ detailRow.acceptStatusText }}</el-tag>
            </el-tooltip>
            <el-tag v-if="isFulfilmentUnavailable(detailRow)" type="danger" round>
              {{ t("admin.orders.fulfilmentAvailability.unavailable") }}
            </el-tag>
            <el-button
              v-if="canChangeFulfilmentAvailability(detailRow)"
              :type="isFulfilmentUnavailable(detailRow) ? 'primary' : 'danger'"
              size="small"
              plain
              :disabled="fulfilmentAvailabilityOrderId !== null || updatingStatusOrderId !== null"
              :loading="fulfilmentAvailabilityOrderId === detailRow.orderId"
              @click="handleFulfilmentAvailabilityChange(detailRow)"
            >
              {{
                t(isFulfilmentUnavailable(detailRow)
                  ? "admin.orders.fulfilmentAvailability.restore"
                  : "admin.orders.fulfilmentAvailability.mark")
              }}
            </el-button>
          </div>
        </section>

        <PackageVisitCounts v-if="detailRow.packageOrder" :view="detailRow.packageView" />
        <section
          v-if="detailRow.fulfillments.length"
          class="order-detail__panel order-fulfillments"
        >
          <h3>{{ t("admin.orders.detail.fulfillments") }}</h3>
          <article
            v-for="visit in detailRow.fulfillments"
            :key="visit.key"
            class="order-fulfillments__card"
          >
            <header>
              <strong>{{ visit.title }}</strong>
              <el-tag :type="visit.cancelled ? 'info' : visit.completed ? 'success' : 'warning'" effect="plain">
                {{ visit.statusText }}
              </el-tag>
            </header>
            <p v-if="visit.scheduleText">
              <span>{{ t("admin.orders.detail.visitTime") }}</span>{{ visit.scheduleText }}
            </p>
            <p v-if="visit.addressText">
              <span>{{ t("admin.orders.detail.visitAddress") }}</span>{{ visit.addressText }}
            </p>
            <div v-if="visit.suppliers.length" class="order-fulfillments__suppliers">
              <span
                v-for="supplier in visit.suppliers"
                :key="`${visit.key}-${supplier.id}`"
              >
                {{ fulfillmentSupplierLabel(detailRow, supplier) }}
                <el-tag :type="supplierProgressTag(supplier.serviceStatus)" effect="light" size="small">
                  {{ supplierProgressLabel(supplier) }}
                </el-tag>
              </span>
            </div>
            <p v-else-if="visit.supplierName">
              <span>{{ t("admin.orders.table.supplierName") }}</span>{{ fulfillmentSupplierLabel(detailRow, { supplierName: visit.supplierName }) }}
            </p>
            <p v-if="visit.arriveRemark">
              <span>{{ t("admin.orders.serviceProgress.arriveNote") }}</span>{{ visit.arriveRemark }}
            </p>
            <div v-if="visitArrivalPhotos(visit).length" class="service-progress__photos">
              <span>{{ t("admin.orders.serviceProgress.arrivePhotos") }}</span>
              <el-image
                v-for="url in visitArrivalPhotos(visit)"
                :key="`${visit.key}-arrive-${url}`"
                :src="url"
                :preview-src-list="visitArrivalPhotos(visit)"
                fit="cover"
              />
            </div>
            <template v-if="showVisitCompletionEvidence(detailRow)">
              <CompletionEvidenceGallery
                v-for="supplier in visit.suppliers"
                :key="`evidence-${supplier.id}`"
                :groups="supplier.completionEvidenceGroups"
                :media="supplier.completionEvidenceMedia"
                :legacy-photos="supplier.completePhotos"
                :context="fulfillmentSupplierLabel(detailRow, supplier)"
              />
              <CompletionEvidenceGallery
                v-if="!visit.suppliers.some(hasCompletionEvidence)"
                :groups="visit.completionEvidenceGroups"
                :media="visit.completionEvidenceMedia"
                :legacy-photos="visit.completePhotos"
              />
            </template>
            <div
              v-for="person in staffForVisit(detailRow, visit)"
              :key="person.key"
              class="order-fulfillments__staff"
            >
              <strong>{{ t("admin.orders.detail.assignedStaff") }}</strong>
              <p>
                <span>{{ t("admin.orders.detail.staffName") }}</span>{{ person.name || "—" }}
              </p>
              <p>
                <span>{{ t("admin.orders.detail.staffPhone") }}</span>
                <a v-if="staffPhoneHref(person.phone)" :href="staffPhoneHref(person.phone)">{{ person.phone }}</a>
                <template v-else>—</template>
              </p>
              <p v-if="staffSupplierName(detailRow, person)">
                <span>{{ t("admin.orders.detail.staffSupplier") }}</span>{{ staffSupplierName(detailRow, person) }}
              </p>
            </div>
          </article>
        </section>

        <section
          v-if="looseAssignedStaff(detailRow).length"
          class="order-detail__panel order-fulfillments"
        >
          <h3>{{ t("admin.orders.detail.assignedStaff") }}</h3>
          <article
            v-for="person in looseAssignedStaff(detailRow)"
            :key="person.key"
            class="order-fulfillments__card"
          >
            <p>
              <span>{{ t("admin.orders.detail.staffName") }}</span>{{ person.name || "—" }}
            </p>
            <p>
              <span>{{ t("admin.orders.detail.staffPhone") }}</span>
              <a v-if="staffPhoneHref(person.phone)" :href="staffPhoneHref(person.phone)">{{ person.phone }}</a>
              <template v-else>—</template>
            </p>
            <p v-if="staffSupplierName(detailRow, person)">
              <span>{{ t("admin.orders.detail.staffSupplier") }}</span>{{ staffSupplierName(detailRow, person) }}
            </p>
          </article>
        </section>

        <section v-if="trackedSuppliers(detailRow).length" class="order-detail__panel service-progress">
          <h3>{{ t("admin.orders.serviceProgress.title") }}</h3>
          <article v-for="supplier in trackedSuppliers(detailRow)" :key="supplier.id" class="service-progress__supplier">
            <header>
              <strong>{{ supplierOptionLabel(supplier) || supplier.supplierNo || "—" }}</strong>
              <el-tag :type="supplierProgressTag(supplier.serviceStatus)" effect="light">
                {{ supplierProgressLabel(supplier) }}
              </el-tag>
            </header>
            <p v-if="supplier.arriveRemark"><span>{{ t("admin.orders.serviceProgress.arriveNote") }}</span>{{ supplier.arriveRemark }}</p>
            <div v-if="supplier.arrivePhotos?.length" class="service-progress__photos">
              <span>{{ t("admin.orders.serviceProgress.arrivePhotos") }}</span>
              <el-image
                v-for="url in supplier.arrivePhotos"
                :key="url"
                :src="url"
                :preview-src-list="supplier.arrivePhotos"
                fit="cover"
              />
            </div>
            <p v-if="supplier.completeRemark"><span>{{ t("admin.orders.serviceProgress.completeNote") }}</span>{{ supplier.completeRemark }}</p>
            <CompletionEvidenceGallery
              v-if="!detailRow.packageOrder || !detailRow.fulfillments.some(visitHasCompletionEvidence)"
              :groups="supplier.completionEvidenceGroups"
              :media="supplier.completionEvidenceMedia"
              :legacy-photos="supplier.completePhotos"
            />
          </article>
        </section>

        <div v-if="isOrdersH5" class="h5-actions">
          <button v-if="canAction('btn:/admin/orders:remark')" type="button" @click="openRemarkDialog(detailRow)">
            {{ t("admin.orders.actions.remark") }}
          </button>
          <button
            v-if="canAction('btn:/admin/orders:copy')"
            type="button"
            :disabled="copyingOrderId === detailRow.id"
            @click="copySupplierInfo(detailRow)"
          >
            {{ t("admin.orders.actions.copySupplier") }}
          </button>
          <button
            v-if="detailRow.rescheduleChanges.length"
            type="button"
            @click="openRescheduleHistory(detailRow)"
          >
            {{ t("admin.orders.actions.viewReschedule") }}
            {{ detailRow.rescheduleChanges.length }}
          </button>
        </div>

        <section v-if="isOrdersH5" class="h5-supplier">
          <div class="h5-supplier__copy">
            <small>{{ t("admin.orders.table.supplierName") }}</small>
            <strong>
              {{
                orderSupplierHint(detailRow) === "-"
                  ? t("admin.orders.supplierView.unassigned")
                  : orderSupplierHint(detailRow)
              }}
            </strong>
          </div>
          <div class="h5-supplier__actions">
            <button
              v-if="canRecommendSupplier(detailRow)"
              type="button"
              class="h5-supplier__btn"
              @click="openRecommendDialog(detailRow)"
            >
              {{ t("admin.orders.actions.recommendSupplier") }}
            </button>
            <button
              v-if="canAction('btn:/admin/orders:assign') && !isSupplierReadOnly(detailRow) && !hasAssignedSupplier(detailRow)"
              type="button"
              class="h5-supplier__btn"
              @click="openAssignDialog(detailRow)"
            >
              {{ t("admin.orders.actions.assignSupplier") }}
            </button>
            <button
              v-if="canAction('btn:/admin/orders:assign') && !isSupplierReadOnly(detailRow) && hasAssignedSupplier(detailRow)"
              type="button"
              class="h5-supplier__btn"
              @click="openAssignDialog(detailRow)"
            >
              {{ t("admin.orders.actions.assigned") }}
            </button>
            <button
              v-if="isSupplierReadOnly(detailRow)"
              type="button"
              class="h5-supplier__btn h5-supplier__btn--ghost"
              @click="openSupplierView(detailRow)"
            >
              {{ t("admin.orders.actions.viewSupplier") }}
            </button>
          </div>
        </section>

        <div class="order-detail__columns">
          <div class="order-detail__stack">
            <section class="order-detail__panel">
              <h3>{{ t("admin.orders.detail.serviceBooked") }}</h3>
              <div class="order-detail__service-heading">
                <strong>{{ displayValue(detailRow.productName) }}</strong>
                <strong>{{ displayValue(detailRow.serviceAmountText) }}</strong>
              </div>
              <dl class="order-detail__list">
                <div>
                  <dt>{{ t("admin.orders.table.specDesc") }}</dt>
                  <dd>{{ displayValue(detailRow.specDescText) }}</dd>
                </div>
                <div v-if="detailRow.specRemarkText !== '-'">
                  <dt>{{ t("admin.orders.table.specRemark") }}</dt>
                  <dd>{{ displayValue(detailRow.specRemarkText) }}</dd>
                </div>
                <div>
                  <dt>{{ t("admin.orders.table.attachDetails") }}</dt>
                  <dd>{{ displayValue(detailRow.attachDetailsText) }}</dd>
                </div>
                <div v-if="materialHourStaffCount(detailRow) != null">
                  <dt>{{ t("admin.orders.detail.staffCount") }}</dt>
                  <dd>{{ materialHourStaffCount(detailRow) }}</dd>
                </div>
                <div v-if="materialHourServiceHours(detailRow) != null">
                  <dt>{{ t("admin.orders.detail.serviceHours") }}</dt>
                  <dd>{{ formatOrderHours(materialHourServiceHours(detailRow)) }}</dd>
                </div>
              </dl>
              <div class="order-detail__schedule">
                <span>{{ t("admin.orders.detail.scheduledAt") }}</span>
                <strong>{{ displayValue(detailRow.serviceTime) }}</strong>
              </div>
            </section>

            <section class="order-detail__panel">
              <h3>{{ t("admin.orders.detail.financialSummary") }}</h3>
              <div
                v-if="detailRow.lineItems.length"
                class="order-detail__line-items"
              >
                <div
                  v-for="(lineItem, index) in detailRow.lineItems"
                  :key="`${lineItem.lineType}-${lineItem.name}-${index}`"
                  class="order-detail__line-item"
                >
                  <div class="order-detail__line-item-main">
                    <strong>{{ displayValue(lineItem.name) }}</strong>
                    <span v-if="lineItem.sourceText" :class="{ 'is-addon': lineItem.addon }">{{
                      lineItem.sourceText
                    }}</span>
                    <span v-if="lineItem.lineType">{{
                      lineItem.lineType
                    }}</span>
                    <small v-if="lineItem.addonPaymentId">{{
                      t("admin.orders.detail.addonPayment", { id: lineItem.addonPaymentId })
                    }}</small>
                  </div>
                  <div class="order-detail__line-item-amount">
                    <strong>{{ lineItem.amountWithTaxText }}</strong>
                    <small>
                      {{ t("admin.orders.detail.quantity") }}:
                      {{ lineItem.quantity ?? "-" }}
                      · {{ t("admin.orders.detail.beforeTax") }}:
                      {{ lineItem.amountWithoutTaxText }}
                      · {{ t("admin.orders.detail.lineTax") }}:
                      {{ lineItem.taxAmountText }}
                    </small>
                  </div>
                </div>
              </div>
              <section v-if="detailRow.campaign" class="order-price-card">
                <header class="order-price-card__head">
                  <div>
                    <h4>{{ t("admin.orders.detail.campaign") }}</h4>
                    <p>
                      <b>{{ detailRow.campaign.name }}</b>
                    </p>
                    <small v-if="detailRow.campaign.offer">{{ detailRow.campaign.offer }}</small>
                  </div>
                  <em v-if="detailRow.campaign.status">{{ detailRow.campaign.status }}</em>
                </header>
                <table class="order-price-card__table">
                  <thead>
                    <tr>
                      <th>{{ t("admin.orders.detail.priceItem") }}</th>
                      <th>{{ t("admin.orders.detail.catalogPrice") }}</th>
                      <th>{{ t("admin.orders.detail.campaignPrice") }}</th>
                      <th>{{ t("admin.orders.detail.campaignDiscount") }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>
                        <b>{{ t("admin.orders.detail.lineSku") }}</b>
                        <small v-if="detailRow.campaign.quantity">× {{ detailRow.campaign.quantity }}</small>
                      </td>
                      <td>
                        <b>{{ detailRow.campaign.catalogInclText }}</b>
                        <small>{{ t("admin.orders.detail.exclTax") }} {{ detailRow.campaign.catalogText }}</small>
                      </td>
                      <td>
                        <b>{{ detailRow.campaign.campaignInclText }}</b>
                        <small>{{ t("admin.orders.detail.exclTax") }} {{ detailRow.campaign.campaignText }}</small>
                      </td>
                      <td class="is-save">
                        − {{ detailRow.campaign.discountInclText }}
                        <small>{{ t("admin.orders.detail.exclTax") }} {{ detailRow.campaign.discountText }}</small>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </section>
              <section v-if="detailRow.marketing" class="order-price-card">
                <header class="order-price-card__head">
                  <div>
                    <h4>{{ t("admin.orders.detail.priceLines") }}</h4>
                    <p>
                      <b>{{ detailRow.marketing.code }}</b>
                      <span v-if="detailRow.marketing.name">{{ detailRow.marketing.name }}</span>
                    </p>
                    <small v-if="detailRow.marketing.offer">{{ detailRow.marketing.offer }}</small>
                  </div>
                  <em v-if="detailRow.marketing.status">{{ detailRow.marketing.status }}</em>
                </header>
                <table class="order-price-card__table">
                  <thead>
                    <tr>
                      <th>{{ t("admin.orders.detail.priceItem") }}</th>
                      <th>{{ t("admin.orders.detail.originalPrice") }}</th>
                      <th>{{ t("admin.orders.detail.discountedPrice") }}</th>
                      <th>{{ t("admin.orders.detail.couponDiscount") }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="line in detailRow.marketing.lines" :key="line.key">
                      <td>
                        <b>{{ line.name }}</b>
                        <small>{{ line.kind }}<template v-if="line.quantity"> · × {{ line.quantity }}</template></small>
                        <small v-if="line.catalogText">{{ t("admin.orders.detail.catalogOriginal") }} {{ line.catalogText }}</small>
                      </td>
                      <td>
                        <b>{{ line.originalText }}</b>
                        <small>{{ t("admin.orders.detail.exclTax") }} {{ line.originalExclText }}</small>
                      </td>
                      <td>
                        <b>{{ line.discountedText }}</b>
                        <small>{{ t("admin.orders.detail.exclTax") }} {{ line.discountedExclText }}</small>
                      </td>
                      <td class="is-save">− {{ line.discountText }}</td>
                    </tr>
                  </tbody>
                  <tfoot>
                    <tr>
                      <th>{{ t("admin.orders.detail.priceTotal") }}</th>
                      <td>
                        <b>{{ detailRow.marketing.beforeText }}</b>
                        <small>{{ t("admin.orders.detail.exclTax") }} {{ detailRow.marketing.saleText }}</small>
                      </td>
                      <td>
                        <b>{{ detailRow.marketing.payableTotalText }}</b>
                        <small>{{ t("admin.orders.detail.exclTax") }} {{ detailRow.marketing.payableText }}</small>
                      </td>
                      <td class="is-save">− {{ detailRow.marketing.discountText }}</td>
                    </tr>
                  </tfoot>
                </table>
                <div class="order-price-card__shares">
                  <article>
                    <span>{{ t("admin.orders.detail.platformShare") }}</span>
                    <strong>{{ detailRow.marketing.platformRatioText }}</strong>
                    <b>{{ detailRow.marketing.platformAmountText }}</b>
                  </article>
                  <article>
                    <span>{{ t("admin.orders.detail.supplierShare") }}</span>
                    <strong>{{ detailRow.marketing.supplierRatioText }}</strong>
                    <b>{{ detailRow.marketing.supplierAmountText }}</b>
                  </article>
                </div>
              </section>
              <div class="order-detail__summary-row">
                <span>{{ t("admin.orders.detail.subtotal") }}</span>
                <strong>{{ displayValue(detailRow.subtotalText) }}</strong>
              </div>
              <div class="order-detail__summary-row">
                <span>{{ t("admin.orders.detail.tax") }}</span>
                <strong>{{ displayValue(detailRow.taxText) }}</strong>
              </div>
              <div
                class="order-detail__summary-row order-detail__summary-row--total"
              >
                <span>{{ t("admin.orders.detail.totalAmount") }}</span>
                <strong>{{ displayValue(detailRow.amountText) }}</strong>
              </div>
            </section>
          </div>

          <div class="order-detail__stack">
            <section class="order-detail__panel">
              <div class="order-detail__panel-title">
                <h3>{{ t("admin.orders.detail.bookingNotes") }}</h3>
                <el-button v-if="canAction('btn:/admin/orders:edit')" link type="primary" @click="openDetailEdit"
                  >✎</el-button
                >
              </div>
              <div class="order-detail__note">
                {{ displayValue(detailRow.customerRemark) }}
              </div>
            </section>
            <section v-if="detailRow.additionalNotes" class="order-detail__panel">
              <div class="order-detail__panel-title">
                <h3>{{ t("admin.orders.detail.additionalNotes") }}</h3>
              </div>
              <div class="order-detail__note">
                {{ detailRow.additionalNotes }}
              </div>
            </section>

            <section class="order-detail__panel">
              <div class="order-detail__panel-title">
                <h3>{{ t("admin.orders.detail.internalRemark") }}</h3>
                <el-button
                  v-if="canAction('btn:/admin/orders:remark')"
                  link
                  type="primary"
                  @click="openRemarkDialog(detailRow)"
                  >✎</el-button
                >
              </div>
              <div class="order-detail__note">
                {{ displayValue(detailRow.adminRemark) }}
              </div>
            </section>

            <section class="order-detail__panel">
              <div class="order-detail__panel-title">
                <h3>{{ t("admin.orders.detail.customerDetails") }}</h3>
                <el-button v-if="canAction('btn:/admin/orders:edit')" link type="primary" @click="openDetailEdit"
                  >✎</el-button
                >
              </div>
              <dl class="order-detail__list order-detail__list--customer">
                <div>
                  <dt>{{ t("admin.orders.detail.customerName") }}</dt>
                  <dd>{{ displayValue(detailRow.customerName) }}</dd>
                </div>
                <div>
                  <dt>{{ t("admin.orders.table.userPhone") }}</dt>
                  <dd>{{ displayValue(detailRow.userPhone) }}</dd>
                </div>
                <div>
                  <dt>{{ t("admin.orders.table.contactPhone") }}</dt>
                  <dd>{{ displayValue(detailRow.contactPhone) }}</dd>
                </div>
                <div>
                  <dt>{{ t("admin.orders.detail.accountEmail") }}</dt>
                  <dd>
                    {{
                      displayValue(
                        detailRow.userEmail || detailRow.customerEmail,
                      )
                    }}
                  </dd>
                </div>
                <div>
                  <dt>{{ t("admin.orders.detail.contactEmail") }}</dt>
                  <dd>{{ displayValue(detailRow.contactEmail) }}</dd>
                </div>
                <div>
                  <dt>{{ t("admin.orders.table.serviceAddress") }}</dt>
                  <dd>{{ displayValue(detailRow.serviceAddress) }}</dd>
                </div>
                <div>
                  <dt>{{ t("admin.orders.table.building") }}</dt>
                  <dd>{{ displayValue(detailRow.building) }}</dd>
                </div>
                <div>
                  <dt>{{ t("admin.orders.table.roomNo") }}</dt>
                  <dd>{{ displayValue(detailRow.roomNo) }}</dd>
                </div>
                <div>
                  <dt>{{ t("admin.orders.table.community") }}</dt>
                  <dd>{{ displayValue(detailRow.community) }}</dd>
                </div>
                <div>
                  <dt>{{ t("admin.orders.table.supplierName") }}</dt>
                  <dd>{{ displayValue(orderSupplierHint(detailRow)) }}</dd>
                </div>
              </dl>
            </section>
          </div>
        </div>

        <section
          v-if="
            isCustomerCancelled(detailRow) &&
            (cancellationReasonText(detailRow) ||
              cancellationRemarkText(detailRow) ||
              cancellationTimeText(detailRow))
          "
          class="order-detail__panel order-detail__cancellation"
        >
          <h3>{{ t("admin.orders.detail.cancellationDetails") }}</h3>
          <dl class="order-detail__refund-grid">
            <div class="order-detail__refund-reason">
              <dt>{{ t("admin.orders.detail.cancellationReason") }}</dt>
              <dd>{{ displayValue(cancellationReasonText(detailRow)) }}</dd>
            </div>
            <div
              v-if="cancellationRemarkText(detailRow)"
              class="order-detail__refund-reason"
            >
              <dt>{{ t("admin.orders.detail.cancellationReasonRemark") }}</dt>
              <dd>{{ displayValue(cancellationRemarkText(detailRow)) }}</dd>
            </div>
            <div v-if="cancellationTimeText(detailRow)">
              <dt>{{ t("admin.orders.detail.cancelledAt") }}</dt>
              <dd>{{ formatDateTime(cancellationTimeText(detailRow)) }}</dd>
            </div>
          </dl>
        </section>

        <section class="order-detail__panel order-detail__payment">
          <h3>{{ t("admin.orders.detail.paymentDetails") }}</h3>
          <div v-if="detailRow.payments.length" class="order-detail__payments">
            <article
              v-for="(payment, index) in detailRow.payments"
              :key="`${payment.paymentIntentId || payment.addonPaymentId || 'payment'}-${index}`"
              class="order-detail__payment-record"
              :class="{ 'is-addon': payment.addon }"
            >
              <header>
                <div>
                  <strong>{{ displayValue(payment.typeText) }}</strong>
                  <small v-if="payment.addonPaymentLabel">{{ payment.addonPaymentLabel }}</small>
                </div>
                <div class="order-detail__payment-record-amount">
                  <b>{{ payment.amountWithTaxText }}</b>
                  <em :class="{ 'is-paid': payment.statusCode === 1 }">{{ payment.statusText }}</em>
                </div>
              </header>
              <dl>
                <div v-if="payment.amountWithoutTaxText !== '-'">
                  <dt>{{ t("admin.orders.detail.beforeTax") }}</dt>
                  <dd>{{ payment.amountWithoutTaxText }}</dd>
                </div>
                <div v-if="payment.taxAmountText !== '-'">
                  <dt>{{ t("admin.orders.detail.lineTax") }}</dt>
                  <dd>{{ payment.taxAmountText }}</dd>
                </div>
                <div v-if="payment.paidAt">
                  <dt>{{ t("admin.orders.detail.paidAt") }}</dt>
                  <dd>{{ formatDateTime(payment.paidAt) }}</dd>
                </div>
                <div v-if="payment.paymentGateway">
                  <dt>{{ t("admin.orders.detail.paymentGateway") }}</dt>
                  <dd>{{ payment.paymentGateway }}</dd>
                </div>
                <div v-if="payment.paymentMethodDetail">
                  <dt>{{ t("admin.orders.detail.paymentMethodDetail") }}</dt>
                  <dd>{{ payment.paymentMethodDetail }}</dd>
                </div>
                <div v-if="payment.cardLast4">
                  <dt>{{ t("admin.orders.detail.cardLast4") }}</dt>
                  <dd>{{ payment.cardLast4 }}</dd>
                </div>
                <div v-if="payment.paymentIntentId">
                  <dt>{{ t("admin.orders.table.paymentIntentId") }}</dt>
                  <dd>{{ payment.paymentIntentId }}</dd>
                </div>
              </dl>
              <button
                v-if="payment.receiptUrl"
                type="button"
                class="order-detail__receipt"
                @click="openPaymentReceipt(payment.receiptUrl)"
              >
                {{ t("admin.orders.detail.generateInvoice") }}
              </button>
              <ul v-if="payment.attachItems.length" class="order-detail__payment-attaches">
                <li
                  v-for="(item, itemIndex) in payment.attachItems"
                  :key="`${item.name}-${itemIndex}`"
                >
                  <span>{{ displayValue(item.name) }}<em v-if="item.quantity"> × {{ item.quantity }}</em></span>
                  <strong>{{ item.amountWithTaxText }}</strong>
                </li>
              </ul>
            </article>
          </div>
          <dl v-else class="order-detail__payment-grid">
            <div>
              <dt>{{ t("admin.orders.detail.paymentGateway") }}</dt>
              <dd>{{ displayValue(detailRow.paymentGateway) }}</dd>
            </div>
            <div>
              <dt>{{ t("admin.orders.table.paymentStatus") }}</dt>
              <dd class="order-detail__success">
                {{ detailRow.paymentStatusText }}
              </dd>
            </div>
            <div>
              <dt>{{ t("admin.orders.table.paymentIntentId") }}</dt>
              <dd>{{ displayValue(detailRow.paymentIntentId) }}</dd>
            </div>
            <div>
              <dt>{{ t("admin.orders.detail.paidAt") }}</dt>
              <dd>{{ formatDateTime(detailRow.paidAt) }}</dd>
            </div>
            <div>
              <dt>{{ t("admin.orders.detail.paymentMethod") }}</dt>
              <dd>{{ displayValue(detailRow.paymentMethod) }}</dd>
            </div>
            <div>
              <dt>{{ t("admin.orders.detail.paymentMethodDetail") }}</dt>
              <dd>{{ displayValue(detailRow.paymentMethodDetail) }}</dd>
            </div>
            <div>
              <dt>{{ t("admin.orders.detail.cardLast4") }}</dt>
              <dd>{{ displayValue(detailRow.cardLast4) }}</dd>
            </div>
          </dl>
        </section>

        <section
          v-if="detailRow.refundInfo"
          class="order-detail__panel order-detail__refund"
        >
          <h3>{{ t("admin.orders.detail.refundDetails") }}</h3>
          <dl class="order-detail__refund-grid">
            <div class="order-detail__refund-reason">
              <dt>{{ t("admin.orders.detail.refundReason") }}</dt>
              <dd>
                {{
                  displayValue(
                    pickI18nValue(
                      detailRow.refundInfo.refundReasonI18n,
                      detailRow.refundInfo.refundReason,
                    ),
                  )
                }}
              </dd>
            </div>
            <div
              v-if="detailRow.refundInfo.refundReasonRemark"
              class="order-detail__refund-reason"
            >
              <dt>{{ t("admin.orders.detail.refundReasonRemark") }}</dt>
              <dd>
                {{ displayValue(detailRow.refundInfo.refundReasonRemark) }}
              </dd>
            </div>
            <div>
              <dt>{{ t("admin.orders.detail.requestedRefundAmount") }}</dt>
              <dd>
                {{
                  detailRow.refundInfo.requestedRefundAmountText === "-"
                    ? displayValue(detailRow.amountText)
                    : detailRow.refundInfo.requestedRefundAmountText
                }}
              </dd>
            </div>
            <div>
              <dt>{{ t("admin.orders.detail.requestedAt") }}</dt>
              <dd>{{ formatDateTime(detailRow.refundInfo.requestedAt) }}</dd>
            </div>
            <div>
              <dt>{{ t("admin.orders.detail.refundedAmount") }}</dt>
              <dd>
                {{ displayValue(detailRow.refundInfo.refundedAmountText) }}
              </dd>
            </div>
            <div>
              <dt>{{ t("admin.orders.detail.stripeRefundId") }}</dt>
              <dd>{{ displayValue(detailRow.refundInfo.stripeRefundId) }}</dd>
            </div>
            <div>
              <dt>{{ t("admin.orders.detail.refundedAt") }}</dt>
              <dd>{{ formatDateTime(detailRow.refundInfo.refundedAt) }}</dd>
            </div>
            <div class="order-detail__refund-reason">
              <dt>{{ t("admin.orders.detail.rejectReason") }}</dt>
              <dd>{{ displayValue(detailRow.refundInfo.rejectReason) }}</dd>
            </div>
            <div>
              <dt>{{ t("admin.orders.detail.rejectedAt") }}</dt>
              <dd>{{ formatDateTime(detailRow.refundInfo.rejectedAt) }}</dd>
            </div>
          </dl>
        </section>

        <section
          v-if="detailRow.supplierSettlements.length"
          class="order-detail__panel supplier-settlements"
        >
          <h3>{{ t("admin.orders.detail.supplierSettlement") }}</h3>
          <article
            v-for="settlement in detailRow.supplierSettlements"
            :key="settlement.key"
            class="supplier-settlements__supplier"
          >
            <header>
              <strong>{{ settlement.supplierName || "—" }}</strong>
              <small>{{ settlement.supplierMeta }}</small>
            </header>
            <div class="supplier-settlements__totals">
              <div>
                <span>{{ t("admin.orders.detail.settlementService") }}</span>
                <b>{{ settlement.sku.withTax }}</b>
                <small>{{ t("admin.orders.detail.settlementWithoutTax") }} {{ settlement.sku.withoutTax }}</small>
                <small>{{ t("admin.orders.detail.settlementTax") }} {{ settlement.sku.tax }}</small>
              </div>
              <div>
                <span>{{ t("admin.orders.detail.settlementAddon") }}</span>
                <b>{{ settlement.addon.withTax }}</b>
                <small>{{ t("admin.orders.detail.settlementWithoutTax") }} {{ settlement.addon.withoutTax }}</small>
                <small>{{ t("admin.orders.detail.settlementTax") }} {{ settlement.addon.tax }}</small>
              </div>
              <div>
                <span>{{ t("admin.orders.detail.settlementTotal") }}</span>
                <b>{{ settlement.total.withTax }}</b>
                <small>{{ t("admin.orders.detail.settlementWithoutTax") }} {{ settlement.total.withoutTax }}</small>
                <small>{{ t("admin.orders.detail.settlementTax") }} {{ settlement.total.tax }}</small>
              </div>
            </div>
            <h4>{{ t("admin.orders.detail.settlementItems") }}</h4>
            <div
              v-for="item in settlement.items"
              :key="item.key"
              class="supplier-settlements__item"
            >
              <strong>{{ item.lineLabel }}</strong>
              <p v-if="item.quoteModeLabel">
                <span>{{ t("admin.orders.detail.settlementQuoteMode") }}</span>{{ item.quoteModeLabel }}
              </p>
              <p v-if="item.quotePriceText">
                <span>{{ t("admin.orders.detail.settlementQuotePrice") }}</span>{{ item.quotePriceText }}
              </p>
              <p v-if="item.unitPriceText">
                <span>{{ t("admin.orders.detail.settlementUnitPrice") }}</span>{{ item.unitPriceText }}
              </p>
              <p v-if="item.unitPriceWithMaterialText">
                <span>{{ t("admin.orders.detail.settlementUnitWithMaterial") }}</span>{{ item.unitPriceWithMaterialText }}
              </p>
              <p v-if="item.unitPriceWithoutMaterialText">
                <span>{{ t("admin.orders.detail.settlementUnitWithoutMaterial") }}</span>{{ item.unitPriceWithoutMaterialText }}
              </p>
              <p v-if="item.unitRateText">
                <span>{{ t("admin.orders.detail.settlementUnitRate") }}</span>{{ item.unitRateText }}
              </p>
              <p v-if="item.quantity != null">
                <span>{{ t("admin.orders.detail.settlementQuantity") }}</span>{{ item.quantity }}
              </p>
              <p v-if="item.staffCount != null">
                <span>{{ t("admin.orders.detail.settlementStaff") }}</span>{{ item.staffCount }}
              </p>
              <p v-if="item.serviceHours != null">
                <span>{{ t("admin.orders.detail.settlementHours") }}</span>{{ item.serviceHours }}
              </p>
              <p v-if="item.withMaterialText">
                <span>{{ t("admin.orders.detail.settlementMaterial") }}</span>{{ item.withMaterialText }}
              </p>
              <p>
                <span>{{ t("admin.orders.detail.settlementWithTax") }}</span>{{ item.amountWithTaxText }}
              </p>
              <p>
                <span>{{ t("admin.orders.detail.settlementWithoutTax") }}</span>{{ item.amountWithoutTaxText }}
              </p>
              <p>
                <span>{{ t("admin.orders.detail.settlementTax") }}</span>{{ item.taxAmountText }}
              </p>
              <p v-if="item.formula">
                <span>{{ t("admin.orders.detail.settlementFormula") }}</span>{{ item.formula }}
              </p>
            </div>
            <template v-if="settlement.visits.length">
              <h4>{{ t("admin.orders.detail.settlementVisits") }}</h4>
              <div
                v-for="visit in settlement.visits"
                :key="visit.key"
                class="supplier-settlements__visit"
              >
                <header>
                  <strong>{{ visit.title }}</strong>
                  <el-tag v-if="!visit.scheduled" type="info" effect="plain" size="small">
                    {{ t("admin.orders.detail.settlementUnscheduled") }}
                  </el-tag>
                </header>
                <p>
                  <span>{{ t("admin.orders.detail.settlementVisitSku") }}</span>
                  {{ visit.sku.withTax }}
                  <small>{{ t("admin.orders.detail.settlementWithoutTax") }} {{ visit.sku.withoutTax }}</small>
                  <small>{{ t("admin.orders.detail.settlementTax") }} {{ visit.sku.tax }}</small>
                </p>
                <p>
                  <span>{{ t("admin.orders.detail.settlementVisitAddon") }}</span>
                  {{ visit.addon.withTax }}
                  <small>{{ t("admin.orders.detail.settlementWithoutTax") }} {{ visit.addon.withoutTax }}</small>
                  <small>{{ t("admin.orders.detail.settlementTax") }} {{ visit.addon.tax }}</small>
                </p>
                <p>
                  <span>{{ t("admin.orders.detail.settlementVisitTotal") }}</span>
                  {{ visit.total.withTax }}
                  <small>{{ t("admin.orders.detail.settlementWithoutTax") }} {{ visit.total.withoutTax }}</small>
                  <small>{{ t("admin.orders.detail.settlementTax") }} {{ visit.total.tax }}</small>
                </p>
              </div>
            </template>
          </article>
        </section>

      </div>
      <template v-if="!isOrdersH5" #footer>
        <el-button @click="detailDrawerVisible = false">
          {{ t("admin.orders.actions.close") }}
        </el-button>
      </template>
    </el-drawer>

    <el-dialog
      :class="{ 'orders-h5-dialog': isOrdersH5 }"
      v-model="detailEditVisible"
      :title="t('admin.orders.detail.editOrder')"
      class="order-detail-edit-dialog"
      width="min(720px, calc(100vw - 32px))"
      :close-on-click-modal="false"
      :show-close="!detailEditSubmitting"
    >
      <el-form label-position="top">
        <section class="detail-edit-section">
          <h4>{{ t("admin.orders.detail.customerDetails") }}</h4>
          <div class="detail-edit-grid">
            <el-form-item :label="t('admin.orders.detail.firstName')">
              <el-input v-model="detailEditForm.firstName" />
            </el-form-item>
            <el-form-item :label="t('admin.orders.detail.lastName')">
              <el-input v-model="detailEditForm.lastName" />
            </el-form-item>
          </div>
          <el-form-item :label="t('admin.orders.table.contactPhone')">
            <el-input v-model="detailEditForm.phone" />
          </el-form-item>
          <el-form-item :label="t('admin.orders.detail.contactEmail')">
            <el-input v-model="detailEditForm.email" />
          </el-form-item>
        </section>
        <section class="detail-edit-section">
          <h4>{{ t("admin.orders.detail.serviceBooked") }}</h4>
          <el-form-item :label="t('admin.orders.table.serviceAddress')">
            <el-input
              v-model="detailEditForm.serviceAddress"
              type="textarea"
              :rows="2"
            />
          </el-form-item>
          <el-form-item :label="t('admin.orders.table.building')">
            <el-input
              v-model="detailEditForm.building"
              type="textarea"
              :rows="2"
              maxlength="128"
            />
          </el-form-item>
          <div class="detail-edit-grid">
            <el-form-item :label="t('admin.orders.table.roomNo')">
              <el-input v-model="detailEditForm.roomNo" maxlength="128" />
            </el-form-item>
            <el-form-item :label="t('admin.orders.table.community')">
              <el-input v-model="detailEditForm.community" maxlength="128" />
            </el-form-item>
          </div>
          <div class="detail-edit-grid">
            <el-form-item :label="t('admin.orders.detail.serviceDate')">
              <el-date-picker
                v-model="detailEditForm.serviceTime"
                type="date"
                value-format="YYYY-MM-DD"
              />
            </el-form-item>
            <el-form-item :label="t('admin.orders.detail.serviceSlot')">
              <el-select v-model="detailEditForm.timeRange" clearable>
                <el-option
                  v-for="item in serviceTimeRangeOptions"
                  :key="item.value"
                  :label="item.label"
                  :value="item.value"
                />
              </el-select>
            </el-form-item>
          </div>
          <el-form-item :label="t('admin.orders.detail.bookingNotes')">
            <el-input
              v-model="detailEditForm.remark"
              type="textarea"
              :rows="5"
              maxlength="500"
              show-word-limit
            />
          </el-form-item>
        </section>
      </el-form>
      <template #footer>
        <el-button
          :disabled="detailEditSubmitting"
          @click="detailEditVisible = false"
        >
          {{ t("admin.orders.actions.cancel") }}
        </el-button>
        <el-button
          type="primary"
          :loading="detailEditSubmitting"
          @click="submitDetailEdit"
        >
          {{ t("admin.orders.actions.save") }}
        </el-button>
      </template>
    </el-dialog>

    <el-dialog
      :class="{ 'orders-h5-dialog': isOrdersH5 }"
      v-model="refundDialogVisible"
      :title="t('admin.orders.dialog.stripeRefundTitle')"
      :close-on-click-modal="false"
      width="min(560px, calc(100vw - 28px))"
    >
      <el-alert
        :title="t('admin.orders.refund.warning')"
        type="warning"
        :closable="false"
        show-icon
      />
      <el-form class="refund-reason-form" label-position="top">
        <el-form-item :label="t('admin.orders.form.orderNo')">
          <el-input :model-value="refundTarget?.orderNo || ''" disabled />
        </el-form-item>
        <el-form-item :label="t('admin.orders.refund.reason')" required>
          <el-select
            v-model="refundForm.refundReason"
            :loading="refundReasonsLoading"
            :placeholder="t('admin.orders.refund.reasonPlaceholder')"
            style="width: 100%"
          >
            <el-option
              v-for="item in refundReasonOptions"
              :key="item.code"
              :label="refundReasonLabel(item)"
              :value="item.code"
            />
          </el-select>
        </el-form-item>
        <el-form-item
          v-if="selectedRefundReason?.remarkRequired"
          :label="t('admin.orders.refund.reasonRemark')"
          required
        >
          <el-input
            v-model.trim="refundForm.refundReasonRemark"
            type="textarea"
            :rows="4"
            maxlength="500"
            show-word-limit
            :placeholder="t('admin.orders.refund.reasonRemarkPlaceholder')"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button
          :disabled="refundingOrderId !== null"
          @click="refundDialogVisible = false"
        >
          {{ t("admin.orders.actions.cancel") }}
        </el-button>
        <el-button
          type="danger"
          :disabled="refundReasonsLoading || !refundForm.refundReason"
          :loading="refundingOrderId !== null"
          @click="submitStripeRefund"
        >
          {{ t("admin.orders.refund.continue") }}
        </el-button>
      </template>
    </el-dialog>

    <el-dialog
      :class="{ 'orders-h5-dialog': isOrdersH5 }"
      v-model="remarkDialogVisible"
      :title="t('admin.orders.dialog.remarkTitle')"
      :close-on-click-modal="false"
      width="560px"
    >
      <el-form label-width="90px">
        <el-form-item :label="t('admin.orders.form.orderNo')">
          <el-input :model-value="remarkForm.orderNo" disabled />
        </el-form-item>
        <el-form-item :label="t('admin.orders.form.adminRemark')">
          <el-input
            v-model="remarkForm.adminRemark"
            type="textarea"
            :rows="5"
            :placeholder="t('admin.orders.form.adminRemarkPlaceholder')"
            maxlength="1000"
            show-word-limit
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="remarkDialogVisible = false">
          {{ t("admin.orders.actions.cancel") }}
        </el-button>
        <el-button
          type="primary"
          :loading="remarkSubmitting"
          @click="submitRemark"
        >
          {{ t("admin.orders.actions.save") }}
        </el-button>
      </template>
    </el-dialog>

    <el-dialog
      :class="{ 'orders-h5-dialog': isOrdersH5 }"
      v-model="operationLogVisible"
      :title="t('admin.orders.dialog.operationLogsTitle')"
      :width="isOrdersH5 ? '100%' : '640px'"
      @closed="clearOperationLogs"
    >
      <div v-loading="operationLogLoading" class="operation-logs">
        <p class="operation-logs__order">
          {{ t("admin.orders.table.orderNo") }}:
          <strong>{{ operationLogOrderNo || "-" }}</strong>
        </p>
        <p v-if="operationLogFailed" class="operation-logs__empty">
          {{ t("admin.orders.operationLogs.loadFailed") }}
        </p>
        <p v-else-if="!operationLogLoading && !operationLogItems.length" class="operation-logs__empty">
          {{ t("admin.orders.operationLogs.empty") }}
        </p>
        <div v-else-if="operationLogItems.length" class="operation-logs__list">
          <article
            v-for="item in operationLogItems"
            :key="item.id"
            class="operation-logs__item"
          >
            <span class="operation-logs__rail" aria-hidden="true">
              <span class="operation-logs__dot"></span>
            </span>
            <div>
              <div class="operation-logs__head">
                <strong>{{ operationLogTypeText(item) }}</strong>
                <time>{{ item.operateTime || "-" }}</time>
              </div>
              <p class="operation-logs__meta">{{ operationLogOperatorText(item) }}</p>
              <p v-if="operationLogContentText(item)" class="operation-logs__content">
                {{ operationLogContentText(item) }}
              </p>
            </div>
          </article>
        </div>
      </div>
      <template #footer>
        <el-button
          :loading="operationLogPdfLoading"
          :disabled="operationLogLoading || operationLogFailed || !operationLogItems.length"
          @click="downloadOperationLogPdf"
        >
          {{ t("admin.orders.operationLogs.downloadPdf") }}
        </el-button>
        <el-button type="primary" @click="operationLogVisible = false">
          {{ t("admin.orders.actions.close") }}
        </el-button>
      </template>
    </el-dialog>

    <div ref="operationLogSheetRef" class="operation-log-sheet" aria-hidden="true">
      <header class="operation-log-sheet__header">
        <div>
          <p>{{ t("admin.orders.operationLogs.pdfTitle") }}</p>
          <h1>#{{ operationLogOrderNo || "-" }}</h1>
        </div>
        <span>{{ t("admin.orders.operationLogs.generatedAt") }} {{ operationLogGeneratedAt }}</span>
      </header>
      <ol>
        <li v-for="item in operationLogItems" :key="`pdf-${item.id}`">
          <div>
            <strong>{{ operationLogTypeText(item) }}</strong>
            <time>{{ item.operateTime || "-" }}</time>
          </div>
          <p class="operation-log-sheet__meta">{{ operationLogOperatorText(item) }}</p>
          <p v-if="operationLogContentText(item)" class="operation-log-sheet__body">
            {{ operationLogContentText(item) }}
          </p>
        </li>
      </ol>
    </div>

    <el-dialog
      :class="{ 'orders-h5-dialog': isOrdersH5 }"
      v-model="rescheduleDialogVisible"
      :title="t('admin.orders.dialog.rescheduleHistoryTitle')"
      width="560px"
    >
      <div v-if="rescheduleTarget" class="reschedule-history">
        <p class="reschedule-history__order">
          {{ t('admin.orders.table.orderNo') }}:
          <strong>{{ rescheduleTarget.orderNo }}</strong>
        </p>
        <div
          v-for="(change, index) in rescheduleTarget.rescheduleChanges"
          :key="`${rescheduleTarget.id}-history-${index}`"
          class="reschedule-history__item"
        >
          <span class="reschedule-history__index">{{ change.seqNo || index + 1 }}</span>
          <div>
            <strong v-if="change.seqNo">
              {{ t('admin.orders.detail.rescheduleVisit', { seq: change.seqNo }) }}
            </strong>
            <strong v-else>{{ formatRescheduleChangeTime(change) }}</strong>
            <p v-if="change.seqNo">
              {{ change.fromServiceTime || '-' }} → {{ change.toServiceTime || '-' }}
            </p>
            <p v-else>{{ formatRescheduleChangeAddress(change) }}</p>
          </div>
        </div>
      </div>
      <template #footer>
        <el-button type="primary" @click="rescheduleDialogVisible = false">
          {{ t('admin.orders.actions.close') }}
        </el-button>
      </template>
    </el-dialog>

    <el-dialog
      :class="{ 'orders-h5-dialog': isOrdersH5 }"
      :modal-class="isOrdersH5 ? 'orders-h5-dialog-mask' : ''"
      v-model="supplierViewVisible"
      :title="t('admin.orders.actions.viewSupplier')"
      :width="isOrdersH5 ? '100%' : '520px'"
      @close="closeSupplierView"
    >
      <div class="supplier-view" :class="{ 'supplier-view--h5': isOrdersH5 }">
        <p>{{ t("admin.orders.supplierView.readOnly") }}</p>
        <dl v-if="isOrdersH5" class="h5-supplier-view">
          <div>
            <dt>{{ t("admin.orders.table.orderNo") }}</dt>
            <dd>{{ displayValue(supplierViewOrderNo) }}</dd>
          </div>
          <div>
            <dt>{{ t("admin.supplier.table.supplierName") }}</dt>
            <dd>
              {{
                supplierViewInfo.supplierName
                  ? supplierOptionLabel(supplierViewInfo)
                  : t("admin.orders.supplierView.unassigned")
              }}
            </dd>
          </div>
          <div>
            <dt>{{ t("admin.supplier.table.contactInfo") }}</dt>
            <dd>{{ displayValue(supplierViewInfo.contactInfo) }}</dd>
          </div>
        </dl>
        <el-descriptions v-else :column="1" border>
          <el-descriptions-item :label="t('admin.orders.table.orderNo')">
            {{ displayValue(supplierViewOrderNo) }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('admin.supplier.table.supplierName')">
            {{
              supplierViewInfo.supplierName
                ? supplierOptionLabel(supplierViewInfo)
                : t("admin.orders.supplierView.unassigned")
            }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('admin.supplier.table.contactInfo')">
            {{ displayValue(supplierViewInfo.contactInfo) }}
          </el-descriptions-item>
        </el-descriptions>
        <el-skeleton v-if="supplierViewLoading" :rows="2" animated />
        <el-alert
          v-if="supplierViewError"
          :title="supplierViewError"
          type="error"
          :closable="false"
          show-icon
        />
      </div>
      <template #footer>
        <el-button @click="supplierViewVisible = false">
          {{ t("admin.orders.actions.close") }}
        </el-button>
      </template>
    </el-dialog>

    <el-drawer
      v-if="isOrdersH5"
      v-model="assignDialogVisible"
      class="orders-h5-sheet"
      direction="btt"
      size="auto"
      append-to-body
      :z-index="5200"
      :title="assignDialogTitle"
      :close-on-click-modal="false"
      :close-on-press-escape="!assignSubmitting"
      :show-close="!assignSubmitting"
    >
      <div class="h5-assign">
        <p class="h5-assign__order">{{ assignForm.orderNo }}</p>
        <p
          v-if="assignTarget && hasAssignedSupplier(assignTarget)"
          class="h5-assign__current"
        >
          {{ assignTarget ? orderSupplierHint(assignTarget) : supplierOptionLabel(assignSupplierPreview) }}
          <span v-if="assignSupplierPreview.contactInfo">
            {{ assignSupplierPreview.contactInfo }}
          </span>
        </p>
        <div v-if="assignTarget && !bulkAssignMode" class="assign-staff">
          <strong>{{ t("admin.orders.detail.assignedStaff") }}</strong>
          <p v-if="!assignTarget.assignedStaff.length" class="assign-staff__empty">
            {{ t("admin.orders.detail.assignedStaffEmpty") }}
          </p>
          <p v-for="person in assignTarget.assignedStaff" :key="person.key">
            <span>{{ t("admin.orders.detail.staffName") }}</span>{{ person.name || "—" }}
            <span>{{ t("admin.orders.detail.staffPhone") }}</span>
            <a v-if="staffPhoneHref(person.phone)" :href="staffPhoneHref(person.phone)">{{ person.phone }}</a>
            <template v-else>—</template>
            <em v-if="assignStaffVisitTitle(person)">{{ assignStaffVisitTitle(person) }}</em>
          </p>
        </div>
        <el-select
          v-model="assignForm.supplierId"
          @change="assignRequiresSupplierChoice = false; assignFailure = ''"
          filterable
          clearable
          remote
          :remote-method="loadSupplierOptions"
          :disabled="assignSubmitting"
          :loading="supplierLoading"
          :placeholder="assignSupplierPlaceholder"
          popper-class="orders-h5-select"
          style="width: 100%"
        >
          <el-option
            v-for="item in visibleSupplierOptions"
            :key="item.id"
            :label="supplierOptionLabel(item)"
            :value="item.id"
          />
        </el-select>
        <p v-if="assignRequiresSupplierChoice" class="h5-assign__hint">
          {{ t("admin.orders.form.singleSupplierRequired") }}
          <el-button link type="primary" @click="clearLegacySupplierAssignment">{{ t("admin.orders.form.clearExistingSuppliers") }}</el-button>
        </p>
        <p class="h5-assign__hint">{{ t("admin.orders.form.assignHint") }}</p>
        <p v-if="assignIncludesPackage" class="package-assign-warning">
          {{ t("admin.orders.dialog.recommendPackageVisit") }}
        </p>
        <p v-if="assignFailure" class="h5-assign__error" role="alert">{{ assignFailure }}</p>
        <div class="h5-assign__footer">
          <button type="button" :disabled="assignSubmitting" @click="assignDialogVisible = false">
            {{ t("admin.orders.actions.cancel") }}
          </button>
          <button
            type="button"
            :disabled="assignSubmitting || assignRequiresSupplierChoice"
            @click="submitSupplierAssignment"
          >
            {{ t("admin.orders.actions.save") }}
          </button>
        </div>
      </div>
    </el-drawer>

    <el-dialog
      v-if="!isOrdersH5"
      v-model="assignDialogVisible"
      :title="t('admin.orders.dialog.assignSupplierTitle')"
      :close-on-click-modal="false"
      :close-on-press-escape="!assignSubmitting"
      :show-close="!assignSubmitting"
      width="520px"
    >
      <el-form label-width="118px">
        <el-form-item :label="t('admin.orders.form.orderNo')">
          <el-input
            :model-value="
              bulkAssignMode
                ? t('admin.orders.bulk.ordersSelected', {
                    count: bulkAssignTargets.length,
                  })
                : assignForm.orderNo
            "
            disabled
          />
        </el-form-item>
        <el-form-item
          v-if="assignTarget && !bulkAssignMode"
          :label="t('admin.orders.detail.assignedStaff')"
        >
          <div class="assign-staff">
            <p v-if="!assignTarget.assignedStaff.length" class="assign-staff__empty">
              {{ t("admin.orders.detail.assignedStaffEmpty") }}
            </p>
            <p v-for="person in assignTarget.assignedStaff" :key="person.key">
              <span>{{ t("admin.orders.detail.staffName") }}</span>{{ person.name || "—" }}
              <span>{{ t("admin.orders.detail.staffPhone") }}</span>
              <a v-if="staffPhoneHref(person.phone)" :href="staffPhoneHref(person.phone)">{{ person.phone }}</a>
              <template v-else>—</template>
              <em v-if="assignStaffVisitTitle(person)">{{ assignStaffVisitTitle(person) }}</em>
            </p>
          </div>
        </el-form-item>
        <el-form-item :label="t('admin.orders.form.supplier')">
          <el-select
            v-model="assignForm.supplierId"
            @change="assignRequiresSupplierChoice = false; assignFailure = ''"
            filterable
            remote
            clearable
            :disabled="assignSubmitting"
            :remote-method="loadSupplierOptions"
            :loading="supplierLoading"
            :placeholder="assignSupplierPlaceholder"
            style="width: 100%"
          >
            <el-option
              v-for="item in visibleSupplierOptions"
              :key="item.id"
              :label="supplierOptionLabel(item)"
              :value="item.id"
            />
          </el-select>
          <p v-if="assignRequiresSupplierChoice" class="assign-hint">
            {{ t("admin.orders.form.singleSupplierRequired") }}
            <el-button link type="primary" @click="clearLegacySupplierAssignment">{{ t("admin.orders.form.clearExistingSuppliers") }}</el-button>
          </p>
          <p class="assign-hint">{{ t("admin.orders.form.assignHint") }}</p>
          <p v-if="assignIncludesPackage" class="package-assign-warning">
            {{ t("admin.orders.dialog.recommendPackageVisit") }}
          </p>
          <p v-if="assignFailure" class="assign-hint assign-hint--error" role="alert">{{ assignFailure }}</p>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button :disabled="assignSubmitting" @click="assignDialogVisible = false">
          {{ t("admin.orders.actions.cancel") }}
        </el-button>
        <el-button
          type="primary"
          :loading="assignSubmitting"
          :disabled="assignRequiresSupplierChoice"
          @click="submitSupplierAssignment"
        >
          {{ t("admin.orders.actions.save") }}
        </el-button>
      </template>
    </el-dialog>

    <el-dialog
      v-model="recommendVisible"
      :title="t('admin.orders.dialog.recommendSupplierTitle')"
      :close-on-click-modal="false"
      :close-on-press-escape="!recommendSubmitting"
      :show-close="!recommendSubmitting"
      width="min(960px, calc(100vw - 32px))"
    >
      <p class="recommend-hint">
        {{ recommendOrderNo || "-" }}
        ·
        {{ t("admin.orders.dialog.recommendHint") }}
      </p>
      <p v-if="recommendPackageOrder" class="package-assign-warning">
        {{ t("admin.orders.dialog.recommendPackageVisit") }}
      </p>
      <el-form v-else-if="recommendVisits.length > 1" label-width="118px">
        <el-form-item :label="t('admin.orders.dialog.recommendVisit')">
          <el-select v-model="recommendFulfillmentId" style="width: 100%">
            <el-option
              v-for="visit in recommendVisits"
              :key="visit.id || visit.key"
              :label="visit.title || String(visit.id)"
              :value="visit.id"
            />
          </el-select>
        </el-form-item>
      </el-form>
      <el-table
        v-if="recommendLoading || recommendSuppliers.length"
        v-loading="recommendLoading"
        :data="recommendSuppliers"
        row-key="supplierId"
        highlight-current-row
        @row-click="selectRecommendSupplier"
      >
        <el-table-column width="48">
          <template #default="{ row }">
            <el-radio
              :model-value="recommendSupplierId"
              :value="row.supplierId"
              @click.stop="selectRecommendSupplier(row)"
            />
          </template>
        </el-table-column>
        <el-table-column :label="t('admin.orders.table.supplier')" min-width="180">
          <template #default="{ row }">
            <div>{{ row.supplierName || "-" }}</div>
            <div class="recommend-sub">
              {{ [recommendSupplierType(row), row.supplierNo].filter(Boolean).join(" · ") || "-" }}
            </div>
          </template>
        </el-table-column>
        <el-table-column :label="t('admin.orders.dialog.recommendSkuSettlement')" min-width="120">
          <template #default="{ row }">
            <div>{{ formatMoneyText(row.skuSettlementPrice) }}</div>
            <div class="recommend-sub">
              {{ t("admin.orders.dialog.recommendSkuProfit") }}
              {{ formatProfitRate(row.skuProfitRate) }}
            </div>
          </template>
        </el-table-column>
        <el-table-column :label="t('admin.orders.dialog.recommendAddonSettlement')" min-width="130">
          <template #default="{ row }">
            <div>{{ formatMoneyText(row.addonSettlementPrice) }}</div>
            <div class="recommend-sub">
              {{ t("admin.orders.dialog.recommendAddonProfit") }}
              {{ formatProfitRate(row.addonProfitRate) }}
            </div>
          </template>
        </el-table-column>
        <el-table-column :label="t('admin.orders.dialog.recommendTotalSettlement')" min-width="120">
          <template #default="{ row }">
            {{ formatMoneyText(row.totalSettlementPrice) }}
          </template>
        </el-table-column>
        <el-table-column :label="t('admin.orders.dialog.recommendTotalProfit')" min-width="110">
          <template #default="{ row }">
            {{ formatProfitRate(row.totalProfitRate) }}
          </template>
        </el-table-column>
      </el-table>
      <p v-if="!recommendLoading && !recommendSuppliers.length" class="recommend-empty">
        {{ t("admin.orders.dialog.recommendEmpty") }}
      </p>
      <p v-if="assignFailure" class="assign-hint assign-hint--error" role="alert">{{ assignFailure }}</p>
      <template #footer>
        <el-button :disabled="recommendSubmitting" @click="recommendVisible = false">
          {{ t("admin.orders.actions.cancel") }}
        </el-button>
        <el-button
          type="primary"
          :loading="recommendSubmitting"
          :disabled="
            recommendSupplierId == null ||
            !recommendSuppliers.length ||
            (recommendVisits.length > 1 &&
              recommendFulfillmentId == null &&
              !recommendPackageOrder)
          "
          @click="submitRecommendSupplier"
        >
          {{ t("admin.orders.dialog.recommendAssign") }}
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from "vue"
import { ElMessage, ElMessageBox } from "element-plus"
import { useI18n } from "vue-i18n"
import { useRoute, useRouter } from "vue-router"
import {
  detail as getOrderDetail,
  edit as editOrder,
  exportOrders,
  getRefundReasons,
  operationLogs as fetchOperationLogs,
  page,
  querySuppliers,
  serviceTimeRanges,
  stripeRefund as requestStripeRefund,
  updateOrderStatus,
  updateAdminRemark,
  updateFulfilmentAvailability,
  updateSupplier,
  fulfillableSuppliers,
  assignFulfillableSupplier,
  type OrderExportPayload,
  type OrderOperationLog,
  type RefundReasonOption,
} from "@/modules/admin/api/order"
import { pickI18nText } from "@/modules/admin/utils/i18n"
import { canAction, hasAdminMenuAccess } from "@/modules/admin/utils/menuPermission"
import {
  materialHourServiceHours,
  materialHourStaffCount,
} from "@/modules/admin/utils/supplier-mine"
import { detail as getSupplierDetail } from "@/modules/admin/api/supplier"
import { page as pageServices } from "@/modules/admin/api/spu"
import CompletionEvidenceGallery from "@/modules/admin/components/CompletionEvidenceGallery.vue"
import PackageVisitCounts from "@/modules/admin/components/PackageVisitCounts.vue"
import { visibleCompletionEvidence } from "@/modules/admin/utils/completion-evidence"
import {
  ACCEPT_STATUS_CODES,
  hasUrgentTag,
  orderTagsForDisplay,
  packageVisitLabel,
  parseAcceptStatus,
  parseOrderTags,
  parsePackageTimes,
  type OrderListTag,
} from "@/modules/admin/utils/order-list-accept"

type I18nText = Record<string, string>
type SpecValueI18nEntry = {
  remarkI18n?: I18nText
  [key: string]: string | I18nText | undefined
}
type RescheduleFilter =
  | "UNPROCESSED"
  | "PROCESSED"
  | "RESCHEDULED"
  | "NOT_RESCHEDULED"
  | "ALL"
type ServiceTimeSort = "" | "SERVICE_TIME_ASC" | "SERVICE_TIME_DESC"

type RescheduleChangeItem = {
  serviceAddress: string
  building: string
  roomNo: string
  community: string
  serviceDate: string
  timeRange: number | null
  timeRangeLabel: string
  serviceTime: string
  seqNo: number | null
  fromServiceTime: string
  toServiceTime: string
}

type OrderCompletionEvidence = {
  completePhotos?: string[]
  completionEvidenceGroups?: unknown
  completionEvidenceMedia?: unknown
}

type OrderFulfillmentSupplier = OrderCompletionEvidence & {
  id: number | string
  supplierName: string
  supplierType?: 1 | 2
  serviceStatus: number | null
  serviceStatusText: string
  arrivePhotos?: string[]
}

type AssignedStaffMember = {
  key: string
  name: string
  phone: string
  fulfillmentId: number | null
  supplierId: number | string | null
}

type OrderFulfillment = OrderCompletionEvidence & {
  key: string
  id: number | null
  title: string
  scheduleText: string
  addressText: string
  statusText: string
  supplierName: string
  suppliers: OrderFulfillmentSupplier[]
  arrivePhotos?: string[]
  arriveRemark?: string
  cancelled: boolean
  completed: boolean
  assignable: boolean
}

type OrderAttentionEvent = {
  eventId: number | null
  kind: string
  phase: string
  seqNo: number | null
  fulfillmentId: number | null
  createdAt: string
  titleI18n: Record<string, string>
}

type SettlementMoney = {
  withTax: string
  withoutTax: string
  tax: string
}

type SupplierSettlementItem = {
  key: string
  lineLabel: string
  quoteModeLabel: string
  quotePriceText: string
  unitPriceText: string
  unitPriceWithMaterialText: string
  unitPriceWithoutMaterialText: string
  unitRateText: string
  quantity: number | null
  staffCount: number | null
  serviceHours: number | null
  withMaterialText: string
  amountWithTaxText: string
  amountWithoutTaxText: string
  taxAmountText: string
  formula: string
}

type SupplierSettlementVisit = {
  key: string
  title: string
  scheduled: boolean
  sku: SettlementMoney
  addon: SettlementMoney
  total: SettlementMoney
}

type SupplierSettlement = {
  key: string
  supplierName: string
  supplierMeta: string
  sku: SettlementMoney
  addon: SettlementMoney
  total: SettlementMoney
  items: SupplierSettlementItem[]
  visits: SupplierSettlementVisit[]
}

type OrderRow = {
  orderId: number | null
  id: string | number
  orderNo: string
  orderSource: string
  packageOrder: boolean
  packageView: Record<string, unknown> | null
  quoteMode: number | null
  withMaterial: boolean | null
  staffCount: number | null
  serviceHours: number | null
  fulfillments: OrderFulfillment[]
  assignedStaff: AssignedStaffMember[]
  supplierSettlements: SupplierSettlement[]
  userPhone: string
  contactPhone: string
  firstName: string
  lastName: string
  customerName: string
  customerEmail: string
  contactEmail: string
  userEmail: string
  customerRemark: string
  additionalNotes: string
  cancelReason: string
  cancelReasonRemark: string
  cancelledAt: string
  serviceAddress: string
  building: string
  roomNo: string
  community: string
  rescheduled: boolean
  rescheduleRead: boolean
  attentionUnread: boolean
  attentionCount: number
  attentionKind: string
  attentionSeq: number | null
  attentionPhase: string
  attentionTitleI18n: Record<string, string>
  attentionEvents: OrderAttentionEvent[]
  urgent: boolean
  tags: OrderListTag[]
  acceptStatus: number | null
  acceptStatusText: string
  acceptStatusDesc: string
  packageTotalTimes: number | null
  packageCurrentSeq: number | null
  packageVisitText: string
  rescheduleChanges: RescheduleChangeItem[]
  supplierId: number | string | null
  supplierName: string
  suppliers: SupplierOption[]
  productName: string
  adminRemark: string
  specDescText: string
  specRemarkText: string
  attachDetailsText: string
  initialAttachDetailsText: string
  paidAddonDetails: string[]
  serviceTime: string
  timeRange: number | null
  orderStatusCode: number | null
  bookingFulfilmentStatus: string | null
  canMarkFulfilmentUnavailable: boolean
  paymentStatusCode: number | null
  orderStatusText: string
  packageAppointmentStatus: string
  paymentStatusText: string
  paymentIntentId: string
  paymentMethod: string
  paymentMethodDetail: string
  paymentGateway: string
  cardLast4: string
  paidAt: string
  receiptUrl: string
  payments: OrderPaymentRecord[]
  serviceAmountText: string
  subtotalText: string
  taxText: string
  amountText: string
  marketing: OrderMarketing | null
  campaign: OrderCampaign | null
  createdAt: string
  lineItems: OrderLineItem[]
  refundInfo: OrderRefundInfo | null
}

type OrderPriceLine = {
  key: string
  name: string
  kind: string
  quantity: string
  catalogText: string
  originalText: string
  originalExclText: string
  discountedText: string
  discountedExclText: string
  discountText: string
}

type OrderCampaign = {
  name: string
  offer: string
  status: string
  quantity: string
  catalogText: string
  catalogInclText: string
  campaignText: string
  campaignInclText: string
  discountText: string
  discountInclText: string
}

type OrderMarketing = {
  code: string
  name: string
  offer: string
  status: string
  lines: OrderPriceLine[]
  beforeText: string
  saleText: string
  discountText: string
  payableText: string
  payableTotalText: string
  platformRatioText: string
  platformAmountText: string
  supplierRatioText: string
  supplierAmountText: string
}

type OrderRefundInfo = {
  refundReason: string
  refundReasonI18n: I18nText
  refundReasonRemark: string
  requestedRefundAmountText: string
  requestedAt: string
  refundedAmountText: string
  stripeRefundId: string
  refundedAt: string
  rejectReason: string
  rejectedAt: string
}

type OrderPaymentAttach = {
  name: string
  quantity: number | null
  amountWithTaxText: string
}

type OrderPaymentRecord = {
  typeText: string
  addon: boolean
  addonPaymentId: string
  addonPaymentLabel: string
  paymentGateway: string
  paymentMethodDetail: string
  cardLast4: string
  receiptUrl: string
  paymentIntentId: string
  statusCode: number | null
  statusText: string
  amountWithTaxText: string
  amountWithoutTaxText: string
  taxAmountText: string
  paidAt: string
  attachItems: OrderPaymentAttach[]
}

type OrderLineItem = {
  lineType: string
  name: string
  quantity: number | null
  amountWithTaxText: string
  amountWithoutTaxText: string
  taxAmountText: string
  sourceText: string
  addon: boolean
  addonPaymentId: string
}

type SupplierOption = OrderCompletionEvidence & {
  id: number | string
  supplierName: string
  supplierType?: 1 | 2
  supplierNo?: string
  tracked?: boolean
  serviceStatus?: number | null
  serviceStatusText?: string
  arrivePhotos?: string[]
  arriveRemark?: string
  completeRemark?: string
}

type RawSpecSelection = {
  specTypeId?: number | string
  specValueId?: number | string
  specTypeName?: string
  specValueName?: string
}

type RawAttachDetail = {
  attachTypeId?: number | string
  attachValueId?: number | string
  quantity?: number | string
  amountWithTax?: number | string
  amount?: number | string
  totalPrice?: number | string
  attachTypeName?: string
  attachValueName?: string
  name?: string
  nameEn?: string
  source?: string
  sourceI18n?: I18nText
  addedAfterPay?: boolean
  addonPaymentId?: number | string
}

const orderStatusNameMap: Record<string, number> = {
  CREATED: 0,
  UNPAID: 0,
  PENDING_PAYMENT: 0,
  ACTION_NEEDED: 1,
  CONFIRMED: 1,
  PAID: 1,
  COMPLETED: 2,
  CANCELLED: 3,
  CANCELED: 3,
  REFUNDING: 4,
  REFUNDED: 5,
  REFUND_REFUSE: 6,
  REFUND_REJECTED: 6,
  REFUNDREFUSE: 6,
  REFUNDED_FAIL: 6,
  REFUND_FAILED: 6,
}

const paymentStatusNameMap: Record<string, number> = {
  UNPAID: 0,
  PAID: 1,
  CANCELLED: 2,
  FAILED: 3,
  REFUNDING: 4,
  REFUNDED: 5,
  REFUNDED_FAIL: 6,
  REFUND_FAILED: 6,
}

const { t, locale } = useI18n({ useScope: "global" })
const route = useRoute()
const router = useRouter()
const isOrdersH5 = computed(() => route.name === "admin-orders-h5")

const orderStatusOptions = computed(() => [
  { value: 0, label: t("admin.orders.status.orderDraft") },
  { value: 1, label: t("admin.orders.status.orderActionNeeded") },
  { value: 2, label: t("admin.orders.status.orderCompleted") },
  { value: 3, label: t("admin.orders.status.orderCancelled") },
  { value: 4, label: t("admin.orders.status.orderRefunding") },
  { value: 5, label: t("admin.orders.status.orderRefunded") },
  { value: 6, label: t("admin.orders.status.orderRefundRejected") },
])

const orderStatusLegend = computed(() =>
  orderStatusOptions.value.filter((item) =>
    [0, 1, 2, 3, 5].includes(item.value),
  ),
)

const acceptStatusOptions = computed(() =>
  ACCEPT_STATUS_CODES.map((value) => ({
    value,
    label: t(`admin.orders.status.accept${[
      "NeedDispatch",
      "PendingConfirm",
      "Confirmed",
      "Rejected",
      "Timeout",
      "Departed",
      "Arrived",
      "Completed",
    ][value]}`),
  })),
)

const paymentStatusOptions = computed(() => [
  { value: 0, label: t("admin.orders.status.paymentUnpaid") },
  { value: 1, label: t("admin.orders.status.paymentPaid") },
  { value: 2, label: t("admin.orders.status.paymentCancelled") },
  { value: 3, label: t("admin.orders.status.paymentFailed") },
  { value: 4, label: t("admin.orders.status.paymentRefunding") },
  { value: 5, label: t("admin.orders.status.paymentRefunded") },
  { value: 6, label: t("admin.orders.status.paymentRefundFailed") },
])

const query = reactive({
  orderNo: "",
  customerName: "",
  contactPhone: "",
  productIds: [] as number[],
  serviceTimeRange: [] as string[],
  orderStatuses: [] as number[],
  paymentStatuses: (isOrdersH5.value ? [1] : []) as number[],
  acceptStatuses: [] as number[],
  rescheduleFilter: "ALL" as RescheduleFilter,
  packageOrder: "" as "" | "true" | "false",
  serviceTimeSort: "" as ServiceTimeSort,
  pageNum: 1,
  pageSize: 10,
})

const orders = ref<OrderRow[]>([])
const total = ref(0)
const h5PageCount = computed(() =>
  Math.max(1, Math.ceil(total.value / Math.max(query.pageSize, 1))),
)
const tableLoading = ref(false)
const exportLoading = ref(false)
const selectedRows = ref<OrderRow[]>([])
const serviceOptions = ref<Array<{ value: number; label: string }>>([])
const copyingOrderId = ref<OrderRow["id"] | null>(null)
const updatingStatusOrderId = ref<OrderRow["id"] | null>(null)
const fulfilmentAvailabilityOrderId = ref<number | null>(null)
const refundingOrderId = ref<number | null>(null)
const refundDialogVisible = ref(false)
const refundReasonsLoading = ref(false)
const refundTarget = ref<OrderRow | null>(null)
const refundReasonOptions = ref<RefundReasonOption[]>([])
const refundForm = reactive({
  refundReason: "",
  refundReasonRemark: "",
})
const selectedRefundReason = computed(
  () =>
    refundReasonOptions.value.find(
      (item) => item.code === refundForm.refundReason,
    ) || null,
)
const detailDrawerVisible = ref(false)
const detailRow = ref<OrderRow | null>(null)
const detailLoading = ref(false)
const detailRequestId = ref(0)
const refreshAfterAttentionRead = ref(false)
const detailEditVisible = ref(false)
const detailEditSubmitting = ref(false)
const detailEditForm = reactive({
  firstName: "",
  lastName: "",
  phone: "",
  email: "",
  serviceAddress: "",
  building: "",
  roomNo: "",
  community: "",
  serviceTime: "",
  timeRange: null as number | null,
  remark: "",
})
const fallbackTimeRanges = [
  { value: 1, label: "09:00-11:00" },
  { value: 2, label: "11:00-13:00" },
  { value: 3, label: "13:00-15:00" },
  { value: 4, label: "15:00-17:00" },
  { value: 5, label: "17:00-19:00" },
  { value: 6, label: "19:00-21:00" },
]
const serviceTimeRangeOptions = ref([...fallbackTimeRanges])
const loadServiceTimeRanges = async () => {
  try {
    const payload: any = await serviceTimeRanges()
    const list = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.data)
        ? payload.data
        : []
    const options = list
      .map((item: any) => ({
        value: Number(item?.value),
        label: String(item?.name || "").trim(),
      }))
      .filter((item: { value: number; label: string }) => Number.isFinite(item.value) && item.label)
    if (options.length) serviceTimeRangeOptions.value = options
  } catch {
    if (!serviceTimeRangeOptions.value.length) serviceTimeRangeOptions.value = [...fallbackTimeRanges]
  }
}
const remarkDialogVisible = ref(false)
const remarkSubmitting = ref(false)
const remarkForm = reactive({
  orderId: null as number | null,
  orderNo: "",
  adminRemark: "",
})
const rescheduleDialogVisible = ref(false)
const rescheduleTarget = ref<OrderRow | null>(null)
const operationLogVisible = ref(false)
const operationLogLoading = ref(false)
const operationLogFailed = ref(false)
const operationLogPdfLoading = ref(false)
const operationLogOrderNo = ref("")
const operationLogGeneratedAt = ref("")
const operationLogItems = ref<OrderOperationLog[]>([])
const operationLogRequestId = ref(0)
const operationLogSheetRef = ref<HTMLElement | null>(null)
const supplierViewVisible = ref(false)
const supplierViewLoading = ref(false)
const supplierViewError = ref("")
const supplierViewRequestId = ref(0)
const supplierViewOrderNo = ref("")
const supplierViewInfo = ref<{
  supplierName: string
  contactInfo: string
  supplierType?: 1 | 2
}>({ supplierName: "", contactInfo: "" })
const assignDialogVisible = ref(false)
type RecommendSupplier = {
  supplierId: number
  supplierName: string
  supplierNo: string
  supplierType: 1 | 2 | null
  skuSettlementPrice: number | null
  skuProfitRate: number | null
  addonSettlementPrice: number | null
  addonProfitRate: number | null
  totalSettlementPrice: number | null
  totalProfitRate: number | null
}
const recommendVisible = ref(false)
const recommendLoading = ref(false)
const recommendSubmitting = ref(false)
const recommendOrderId = ref<number | null>(null)
const recommendOrderNo = ref("")
const recommendPackageOrder = ref(false)
const recommendSupplierId = ref<number | null>(null)
const recommendFulfillmentId = ref<number | null>(null)
const recommendVisits = ref<OrderFulfillment[]>([])
const recommendSuppliers = ref<RecommendSupplier[]>([])
let recommendRequest = 0
const assignSubmitting = ref(false)
const assignTarget = ref<OrderRow | null>(null)
const bulkAssignMode = ref(false)
const bulkAssignTargets = ref<OrderRow[]>([])
const assignIncludesPackage = computed(() =>
  bulkAssignMode.value
    ? bulkAssignTargets.value.some((row) => row.packageOrder)
    : Boolean(assignTarget.value?.packageOrder),
)
const bulkCompleting = ref(false)
const supplierLoading = ref(false)
const supplierOptions = ref<SupplierOption[]>([])
const assignForm = reactive({
  orderId: null as number | null,
  orderNo: "",
  supplierId: null as number | string | null,
})
const assignRequiresSupplierChoice = ref(false)
const supplierTypeOf = (value: unknown): 1 | 2 | undefined => {
  const type = Number(value)
  if (type === 2) return 2
  if (type === 1) return 1
  return undefined
}
const supplierIsIndividual = (supplier: { supplierType?: unknown } | null | undefined) =>
  Number(supplier?.supplierType) === 2
const visibleSupplierOptions = computed(() =>
  supplierOptions.value.filter((item) => {
    if (!supplierIsIndividual(item)) return true
    return assignForm.supplierId != null && String(item.id) === String(assignForm.supplierId)
  }),
)
const assignSupplierPlaceholder = computed(() => t("admin.orders.form.supplierPlaceholder"))
const clearLegacySupplierAssignment = () => {
  if (assignSubmitting.value) return
  assignForm.supplierId = null
  assignRequiresSupplierChoice.value = false
}
let assignDialogSequence = 0
let supplierOptionsSequence = 0
watch(assignDialogVisible, (visible) => {
  if (visible) return
  assignDialogSequence += 1
  supplierOptionsSequence += 1
  supplierLoading.value = false
}, { flush: "sync" })
const assignSupplierPreview = ref({ supplierName: "", contactInfo: "" })
const assignFailure = ref("")

const formatDateTime = (value?: string) => {
  const text = String(value || "").trim()
  if (!text) return "-"
  const d = new Date(text)
  if (Number.isNaN(d.getTime())) return text
  const y = d.getFullYear()
  const m = `${d.getMonth() + 1}`.padStart(2, "0")
  const day = `${d.getDate()}`.padStart(2, "0")
  const hh = `${d.getHours()}`.padStart(2, "0")
  const mm = `${d.getMinutes()}`.padStart(2, "0")
  const ss = `${d.getSeconds()}`.padStart(2, "0")
  return `${y}-${m}-${day} ${hh}:${mm}:${ss}`
}

const displayValue = (value: unknown) => {
  const text = String(value ?? "").trim()
  return text || "-"
}

const optionalOrderNumber = (value: unknown) => {
  if (value == null || value === "") return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

const optionalOrderBoolean = (value: unknown) => {
  if (value === true || value === false) return value
  if (value == null || value === "") return null
  const text = String(value).trim().toLowerCase()
  if (text === "true" || text === "1") return true
  if (text === "false" || text === "0") return false
  return null
}

const formatOrderHours = (value: unknown) => {
  const hours = Number(value)
  if (!Number.isFinite(hours)) return "-"
  const text = Number.isInteger(hours)
    ? String(hours)
    : String(Number(hours.toFixed(2)))
  return t("admin.orders.detail.serviceHoursValue", { hours: text })
}

const parseServiceDate = (value: unknown) => {
  const text = String(value ?? "").trim()
  const match = text.match(
    /(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s]+(\d{1,2}):(\d{2}))?/,
  )
  if (!match) return null
  const [, year, month, day, hour = "0", minute = "0"] = match
  const date = new Date(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
  )
  return Number.isNaN(date.getTime()) ? null : date
}

const serviceDayKind = (value: unknown) => {
  const date = parseServiceDate(value)
  if (!date) return "weekday"
  const today = new Date()
  const dayValue = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  const todayValue = Date.UTC(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  )
  const difference = Math.round((dayValue - todayValue) / 86_400_000)
  if (difference === 0) return "today"
  if (difference === 1) return "tomorrow"
  return "weekday"
}

const formatServiceDayLabel = (value: unknown) => {
  const date = parseServiceDate(value)
  if (!date) return ""
  const weekday = new Intl.DateTimeFormat(
    locale.value === "zh" ? "zh-CN" : "en-US",
    { weekday: "long" },
  ).format(date)
  const kind = serviceDayKind(value)
  if (kind === "today") {
    return `${t("admin.orders.table.today")} · ${weekday}`
  }
  if (kind === "tomorrow") {
    return `${t("admin.orders.table.tomorrow")} · ${weekday}`
  }
  return weekday
}

const hasAssignedSupplier = (row: OrderRow) =>
  (row.supplierId !== null &&
    row.supplierId !== undefined &&
    row.supplierId !== "") ||
  Boolean(row.supplierName.trim())

const isSupplierReadOnly = (row: OrderRow) =>
  row.orderStatusCode === 2 ||
  row.orderStatusCode === 3 ||
  row.orderStatusCode === 5

const supplierActionKey = (row: OrderRow) =>
  isSupplierReadOnly(row)
    ? "admin.orders.actions.viewSupplier"
    : hasAssignedSupplier(row)
      ? "admin.orders.actions.assigned"
      : "admin.orders.actions.assignSupplier"

const assignDialogTitle = computed(() => {
  if (!isOrdersH5.value || bulkAssignMode.value) {
    return t("admin.orders.dialog.assignSupplierTitle")
  }
  const row = assignTarget.value
  return t(
    row && hasAssignedSupplier(row)
      ? "admin.orders.actions.assigned"
      : "admin.orders.actions.assignSupplier",
  )
})

const isStripeRefundAllowed = (row: OrderRow) =>
  Boolean(row.orderId) &&
  (row.paymentStatusCode === 1 || row.paymentStatusCode === 4)

const canStripeRefund = (row: OrderRow) =>
  isStripeRefundAllowed(row) &&
  (refundingOrderId.value === null || refundingOrderId.value === row.orderId)

const hasOrderRemark = (row: OrderRow) => Boolean(row.adminRemark.trim())

const isCustomerCancelled = (row: OrderRow) => row.orderStatusCode === 3

const refundAmountIsPositive = (text: string) => {
  const numeric = Number(String(text || "").replace(/[^\d.-]/g, ""))
  return Number.isFinite(numeric) && numeric > 0
}

const showsNoRefundNote = (row: OrderRow) => {
  if (row.orderStatusCode !== 3 || row.paymentStatusCode !== 1) return false
  const info = row.refundInfo
  if (!info) return true
  return (
    !refundAmountIsPositive(info.refundedAmountText) &&
    !refundAmountIsPositive(info.requestedRefundAmountText)
  )
}

const cancellationReasonText = (row: OrderRow) =>
  row.cancelReason ||
  pickI18nValue(
    row.refundInfo?.refundReasonI18n,
    row.refundInfo?.refundReason || "",
  )

const cancellationRemarkText = (row: OrderRow) =>
  row.cancelReasonRemark || row.refundInfo?.refundReasonRemark || ""

const cancellationTimeText = (row: OrderRow) =>
  row.cancelledAt || row.refundInfo?.requestedAt || ""

const hasUnreadReschedule = (row: OrderRow) =>
  row.rescheduled && !row.rescheduleRead

const hasUnreadPaidAddon = (row: OrderRow) =>
  row.attentionUnread && row.attentionKind === "addon_paid"

const hasUnreadOrderAttention = (row: OrderRow) =>
  row.attentionUnread || hasUnreadReschedule(row)

const attentionTitle = (value?: Record<string, string> | null) =>
  pickI18nValue(value || undefined, "")

const attentionLabel = (row: {
  attentionKind?: string
  attentionSeq?: number | null
  attentionPhase?: string | null
  attentionTitleI18n?: Record<string, string> | null
}) => {
  const titled = attentionTitle(row.attentionTitleI18n)
  if (titled) return titled
  const kind = String(row.attentionKind || "").trim()
  const seq = Number(row.attentionSeq)
  const visit = Number.isFinite(seq) && seq > 0 ? seq : null
  const phase = String(row.attentionPhase || "").trim()
  if (kind === "addon_paid") return t("admin.orders.table.attentionAddonPaid")
  if (kind === "refund") {
    if (phase === "pending") return t("admin.orders.table.attentionRefundPending")
    if (phase === "succeeded") return t("admin.orders.table.attentionRefundSucceeded")
    if (phase === "rejected") return t("admin.orders.table.attentionRefundRejected")
    if (phase === "failed") return t("admin.orders.table.attentionRefundFailed")
    return t("admin.orders.table.attentionRefund")
  }
  const label = kind === "cancel"
    ? visit
      ? t("admin.orders.table.attentionCancel", { seq: visit })
      : t("admin.orders.table.attentionCancelPlain")
    : kind === "supplier_reject"
      ? t("admin.orders.table.attentionSupplierReject")
      : kind === "supplier_accept_timeout"
        ? t("admin.orders.table.attentionAcceptTimeout")
      : kind === "package_rebook"
        ? t("admin.orders.table.attentionPackageRebook")
        : t("admin.orders.table.attentionReschedule")
  return visit && kind !== "cancel"
    ? t("admin.orders.table.attentionWithVisit", { seq: visit, label })
    : label
}

const attentionEventLabel = (event: OrderAttentionEvent) =>
  attentionLabel({
    attentionKind: event.kind,
    attentionSeq: event.seqNo,
    attentionPhase: event.phase,
    attentionTitleI18n: event.titleI18n,
  })

const attentionNoticeLabel = (item: {
  kind?: string
  seqNo?: number | null
  phase?: string | null
}) =>
  attentionLabel({
    attentionKind: item.kind === "cancelled" ? "cancel" : item.kind,
    attentionSeq: item.seqNo,
    attentionPhase: item.phase,
  })

const attentionNotices = ref<Array<{
  orderId: number | null
  orderNo: string
  productName: string
  kind: string
  seqNo: number | null
  phase: string
  serviceDate: string
}>>([])

const orderStatusTone = (code: number | null) => {
  if (code === 1) return "action-needed"
  if (code === 2) return "completed"
  if (code === 3 || code === 5) return "closed"
  // 图中未指定退款中、退款失败及未知状态，保持中性底色。
  return "neutral"
}

const orderRowTone = (row: OrderRow) => {
  // 未付款订单即使已取消，也保持白色，避免与已付款后关闭的订单混淆。
  if (row.paymentStatusCode === 0 && row.orderStatusCode === 3) {
    return "neutral"
  }
  return orderStatusTone(row.orderStatusCode)
}

const orderRowClassName = ({ row }: { row: OrderRow }) => {
  const classes = [`order-status--${orderRowTone(row)}`]
  if (row.attentionUnread || hasUnreadReschedule(row)) {
    classes.push("order-row--rescheduled-unread")
  }
  if (hasUrgentTag(row.tags || [])) classes.push("order-row--urgent")
  return classes.join(" ")
}

const formatServiceAddress = (row: OrderRow) =>
  [row.serviceAddress, row.building, row.roomNo, row.community]
    .map((value) => String(value || "").trim())
    .filter(Boolean)
    .join(", ") || "-"

const formatRescheduleChangeTime = (item: RescheduleChangeItem) =>
  item.serviceTime ||
  [item.serviceDate, item.timeRangeLabel]
    .map((value) => String(value || "").trim())
    .filter(Boolean)
    .join(" ") ||
  "-"

const formatRescheduleChangeAddress = (item: RescheduleChangeItem) =>
  [item.serviceAddress, item.building, item.roomNo, item.community]
    .map((value) => String(value || "").trim())
    .filter(Boolean)
    .join(", ") || "-"

const openRescheduleHistory = (row: OrderRow) => {
  if (!row.rescheduleChanges.length) return
  rescheduleTarget.value = row
  rescheduleDialogVisible.value = true
}

const operationLogTypeText = (item: OrderOperationLog) =>
  pickI18nText(item.operationTypeI18n, locale.value, item.operationType || "-")

const operationLogContentText = (item: OrderOperationLog) =>
  pickI18nText(item.contentI18n, locale.value)

const operationLogOperatorText = (item: OrderOperationLog) => {
  const typeKey = String(item.operatorType || "").trim().toUpperCase()
  const typeLabel =
    typeKey === "CLIENT"
      ? t("admin.orders.operationLogs.client")
      : typeKey === "ADMIN"
        ? t("admin.orders.operationLogs.admin")
        : typeKey === "SYSTEM"
          ? t("admin.orders.operationLogs.system")
          : typeKey === "WHATSAPP"
            ? t("admin.orders.operationLogs.whatsapp")
            : typeKey
  const name = String(item.operatorName || "").trim()
  if (name && typeLabel && name !== typeLabel) return `${name} · ${typeLabel}`
  return name || typeLabel || "-"
}

const clearOperationLogs = () => {
  if (operationLogVisible.value) return
  operationLogRequestId.value += 1
  operationLogLoading.value = false
  operationLogFailed.value = false
  operationLogItems.value = []
}

const openOperationLogs = async (row: { orderNo?: string }) => {
  const orderNo = String(row.orderNo || "").trim()
  if (!orderNo) {
    ElMessage.warning(t("admin.orders.operationLogs.orderNoMissing"))
    return
  }
  operationLogOrderNo.value = orderNo
  operationLogGeneratedAt.value = formatDateTime(new Date().toISOString())
  operationLogItems.value = []
  operationLogFailed.value = false
  operationLogVisible.value = true
  const requestId = ++operationLogRequestId.value
  operationLogLoading.value = true
  try {
    const list = await fetchOperationLogs(orderNo)
    if (requestId === operationLogRequestId.value) {
      operationLogItems.value = list
    }
  } catch (error: any) {
    if (requestId === operationLogRequestId.value) {
      operationLogFailed.value = true
      ElMessage.error(error?.message || t("admin.orders.operationLogs.loadFailed"))
    }
  } finally {
    if (requestId === operationLogRequestId.value) {
      operationLogLoading.value = false
    }
  }
}

const downloadOperationLogPdf = async () => {
  const sheet = operationLogSheetRef.value
  if (!sheet || !operationLogItems.value.length || operationLogPdfLoading.value) return
  operationLogPdfLoading.value = true
  try {
    const html2canvas = (await import("html2canvas")).default
    const { jsPDF } = await import("jspdf")
    const canvas = await html2canvas(sheet, {
      scale: 2,
      backgroundColor: "#ffffff",
      onclone: (document) => {
        const node = document.querySelector(".operation-log-sheet")
        if (!(node instanceof HTMLElement)) return
        node.style.position = "absolute"
        node.style.left = "0"
        node.style.top = "0"
        node.style.zIndex = "0"
      },
    })
    const image = canvas.toDataURL("image/png")
    const pdf = new jsPDF("p", "mm", "a4")
    const pageWidth = pdf.internal.pageSize.getWidth()
    const pageHeight = pdf.internal.pageSize.getHeight()
    const imageHeight = (canvas.height * pageWidth) / canvas.width
    let heightLeft = imageHeight
    let position = 0
    pdf.addImage(image, "PNG", 0, position, pageWidth, imageHeight)
    heightLeft -= pageHeight
    while (heightLeft > 1) {
      position -= pageHeight
      pdf.addPage()
      pdf.addImage(image, "PNG", 0, position, pageWidth, imageHeight)
      heightLeft -= pageHeight
    }
    const orderNo = operationLogOrderNo.value || "order"
    pdf.save(`${orderNo}-timeline.pdf`)
  } catch (error: any) {
    ElMessage.error(error?.message || t("admin.orders.operationLogs.pdfFailed"))
  } finally {
    operationLogPdfLoading.value = false
  }
}

const openAttention = (item: { orderId: number | null; orderNo?: string; kind?: string }) => {
  const current = orders.value.find((row) => Number(row.orderId) === Number(item.orderId))
  if (current) {
    void openOrderDetail(current)
    return
  }
  void openOrderDetail({
    orderId: item.orderId,
    orderNo: String(item.orderNo || ""),
    rescheduled: item.kind === "reschedule" || item.kind === "cancel",
    rescheduleRead: false,
    attentionUnread: true,
    attentionKind: item.kind,
  } as OrderRow)
}

const openOrderDetail = async (row: OrderRow) => {
  detailRow.value = row
  detailDrawerVisible.value = true
  if (!row.orderId) {
    ElMessage.warning(t("admin.orders.message.detailOrderIdMissing"))
    return
  }

  const requestId = ++detailRequestId.value
  detailLoading.value = true
  try {
    const response = await getOrderDetail(row.orderId)
    if (requestId === detailRequestId.value) {
      const normalized = normalizeOrderDetail(response, row)
      const source = orders.value.find((item) => item.orderId === row.orderId)
      if (source?.rescheduled) source.rescheduleRead = true
      if (normalized.rescheduled) normalized.rescheduleRead = true
      if (source?.attentionUnread || normalized.attentionEvents.length) {
        refreshAfterAttentionRead.value = true
      }
      if (source) {
        source.attentionUnread = false
        source.attentionCount = 0
      }
      normalized.attentionUnread = false
      normalized.attentionCount = 0
      attentionNotices.value = attentionNotices.value.filter(
        (item) => Number(item.orderId) !== Number(row.orderId),
      )
      detailRow.value = normalized
      if (query.rescheduleFilter === "UNPROCESSED" && normalized.rescheduled) {
        orders.value = orders.value.filter(
          (item) => item.orderId !== row.orderId,
        )
        total.value = Math.max(0, total.value - 1)
        if (!orders.value.length && query.pageNum > 1) {
          query.pageNum -= 1
        }
        void fetchOrders()
      }
    }
  } catch (error: any) {
    if (requestId === detailRequestId.value) {
      ElMessage.error(error?.message || t("admin.orders.message.detailFailed"))
    }
  } finally {
    if (requestId === detailRequestId.value) {
      detailLoading.value = false
    }
  }
}

const closeOrderDetail = () => {
  detailRequestId.value += 1
  detailLoading.value = false
  detailRow.value = null
  if (!refreshAfterAttentionRead.value) return
  refreshAfterAttentionRead.value = false
  void fetchOrders()
}

const normalizeCustomerNamePart = (value: unknown) => {
  const normalized = String(value ?? "").trim()
  return normalized === "-" ? "" : normalized
}

const splitCustomerName = (row: OrderRow) => {
  const parts = String(row.customerName || "")
    .trim()
    .split(/\s+/)
    .filter((part) => Boolean(part) && part !== "-")
  return {
    firstName: normalizeCustomerNamePart(row.firstName) || parts[0] || "",
    lastName:
      normalizeCustomerNamePart(row.lastName) || parts.slice(1).join(" ") || "",
  }
}

const openDetailEdit = () => {
  const row = detailRow.value
  if (!row?.orderId) return
  const names = splitCustomerName(row)
  const dateMatch = /\d{4}-\d{2}-\d{2}/.exec(row.serviceTime || "")
  Object.assign(detailEditForm, {
    firstName: names.firstName,
    lastName: names.lastName,
    phone: row.contactPhone || row.userPhone,
    email: row.contactEmail || row.customerEmail,
    serviceAddress: row.serviceAddress,
    building: row.building,
    roomNo: row.roomNo,
    community: row.community,
    serviceTime: dateMatch?.[0] || "",
    timeRange: row.timeRange,
    remark: row.customerRemark,
  })
  const keepCurrentSlot = () => {
    if (
      row.timeRange == null ||
      serviceTimeRangeOptions.value.some((item) => item.value === row.timeRange)
    ) return
    serviceTimeRangeOptions.value = [
      ...serviceTimeRangeOptions.value,
      { value: row.timeRange, label: String(row.timeRange) },
    ]
  }
  keepCurrentSlot()
  detailEditVisible.value = true
  void loadServiceTimeRanges().finally(keepCurrentSlot)
}

const submitDetailEdit = async () => {
  const row = detailRow.value
  if (!row?.orderId || detailEditSubmitting.value) return
  const email = detailEditForm.email.trim()
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    ElMessage.warning(t("admin.orders.message.invalidContactEmail"))
    return
  }
  detailEditSubmitting.value = true
  try {
    const firstName = detailEditForm.firstName.trim()
    const lastName = detailEditForm.lastName.trim()
    const contactPhone = detailEditForm.phone.trim()
    const serviceAddress = detailEditForm.serviceAddress.trim()
    const building = detailEditForm.building.trim()
    const roomNo = detailEditForm.roomNo.trim()
    const community = detailEditForm.community.trim()
    const customerRemark = detailEditForm.remark.trim()
    await editOrder({
      orderId: row.orderId,
      firstName,
      lastName,
      phone: contactPhone,
      email,
      serviceAddress,
      building,
      roomNo,
      community,
      serviceTime: detailEditForm.serviceTime || undefined,
      timeRange: detailEditForm.timeRange ?? undefined,
      remark: customerRemark,
    })
    const optimisticRow: OrderRow = {
      ...row,
      firstName,
      lastName,
      customerName:
        [firstName, lastName].filter(Boolean).join(" ") || row.customerName,
      contactPhone,
      contactEmail: email,
      serviceAddress,
      building,
      roomNo,
      community,
      serviceTime: detailEditForm.serviceTime || row.serviceTime,
      timeRange: detailEditForm.timeRange,
      customerRemark,
    }
    const refreshed = normalizeOrderDetail(
      await getOrderDetail(row.orderId),
      optimisticRow,
    )
    detailRow.value = refreshed
    const index = orders.value.findIndex((item) => item.orderId === row.orderId)
    if (index >= 0) orders.value[index] = refreshed
    detailEditVisible.value = false
    ElMessage.success(t("admin.orders.message.detailEditSuccess"))
  } catch (error: any) {
    ElMessage.error(
      error?.message || t("admin.orders.message.detailEditFailed"),
    )
  } finally {
    detailEditSubmitting.value = false
  }
}

const ORDER_PRINT_PAGE_HEIGHT = ((297 - 26) * 96) / 25.4
let printingOrderDetail = false
let orderPrintRoot: HTMLElement | null = null

const removeOrderPrintRoot = () => {
  orderPrintRoot?.remove()
  orderPrintRoot = null
  printingOrderDetail = false
  document.body.classList.remove("printing-order-detail")
}

const mountOrderPrintRoot = () => {
  removeOrderPrintRoot()
  const source = document.querySelector(".order-detail:not(.order-print-sheet)")
  if (!(source instanceof HTMLElement)) return null
  const sheet = source.cloneNode(true) as HTMLElement
  sheet.classList.add("order-print-sheet")
  const root = document.createElement("div")
  root.className = "order-print-root"
  root.setAttribute("aria-hidden", "true")
  root.appendChild(sheet)
  document.body.appendChild(root)
  orderPrintRoot = root
  return root
}

const fitOrderPrintRoot = (root: HTMLElement) => {
  const sheet = root.querySelector(".order-print-sheet")
  if (!(sheet instanceof HTMLElement)) return
  sheet.style.transform = ""
  sheet.style.width = ""
  root.style.height = ""
  root.style.overflow = ""
  const contentHeight = sheet.scrollHeight
  if (contentHeight < 40) return
  const scale = Math.min(1, ORDER_PRINT_PAGE_HEIGHT / contentHeight)
  if (scale >= 0.995) return
  sheet.style.transformOrigin = "top left"
  sheet.style.transform = `scale(${scale.toFixed(4)})`
  sheet.style.width = `${(100 / scale).toFixed(4)}%`
  root.style.height = `${Math.floor(contentHeight * scale)}px`
  root.style.overflow = "hidden"
}

const handleBeforePrint = () => {
  if (printingOrderDetail || !detailDrawerVisible.value || !detailRow.value) return
  const sheet = mountOrderPrintRoot()
  if (!sheet) return
  printingOrderDetail = true
  document.body.classList.add("printing-order-detail")
  fitOrderPrintRoot(sheet)
}

const handleAfterPrint = () => {
  removeOrderPrintRoot()
}

const printOrderDetail = () => {
  const sheet = mountOrderPrintRoot()
  if (!sheet) return
  printingOrderDetail = true
  document.body.classList.add("printing-order-detail")
  fitOrderPrintRoot(sheet)
  window.print()
}

const refundReasonLabel = (item: RefundReasonOption) =>
  pickI18nValue(item.nameI18n, item.code)

const loadRefundReasons = async () => {
  refundReasonsLoading.value = true
  try {
    refundReasonOptions.value = await getRefundReasons()
    if (!refundReasonOptions.value.length) {
      ElMessage.warning(t("admin.orders.refund.noReasons"))
    }
  } catch (error: any) {
    refundReasonOptions.value = []
    ElMessage.error(error?.message || t("admin.orders.refund.reasonLoadFailed"))
  } finally {
    refundReasonsLoading.value = false
  }
}

const handleStripeRefund = (row: OrderRow) => {
  if (!row.orderId || !canStripeRefund(row)) return

  refundTarget.value = row
  refundForm.refundReason = ""
  refundForm.refundReasonRemark = ""
  refundDialogVisible.value = true
  void loadRefundReasons()
}

const submitStripeRefund = async () => {
  const row = refundTarget.value
  if (!row?.orderId || !canStripeRefund(row)) return
  if (!refundForm.refundReason) {
    ElMessage.warning(t("admin.orders.refund.reasonRequired"))
    return
  }
  if (
    selectedRefundReason.value?.remarkRequired &&
    !refundForm.refundReasonRemark.trim()
  ) {
    ElMessage.warning(t("admin.orders.refund.reasonRemarkRequired"))
    return
  }

  try {
    await ElMessageBox.confirm(
      t("admin.orders.refund.confirmWithReason", {
        orderNo: row.orderNo,
        amount: row.amountText,
        reason: refundReasonLabel(
          selectedRefundReason.value || {
            code: refundForm.refundReason,
          },
        ),
      }),
      t("admin.orders.refund.confirmTitle"),
      {
        type: "warning",
        confirmButtonText: t("admin.orders.refund.confirm"),
        cancelButtonText: t("admin.orders.actions.cancel"),
        confirmButtonClass: "el-button--danger",
      },
    )
  } catch {
    return
  }

  refundingOrderId.value = row.orderId
  try {
    const result = await requestStripeRefund({
      orderId: row.orderId,
      deductHandlingFee: false,
      refundReason: refundForm.refundReason,
      refundReasonRemark: refundForm.refundReasonRemark.trim() || undefined,
    })
    const refundId = String(
      typeof result === "string" ? result : ((result as any)?.data ?? ""),
    ).trim()
    ElMessage.success(
      refundId
        ? t("admin.orders.refund.successWithId", { refundId })
        : t("admin.orders.refund.success"),
    )
    refundDialogVisible.value = false
    await fetchOrders()
    if (detailRow.value?.orderId === row.orderId) {
      try {
        detailRow.value = normalizeOrderDetail(
          await getOrderDetail(row.orderId),
          detailRow.value,
        )
      } catch {
        // The refund succeeded; a later refresh can recover detail display.
      }
    }
  } catch (error: any) {
    ElMessage.error(error?.message || t("admin.orders.refund.failed"))
  } finally {
    refundingOrderId.value = null
  }
}

const openPaymentReceipt = (receiptUrl: string) => {
  const target = String(receiptUrl || "").trim()
  if (!target) {
    ElMessage.warning(t("admin.orders.message.receiptUnavailable"))
    return
  }
  try {
    const targetUrl = new URL(target, window.location.origin)
    if (!/^https?:$/.test(targetUrl.protocol))
      throw new Error("invalid protocol")
    window.open(targetUrl.toString(), "_blank", "noopener,noreferrer")
  } catch {
    ElMessage.warning(t("admin.orders.message.receiptUnavailable"))
  }
}

const openReceipt = () => openPaymentReceipt(String(detailRow.value?.receiptUrl || ""))

const notifyCustomer = () => {
  const row = detailRow.value
  const email = String(
    row?.contactEmail || row?.customerEmail || row?.userEmail || "",
  ).trim()
  if (!row || !email) {
    ElMessage.warning(t("admin.orders.message.customerEmailMissing"))
    return
  }
  const subject = encodeURIComponent(`HourX order ${row.orderNo} status update`)
  const body = encodeURIComponent(
    `Order ${row.orderNo}\nStatus: ${row.orderStatusText}\nScheduled: ${row.serviceTime}`,
  )
  window.location.href = `mailto:${encodeURIComponent(email)}?subject=${subject}&body=${body}`
}

const handleOrderStatusChange = async (row: OrderRow, nextStatus: number) => {
  if (!row.orderId) {
    ElMessage.warning(t("admin.orders.message.statusOrderIdMissing"))
    return
  }
  if (!Number.isInteger(nextStatus) || nextStatus < 0 || nextStatus > 6) {
    return
  }
  if (row.orderStatusCode === nextStatus) {
    return
  }

  updatingStatusOrderId.value = row.id
  try {
    await updateOrderStatus({
      orderId: row.orderId,
      orderStatus: nextStatus,
    })
    row.orderStatusCode = nextStatus
    row.orderStatusText = getOrderStatusText(nextStatus)
    ElMessage.success(t("admin.orders.message.statusUpdateSuccess"))
  } catch (error: any) {
    ElMessage.error(
      error?.message || t("admin.orders.message.statusUpdateFailed"),
    )
  } finally {
    updatingStatusOrderId.value = null
  }
}

const isFulfilmentUnavailable = (row: OrderRow) =>
  row.orderStatusCode === 1 && row.bookingFulfilmentStatus === "unable_to_fulfil"

const canChangeFulfilmentAvailability = (row: OrderRow) =>
  Boolean(row.orderId) &&
  row.orderStatusCode === 1 &&
  canAction("btn:/admin/orders:status") &&
  (row.canMarkFulfilmentUnavailable || isFulfilmentUnavailable(row))

const handleFulfilmentAvailabilityChange = async (row: OrderRow) => {
  const orderId = row.orderId
  if (
    !orderId ||
    !canChangeFulfilmentAvailability(row) ||
    fulfilmentAvailabilityOrderId.value !== null ||
    updatingStatusOrderId.value !== null
  ) return

  const requestId = detailRequestId.value
  const unavailable = !isFulfilmentUnavailable(row)
  const action = unavailable ? "mark" : "restore"
  const messageKey = `admin.orders.fulfilmentAvailability.${action}`
  fulfilmentAvailabilityOrderId.value = orderId
  try {
    try {
      await ElMessageBox.confirm(
        t(`${messageKey}Confirm`, { orderNo: row.orderNo }),
        t(messageKey),
        {
          type: "warning",
          confirmButtonText: t(messageKey),
          cancelButtonText: t("admin.orders.actions.cancel"),
        },
      )
    } catch {
      return
    }
    if (requestId !== detailRequestId.value || !detailDrawerVisible.value) return

    try {
      await updateFulfilmentAvailability({ orderId, unavailable })
      const status = unavailable ? "unable_to_fulfil" : null
      row.bookingFulfilmentStatus = status
      const listRow = orders.value.find((item) => item.orderId === orderId)
      if (listRow) listRow.bookingFulfilmentStatus = status
      ElMessage.success(t(`${messageKey}Success`))
    } catch (error: unknown) {
      ElMessage.error(error instanceof Error ? error.message : t("admin.orders.fulfilmentAvailability.failed"))
    }

    try {
      const refreshed = normalizeOrderDetail(await getOrderDetail(orderId), row)
      if (requestId === detailRequestId.value && detailDrawerVisible.value) {
        detailRow.value = refreshed
      }
      const listRow = orders.value.find((item) => item.orderId === orderId)
      if (listRow) {
        listRow.bookingFulfilmentStatus = refreshed.bookingFulfilmentStatus
        listRow.canMarkFulfilmentUnavailable = refreshed.canMarkFulfilmentUnavailable
      }
    } catch {
      // The drawer can be refreshed again by reopening it.
    }
  } finally {
    fulfilmentAvailabilityOrderId.value = null
  }
}

const paymentStatusTag = (code: number | null) => {
  if (code === 1) return "success"
  if (code === 2 || code === 5) return "info"
  if (code === 0 || code === 4) return "warning"
  if (code === 3 || code === 6) return "danger"
  return ""
}

const orderStatusTag = (code: number | null) => {
  if (code === 2 || code === 5) return "success"
  if (code === 0 || code === 1 || code === 4) return "warning"
  if (code === 3) return "info"
  if (code === 6) return "danger"
  return ""
}

const normalizeCode = (
  value: unknown,
  nameMap: Record<string, number>,
): number | null => {
  if (value === null || value === undefined || value === "") return null
  const num = Number(value)
  if (Number.isFinite(num)) {
    return num
  }
  const key = String(value).trim().toUpperCase()
  if (!key) return null
  return key in nameMap ? (nameMap[key] ?? null) : null
}

const normalizeOrderId = (value: unknown): number | null => {
  const id = Number(value)
  return Number.isFinite(id) && id > 0 ? id : null
}

const normalizeBoolean = (value: unknown) =>
  value === true || value === 1 || String(value ?? "").toLowerCase() === "true"

const isPackageOrderRecord = (order: any, item: any) => {
  const raw = order?.packageOrder ?? item?.packageOrder
  if (raw === true || raw === 1 || String(raw ?? "").toLowerCase() === "true") return true
  if (raw === false || raw === 0 || String(raw ?? "").toLowerCase() === "false") return false
  const orderType = Number(order?.orderType ?? item?.orderType)
  return orderType === 2
}

const parseRescheduleChanges = (value: unknown): RescheduleChangeItem[] => {
  if (typeof value === "string") {
    const legacyText = value.trim()
    return legacyText
      ? [
          {
            serviceAddress: "",
            building: "",
            roomNo: "",
            community: "",
            serviceDate: "",
            timeRange: null,
            timeRangeLabel: "",
            serviceTime: legacyText,
            seqNo: null,
            fromServiceTime: "",
            toServiceTime: "",
          },
        ]
      : []
  }
  if (!Array.isArray(value)) return []
  return value
    .map((entry: any) => {
      const rawTimeRange = entry?.timeRange
      const parsedTimeRange = Number(rawTimeRange)
      const seqNo = Number(entry?.seqNo)
      return {
        serviceAddress: String(entry?.serviceAddress ?? "").trim(),
        building: String(entry?.building ?? "").trim(),
        roomNo: String(entry?.roomNo ?? "").trim(),
        community: String(entry?.community ?? "").trim(),
        serviceDate: String(entry?.serviceDate ?? "").trim(),
        timeRange:
          rawTimeRange !== null &&
          rawTimeRange !== undefined &&
          rawTimeRange !== "" &&
          Number.isFinite(parsedTimeRange)
            ? parsedTimeRange
            : null,
        timeRangeLabel: String(entry?.timeRangeLabel ?? "").trim(),
        serviceTime: String(entry?.serviceTime ?? "").trim(),
        seqNo: Number.isInteger(seqNo) && seqNo > 0 ? seqNo : null,
        fromServiceTime: String(entry?.fromServiceTime ?? "").trim(),
        toServiceTime: String(entry?.toServiceTime ?? "").trim(),
      }
    })
    .filter(
      (item) =>
        Boolean(item.serviceAddress) ||
        Boolean(item.building) ||
        Boolean(item.roomNo) ||
        Boolean(item.community) ||
        Boolean(item.serviceDate) ||
        item.timeRange !== null ||
        Boolean(item.timeRangeLabel) ||
        Boolean(item.serviceTime) ||
        item.seqNo !== null ||
        Boolean(item.fromServiceTime) ||
        Boolean(item.toServiceTime),
    )
}

const getPreferredLangs = () =>
  locale.value === "zh"
    ? ["zh-CN", "zh", "en", "en-US"]
    : locale.value === "ar"
      ? ["ar-AE", "ar_AE", "ar", "en", "en-US"]
      : ["en", "en-US", "zh-CN", "zh"]

const photoList = (value: unknown) => {
  if (Array.isArray(value)) return value.map((item) => String(item || "").trim()).filter(Boolean)
  if (typeof value === "string" && value.trim()) {
    try {
      const parsed = JSON.parse(value)
      if (Array.isArray(parsed)) return parsed.map((item) => String(item || "").trim()).filter(Boolean)
    } catch {
      return [value.trim()]
    }
  }
  return []
}

const trackedSuppliers = (row?: OrderRow | null) =>
  (row?.suppliers || []).filter((supplier) => supplier.tracked)

const supplierOptionLabel = (supplier: {
  supplierName?: string
  supplierNo?: string
  supplierType?: unknown
}) => {
  const name = String(supplier.supplierName || supplier.supplierNo || "").trim()
  if (!name || name === "-" || name === "—") return name
  const prefix = Number(supplier.supplierType) === 2
    ? t("admin.orders.table.supplierIndividualMark")
    : t("admin.orders.table.supplierCompanyMark")
  if (name.startsWith(`${prefix}-`) || name.startsWith("供应商-") || name.startsWith("个人入驻-")) {
    return name
  }
  return `${prefix}-${name}`
}

const orderSupplierHint = (row: OrderRow) => {
  const labeled = row.suppliers
    .map((supplier) => supplierOptionLabel(supplier))
    .filter((name) => name && name !== "-" && name !== "—")
  if (labeled.length) return labeled.join("、")
  const fallback = String(row.supplierName || "").trim()
  if (!fallback) return "-"
  return fallback
    .split("、")
    .map((name) => supplierOptionLabel({ supplierName: name }))
    .filter(Boolean)
    .join("、")
}

const fulfillmentSupplierLabel = (
  row: OrderRow,
  supplier: { id?: unknown; supplierName?: string; supplierType?: unknown },
) => {
  const known = row.suppliers.find((item) =>
    supplier.id != null && supplier.id !== ""
      ? String(item.id) === String(supplier.id)
      : String(item.supplierName || "").trim() === String(supplier.supplierName || "").trim(),
  )
  return supplierOptionLabel({
    supplierName: supplier.supplierName,
    supplierType: supplier.supplierType ?? known?.supplierType,
  }) || "—"
}

const supplierProgressLabel = (supplier: SupplierOption) => {
  if (supplier.serviceStatusText) return supplier.serviceStatusText
  const status = Number(supplier.serviceStatus ?? 0)
  if (status === 4) return t("admin.orders.serviceProgress.accepted")
  if (status === 3) return t("admin.orders.serviceProgress.departed")
  if (status === 1) return t("admin.orders.serviceProgress.arrived")
  if (status === 2) return t("admin.orders.serviceProgress.completed")
  return t("admin.orders.serviceProgress.notStarted")
}

const supplierProgressTag = (status?: number | null) =>
  Number(status) === 2 ? "success" : Number(status) === 1 || Number(status) === 3 || Number(status) === 4 ? "warning" : "info"

const pickI18nValue = (i18n?: I18nText, fallback = ""): string => {
  const valueMap = i18n || {}
  const preferredLangs = getPreferredLangs()
  for (const lang of preferredLangs) {
    const value = valueMap[lang]
    if (typeof value === "string" && value.trim()) {
      return value.trim()
    }
  }
  const firstValue = Object.values(valueMap).find(
    (value) => typeof value === "string" && value.trim(),
  )
  if (typeof firstValue === "string") {
    return firstValue.trim()
  }
  return fallback
}

const getI18nMapValue = (
  source: Record<string, I18nText> | undefined,
  id: unknown,
  fallback = "",
) => {
  const key = String(id ?? "").trim()
  if (!key || !source || typeof source !== "object") {
    return fallback
  }
  return pickI18nValue(source[key], fallback)
}

const joinLabelValue = (label: string, value: string) => {
  const normalizedLabel = String(label || "").trim()
  const normalizedValue = String(value || "").trim()
  if (!normalizedLabel) return normalizedValue
  if (!normalizedValue) return normalizedLabel
  if (/[：:]$/.test(normalizedLabel)) {
    return `${normalizedLabel}${normalizedValue}`
  }
  return `${normalizedLabel}: ${normalizedValue}`
}

const getOrderStatusText = (code: number | null) => {
  if (code === 0) return t("admin.orders.status.orderDraft")
  if (code === 1) return t("admin.orders.status.orderActionNeeded")
  if (code === 2) return t("admin.orders.status.orderCompleted")
  if (code === 3) return t("admin.orders.status.orderCancelled")
  if (code === 4) return t("admin.orders.status.orderRefunding")
  if (code === 5) return t("admin.orders.status.orderRefunded")
  if (code === 6) return t("admin.orders.status.orderRefundRejected")
  return "-"
}

const getPaymentStatusText = (code: number | null) => {
  if (code === 0) return t("admin.orders.status.paymentUnpaid")
  if (code === 1) return t("admin.orders.status.paymentPaid")
  if (code === 2) return t("admin.orders.status.paymentCancelled")
  if (code === 3) return t("admin.orders.status.paymentFailed")
  if (code === 4) return t("admin.orders.status.paymentRefunding")
  if (code === 5) return t("admin.orders.status.paymentRefunded")
  if (code === 6) return t("admin.orders.status.paymentRefundFailed")
  return "-"
}

const paymentRecordStatusText = (paymentType: unknown, code: number | null) => {
  if (String(paymentType ?? "").toUpperCase() === "ADDON") {
    if (code === 0) return t("admin.orders.status.paymentUnpaid")
    if (code === 1) return t("admin.orders.status.paymentPaid")
    if (code === 2) return t("admin.orders.status.paymentFailed")
  }
  return getPaymentStatusText(code)
}

const parseSpecDescText = (item: any) => {
  const order = item?.order ?? item?.orderHeader ?? item ?? {}
  const specTypeNameI18n = (order.specTypeNameI18n ??
    item.specTypeNameI18n ??
    {}) as Record<string, I18nText>
  const specValueNameI18n = (order.specValueNameI18n ??
    item.specValueNameI18n ??
    {}) as Record<string, I18nText>
  const selections = (
    Array.isArray(order.specSelections)
      ? order.specSelections
      : Array.isArray(item.specSelections)
        ? item.specSelections
        : []
  ) as RawSpecSelection[]
  const specValues = selections
    .map((s) => {
      const typeName =
        String(s?.specTypeName || "").trim() ||
        getI18nMapValue(specTypeNameI18n, s?.specTypeId)
      const valueName =
        String(s?.specValueName || "").trim() ||
        getI18nMapValue(specValueNameI18n, s?.specValueId)
      return joinLabelValue(typeName, valueName)
    })
    .filter(Boolean)
  if (specValues.length) return specValues.join(" / ")
  const fallback = String(order.specDesc ?? item.specDesc ?? "").trim()
  return fallback || "-"
}

const parseSpecRemarkText = (item: any) => {
  const order = item?.order ?? item?.orderHeader ?? item ?? {}
  const specValueNameI18n = (order.specValueNameI18n ??
    item.specValueNameI18n ??
    {}) as Record<string, SpecValueI18nEntry>
  const selections = (
    Array.isArray(order.specSelections)
      ? order.specSelections
      : Array.isArray(item.specSelections)
        ? item.specSelections
        : []
  ) as RawSpecSelection[]
  const remarks = selections
    .map((selection) => {
      const key = String(selection?.specValueId ?? "").trim()
      if (!key) return ""
      const valueI18n = specValueNameI18n[key]
      const remark = pickI18nValue(valueI18n?.remarkI18n, "")
      if (!remark) return ""
      const valueName =
        String(selection?.specValueName || "").trim() ||
        pickI18nValue(valueI18n as I18nText, "")
      return joinLabelValue(valueName, remark)
    })
    .filter(Boolean)
  return remarks.length ? remarks.join(" / ") : "-"
}

const parseAttachDetails = (item: any) => {
  const order = item?.order ?? item?.orderHeader ?? item ?? {}
  const attachItems = (
    Array.isArray(order.attachItems)
      ? order.attachItems
      : Array.isArray(item.attachItems)
        ? item.attachItems
        : []
  )
    .map((attach: unknown) => String(attach ?? "").trim())
    .filter(Boolean)
  const attachTypeNameI18n = (order.attachTypeNameI18n ??
    item.attachTypeNameI18n ??
    {}) as Record<string, I18nText>
  const attachValueNameI18n = (order.attachValueNameI18n ??
    item.attachValueNameI18n ??
    {}) as Record<string, I18nText>
  const attachDetails = (
    Array.isArray(order.attachItemDetails) && order.attachItemDetails.length
      ? order.attachItemDetails
      : Array.isArray(item.attachItemDetails) && item.attachItemDetails.length
        ? item.attachItemDetails
        : Array.isArray(order.attachDetails)
          ? order.attachDetails
          : Array.isArray(item.attachDetails)
            ? item.attachDetails
            : Array.isArray(order.attachSelections)
              ? order.attachSelections
              : Array.isArray(item.attachSelections)
                ? item.attachSelections
                : []
  ) as RawAttachDetail[]
  const attachValues: string[] = []
  const initialAttachDetails: string[] = []
  const paidAddonDetails: string[] = []
  for (const attach of attachDetails) {
    const typeName =
      String(attach?.attachTypeName || "").trim() ||
      getI18nMapValue(attachTypeNameI18n, attach?.attachTypeId)
    const snapshotName = String(attach?.name || attach?.attachValueName || "").trim()
    const englishName = String(attach?.nameEn || "").trim()
    const localizedName = getI18nMapValue(attachValueNameI18n, attach?.attachValueId)
    const valueName = locale.value === "zh"
      ? (snapshotName || localizedName || englishName)
      : (englishName || localizedName || snapshotName)
    const quantity = Number(attach?.quantity ?? 0)
    const summary = typeName === valueName ? valueName : joinLabelValue(typeName, valueName)
    if (!summary) continue
    const quantityText = quantity > 0 ? `${summary} x ${quantity}` : summary
    const priceText = formatMoneyText(
      attach?.amountWithTax ?? attach?.totalPrice ?? attach?.amount,
    )
    const priced = priceText === "-" ? quantityText : `${quantityText} · ${priceText}`
    const source = lineSourceText(attach)
    const paymentId = addonPaymentLabel(attach?.addonPaymentId)
    const description = [priced, source, paymentId].filter(Boolean).join(" · ")
    attachValues.push(description)
    if (attach.source === "ADDON" || attach.addedAfterPay === true || paymentId) {
      paidAddonDetails.push(priced)
    } else {
      initialAttachDetails.push(description)
    }
  }
  return {
    attachDetailsText: (attachValues.length ? attachValues : attachItems).join(" / ") || "-",
    initialAttachDetailsText: (attachValues.length ? initialAttachDetails : attachItems).join(" / "),
    paidAddonDetails,
  }
}

const pickSourceText = (i18n?: I18nText) => {
  const valueMap = i18n || {}
  const preferred = String(locale.value || "").toLowerCase().startsWith("zh")
    ? ["zh-CN", "zh", "en", "en-US"]
    : ["en", "en-US", "zh-CN", "zh"]
  for (const lang of preferred) {
    const value = valueMap[lang]
    if (typeof value === "string" && value.trim()) return value.trim()
  }
  const firstValue = Object.values(valueMap).find(
    (value) => typeof value === "string" && value.trim(),
  )
  return typeof firstValue === "string" ? firstValue.trim() : ""
}

const lineSourceText = (row: any) => {
  const map = row?.sourceI18n
  const localized =
    map && typeof map === "object" && !Array.isArray(map)
      ? pickSourceText(map as I18nText)
      : ""
  if (localized) return localized
  if (row?.source === "ADDON" || row?.addedAfterPay === true) {
    return t("admin.orders.detail.sourceAddon")
  }
  if (row?.source === "INITIAL") return t("admin.orders.detail.sourceInitial")
  return ""
}

const addonPaymentLabel = (value: unknown) => {
  const id = String(value ?? "").trim()
  if (!id || id === "0") return ""
  return t("admin.orders.detail.addonPayment", { id })
}

const ratioText = (value: unknown) => {
  if (value == null || String(value).trim() === "") return "-"
  const amount = Number(value)
  if (!Number.isFinite(amount)) return String(value)
  return `${amount.toFixed(2).replace(/\.00$/, "")}%`
}

const priceLineKind = (value: unknown) => {
  const kind = String(value || "").toUpperCase()
  if (kind === "ATTACH") return t("admin.orders.detail.lineAttach")
  if (kind === "PACKAGE") return t("admin.orders.detail.linePackage")
  return t("admin.orders.detail.lineSku")
}

const parsePriceLines = (coupon: any): OrderPriceLine[] => {
  const rows = Array.isArray(coupon?.lines) ? coupon.lines : []
  return rows.map((line: any, index: number) => {
    const zh = String(locale.value || "").startsWith("zh")
    const name = String((zh ? line?.name : line?.nameEn || line?.name) || "").trim() || "-"
    return {
      key: `${line?.lineType || "line"}-${line?.skuId || line?.attachValueId || line?.packageId || index}`,
      name,
      kind: priceLineKind(line?.lineType),
      quantity: line?.quantity == null ? "" : String(line.quantity),
      catalogText: line?.catalogOriginalWithoutTax == null ? "" : formatMoneyText(line.catalogOriginalWithoutTax),
      originalText: formatMoneyText(line?.originalWithTax),
      originalExclText: formatMoneyText(line?.originalWithoutTax),
      discountedText: formatMoneyText(line?.discountedWithTax),
      discountedExclText: formatMoneyText(line?.discountedWithoutTax),
      discountText: formatMoneyText(line?.discountAmount),
    }
  })
}

const parseCampaign = (item: any): OrderCampaign | null => {
  const campaign = item?.campaign
  if (!campaign || typeof campaign !== "object") return null
  if (campaign.catalogUnitPrice == null && campaign.discountAmountWithoutTax == null) return null
  return {
    name: pickI18nValue(campaign.nameI18n, campaign.name || t("admin.orders.detail.campaign")),
    offer: pickI18nValue(campaign.offerI18n, campaign.offerText || ""),
    status: pickI18nValue(campaign.redemptionStatusI18n, ""),
    quantity: campaign.quantity == null ? "" : String(campaign.quantity),
    catalogText: formatMoneyText(campaign.catalogAmountWithoutTax),
    catalogInclText: formatMoneyText(campaign.catalogAmountWithTax),
    campaignText: formatMoneyText(campaign.campaignAmountWithoutTax),
    campaignInclText: formatMoneyText(campaign.campaignAmountWithTax),
    discountText: formatMoneyText(campaign.discountAmountWithoutTax),
    discountInclText: formatMoneyText(campaign.discountAmountWithTax),
  }
}

const parseMarketing = (item: any): OrderMarketing | null => {
  const coupon = item?.coupon
  if (!coupon || typeof coupon !== "object") return null
  const code = String(coupon.couponCode || "").trim()
  const lines = parsePriceLines(coupon)
  if (!code && coupon.discountAmount == null && !lines.length) return null
  return {
    code,
    name: pickI18nValue(coupon.nameI18n, coupon.name || ""),
    offer: pickI18nValue(coupon.offerI18n, coupon.offerText || ""),
    status: pickI18nValue(coupon.redemptionStatusI18n, ""),
    lines,
    beforeText: formatMoneyText(coupon.amountBeforeDiscount),
    saleText: formatMoneyText(coupon.saleAmountWithoutTax),
    discountText: formatMoneyText(coupon.discountAmount),
    payableText: formatMoneyText(coupon.payableWithoutTax),
    payableTotalText: formatMoneyText(coupon.payableWithTax),
    platformRatioText: ratioText(coupon.platformRatio),
    platformAmountText: formatMoneyText(coupon.platformAmount),
    supplierRatioText: ratioText(coupon.supplierRatio),
    supplierAmountText: formatMoneyText(coupon.supplierAmount),
  }
}

const formatMoneyText = (value: unknown, currency = "AED") => {
  const text = String(value ?? "").trim()
  if (!text) return "-"
  const numeric = Number(text)
  if (!Number.isFinite(numeric)) return text
  const code = String(currency || "AED").trim() || "AED"
  return `${code} ${numeric.toFixed(2)}`
}

const parseMoneyText = (item: any, fields: string[]) => {
  const order = item?.order ?? item?.orderHeader ?? item ?? {}
  for (const field of fields) {
    const value = order?.[field] ?? item?.[field]
    const text = String(value ?? "").trim()
    if (text && text !== "-") {
      return formatMoneyText(value)
    }
  }
  return "-"
}

const parseAmountText = (item: any) => {
  return parseMoneyText(item, [
    "amountText",
    "orderAmount",
    "amountWithTax",
    "totalAmountWithTax",
    "totalAmount",
    "amount",
  ])
}

const paymentTypeText = (row: any) => {
  const map = row?.paymentTypeI18n
  const localized =
    map && typeof map === "object" && !Array.isArray(map)
      ? pickSourceText(map as I18nText)
      : ""
  if (localized) return localized
  if (row?.paymentType === "ADDON") return t("admin.orders.detail.sourceAddon")
  if (row?.paymentType === "INITIAL") return t("admin.orders.detail.sourceInitial")
  return ""
}

const parsePaymentAttachItems = (payment: any): OrderPaymentAttach[] => {
  const rawItems = Array.isArray(payment?.attachItems) ? payment.attachItems : []
  return rawItems.map((item: any) => {
    const quantity = Number(item?.quantity)
    const snapshotName = String(item?.name ?? item?.attachValueName ?? "").trim()
    const englishName = String(item?.nameEn ?? "").trim()
    return {
      name: locale.value === "zh" ? snapshotName || englishName : englishName || snapshotName,
      quantity: Number.isFinite(quantity) ? quantity : null,
      amountWithTaxText: formatMoneyText(item?.amountWithTax, payment?.currency),
    }
  })
}

const parsePayments = (item: any): OrderPaymentRecord[] => {
  const order = item?.order ?? item?.orderHeader ?? item ?? {}
  const rawPayments = Array.isArray(order.payments)
    ? order.payments
    : Array.isArray(item?.payments)
      ? item.payments
      : []
  return rawPayments
    .filter((payment: any) => payment && typeof payment === "object")
    .map((payment: any) => {
      if (payment.typeText && payment.amountWithTaxText && Array.isArray(payment.attachItems)) {
        return payment as OrderPaymentRecord
      }
      const statusCode = normalizeOptionalNumberParam(payment.paymentStatus)
      const addon = String(payment.paymentType ?? "").toUpperCase() === "ADDON"
      const currency = String(payment.currency ?? "AED").trim() || "AED"
      return {
        typeText: paymentTypeText(payment),
        addon,
        addonPaymentId: String(payment.addonPaymentId ?? "").trim(),
        addonPaymentLabel: addonPaymentLabel(payment.addonPaymentId),
        paymentGateway: String(payment.paymentGateway ?? "").trim(),
        paymentMethodDetail: String(payment.paymentMethodDetail ?? "").trim(),
        cardLast4: String(payment.cardLast4 ?? "").trim(),
        receiptUrl: String(payment.receiptUrl ?? "").trim(),
        paymentIntentId: String(payment.paymentIntentId ?? "").trim(),
        statusCode,
        statusText: paymentRecordStatusText(payment.paymentType, statusCode),
        amountWithTaxText: formatMoneyText(payment.amountWithTax, currency),
        amountWithoutTaxText: formatMoneyText(payment.amountWithoutTax, currency),
        taxAmountText: formatMoneyText(payment.taxAmount, currency),
        paidAt: String(payment.paidTime ?? payment.paidAt ?? "").trim(),
        attachItems: parsePaymentAttachItems({ ...payment, currency }),
      }
    })
}

const parseLineItems = (item: any): OrderLineItem[] => {
  const order = item?.order ?? item?.orderHeader ?? item ?? {}
  const rawItems = Array.isArray(order.lineItems)
    ? order.lineItems
    : Array.isArray(item?.lineItems)
      ? item.lineItems
      : []

  return rawItems.map((lineItem: any) => {
    const quantity = Number(lineItem?.quantity)
    const lineType = String(lineItem?.lineType ?? "").trim()
    const snapshotName = String(lineItem?.name ?? "").trim()
    const englishName = String(lineItem?.nameEn ?? "").trim()
    const name = lineType === "attach"
      ? (locale.value === "zh" ? (snapshotName || englishName) : (englishName || snapshotName))
      : (snapshotName || englishName)
    return {
      lineType,
      name,
      quantity: Number.isFinite(quantity) ? quantity : null,
      amountWithTaxText: formatMoneyText(lineItem?.amountWithTax),
      amountWithoutTaxText: formatMoneyText(lineItem?.amountWithoutTax),
      taxAmountText: formatMoneyText(lineItem?.taxAmount),
      sourceText: lineSourceText(lineItem),
      addon: lineItem?.source === "ADDON" || lineItem?.addedAfterPay === true,
      addonPaymentId: String(lineItem?.addonPaymentId ?? "").trim(),
    }
  })
}

const parseRefundInfo = (item: any): OrderRefundInfo | null => {
  const order = item?.order ?? item?.orderHeader ?? item ?? {}
  const raw = order.refundInfo ?? item?.refundInfo
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null
  }
  const refundReason = String(raw.refundReason ?? "").trim()
  const refundReasonI18n =
    raw.refundReasonI18n && typeof raw.refundReasonI18n === "object"
      ? (raw.refundReasonI18n as Record<string, string>)
      : undefined
  return {
    refundReason,
    refundReasonI18n: refundReasonI18n ?? {},
    refundReasonRemark: String(raw.refundReasonRemark ?? "").trim(),
    requestedRefundAmountText: formatMoneyText(raw.requestedRefundAmount),
    requestedAt: String(raw.requestedAt ?? "").trim(),
    refundedAmountText: formatMoneyText(raw.refundedAmount),
    stripeRefundId: String(raw.stripeRefundId ?? "").trim(),
    refundedAt: String(raw.refundedAt ?? "").trim(),
    rejectReason: String(raw.rejectReason ?? "").trim(),
    rejectedAt: String(raw.rejectedAt ?? "").trim(),
  }
}

const readAttentionNotices = (page: any) =>
  Array.isArray(page?.attentionNotices) ? page.attentionNotices : null

const normalizePage = (payload: any) => {
  const root = payload?.data ?? payload ?? {}
  if (Array.isArray(root.list)) {
    return {
      list: root.list,
      total: Number(root.total ?? root.list.length) || root.list.length,
      pageNum: Number(root.pageNum ?? query.pageNum) || query.pageNum,
      pageSize: Number(root.pageSize ?? query.pageSize) || query.pageSize,
      attentionNotices: readAttentionNotices(root),
    }
  }
  if (Array.isArray(root.data?.list)) {
    const pageData = root.data
    return {
      list: pageData.list,
      total:
        Number(pageData.total ?? pageData.list.length) || pageData.list.length,
      pageNum: Number(pageData.pageNum ?? query.pageNum) || query.pageNum,
      pageSize: Number(pageData.pageSize ?? query.pageSize) || query.pageSize,
      attentionNotices: readAttentionNotices(pageData),
    }
  }
  if (Array.isArray(root.data)) {
    return {
      list: root.data,
      total: Number(root.total ?? root.data.length) || root.data.length,
      pageNum: Number(root.pageNum ?? query.pageNum) || query.pageNum,
      pageSize: Number(root.pageSize ?? query.pageSize) || query.pageSize,
      attentionNotices: readAttentionNotices(root),
    }
  }
  return {
    list: [],
    total: 0,
    pageNum: query.pageNum,
    pageSize: query.pageSize,
    attentionNotices: null,
  }
}

const deDuplicateCustomerName = (value: unknown) => {
  const parts = String(value ?? "")
    .trim()
    .split(/\s+/)
    .filter((part) => Boolean(part) && part !== "-")
  if (
    parts.length === 2 &&
    parts[0]?.localeCompare(parts[1] || "", undefined, {
      sensitivity: "accent",
    }) === 0
  ) {
    return parts[0] || ""
  }
  return parts.join(" ")
}

const parseAssignedStaff = (value: unknown): AssignedStaffMember[] => {
  let source = value
  if (typeof source === "string" && source.trim()) {
    try {
      source = JSON.parse(source)
    } catch {
      return []
    }
  }
  if (!Array.isArray(source)) return []
  const seen = new Set<string>()
  const staff: AssignedStaffMember[] = []
  source.forEach((entry, index) => {
    if (!entry || typeof entry !== "object") return
    const item = entry as Record<string, unknown>
    const name = String(item.name ?? "").trim()
    const phone = String(item.phone ?? "").trim()
    if (!name && !phone) return
    const fulfillmentId = normalizeOrderId(item.fulfillmentId)
    const supplierId = item.supplierId ?? null
    const key = String(
      item.id ?? item.adminUserId ?? `${fulfillmentId || "order"}-${name}-${phone}-${index}`,
    )
    if (seen.has(key)) return
    seen.add(key)
    staff.push({
      key,
      name,
      phone,
      fulfillmentId,
      supplierId: supplierId === "" ? null : (supplierId as number | string | null),
    })
  })
  return staff
}

const staffPhoneHref = (phone: string) => {
  const value = String(phone || "").replace(/[^\d+]/g, "")
  return value ? `tel:${value}` : ""
}

const assignStaffVisitTitle = (person: AssignedStaffMember) => {
  const visits = assignTarget.value?.fulfillments ?? []
  if (visits.length < 2 || person.fulfillmentId == null) return ""
  return visits.find((visit) => visit.id === person.fulfillmentId)?.title || ""
}

const staffForVisit = (row: OrderRow, visit: OrderFulfillment) =>
  row.assignedStaff.filter(
    (person) =>
      person.fulfillmentId != null &&
      visit.id != null &&
      person.fulfillmentId === visit.id,
  )

const looseAssignedStaff = (row: OrderRow) => {
  const visitIds = new Set(
    row.fulfillments
      .map((visit) => visit.id)
      .filter((id): id is number => id != null),
  )
  return row.assignedStaff.filter(
    (person) => person.fulfillmentId == null || !visitIds.has(person.fulfillmentId),
  )
}

const staffSupplierName = (row: OrderRow, person: AssignedStaffMember) => {
  if (person.supplierId == null || person.supplierId === "") return ""
  const suppliers = [
    ...row.suppliers,
    ...row.fulfillments.flatMap((visit) => visit.suppliers),
  ]
  const found = suppliers.find((supplier) => String(supplier.id) === String(person.supplierId))
  return found?.supplierName ? supplierOptionLabel(found) : ""
}

const collectAssignedStaff = (order: any, item: any) => {
  const header = Array.isArray(order?.assignedStaff)
    ? order.assignedStaff
    : Array.isArray(item?.assignedStaff)
      ? item.assignedStaff
      : []
  const visits = order?.fulfillmentList ?? item?.fulfillmentList
  const nested = Array.isArray(visits)
    ? visits.flatMap((visit: any) =>
        Array.isArray(visit?.assignedStaff)
          ? visit.assignedStaff.map((person: any) => ({
              ...person,
              fulfillmentId:
                person?.fulfillmentId ?? visit?.id ?? visit?.fulfillmentId,
            }))
          : [],
      )
    : []
  return parseAssignedStaff([...header, ...nested])
}

const parseAssignedSupplierList = (value: unknown): SupplierOption[] => {
  let source = value
  if (typeof source === "string" && source.trim()) {
    try {
      source = JSON.parse(source)
    } catch {
      return []
    }
  }
  if (!Array.isArray(source)) return []
  const seen = new Set<string>()
  const suppliers: SupplierOption[] = []
  source.forEach((entry) => {
    if (!entry || typeof entry !== "object") return
    const item = entry as Record<string, unknown>
    const id = item.supplierId ?? item.id
    if (id === null || id === undefined || id === "") return
    const key = String(id)
    if (seen.has(key)) return
    seen.add(key)
    const status = Number(item.serviceStatus)
    const supplierType = supplierTypeOf(item.supplierType)
    suppliers.push({
      id: id as number | string,
      supplierName: String(item.supplierName ?? item.name ?? "").trim(),
      ...(supplierType ? { supplierType } : {}),
      supplierNo: String(item.supplierNo ?? "").trim(),
      tracked: true,
      serviceStatus: Number.isFinite(status) ? status : 0,
      serviceStatusText: pickI18nValue(item.serviceStatusI18n as I18nText, ""),
      arrivePhotos: photoList(item.arrivePhotos),
      arriveRemark: String(item.arriveRemark ?? "").trim(),
      completePhotos: photoList(item.completePhotos),
      completionEvidenceGroups: item.completionEvidenceGroups,
      completionEvidenceMedia: item.completionEvidenceMedia,
      completeRemark: String(item.completeRemark ?? "").trim(),
    })
  })
  return suppliers
}

const resolveAssignedSuppliers = (
  order: any,
  item: any,
  supplierNameI18n: I18nText,
) => {
  const fallbackId =
    order.supplierId ??
    item.supplierId ??
    order.supplier?.id ??
    item.supplier?.id ??
    null
  const fallbackType = supplierTypeOf(
    order.supplierType ??
      item.supplierType ??
      order.supplier?.supplierType ??
      item.supplier?.supplierType,
  )
  const fallbackName = pickI18nValue(
    supplierNameI18n,
    String(
      order.supplierName ??
        item.supplierName ??
        order.supplier?.supplierName ??
        item.supplier?.supplierName ??
        order.supplier?.name ??
        item.supplier?.name ??
        "",
    ).trim(),
  )
  const assigned = parseAssignedSupplierList(
    order.assignedSuppliers ?? item.assignedSuppliers,
  )
  const existing = Array.isArray(order.suppliers)
    ? (order.suppliers as SupplierOption[])
    : []
  const suppliers = assigned.length
    ? assigned
    : existing.length
      ? existing
      : fallbackId
        ? [{
            id: fallbackId,
            supplierName: fallbackName,
            ...(fallbackType ? { supplierType: fallbackType } : {}),
            arrivePhotos: [],
            arriveRemark: "",
            completePhotos: [],
            completeRemark: "",
          }]
        : []
  const supplierName =
    suppliers
      .map((supplier) => supplier.supplierName)
      .filter(Boolean)
      .join("、") || fallbackName
  return {
    supplierId: suppliers[0]?.id ?? fallbackId ?? null,
    supplierName,
    suppliers,
  }
}

const fulfillmentStatusText = (visit: {
  cancelled: boolean
  completed: boolean
  scheduleStatusText: string
  serviceStatus: number | null
  serviceStatusText: string
}) => {
  if (visit.cancelled) return visit.scheduleStatusText || t("admin.orders.detail.visitCancelled")
  if (visit.completed) return t("admin.orders.serviceProgress.completed")
  return visit.scheduleStatusText || visit.serviceStatusText || supplierProgressLabel({
    id: 0,
    supplierName: "",
    serviceStatus: visit.serviceStatus,
    serviceStatusText: visit.serviceStatusText,
  })
}

const hasCompletionEvidence = (entry: OrderCompletionEvidence) =>
  visibleCompletionEvidence(entry.completionEvidenceGroups, entry.completionEvidenceMedia, entry.completePhotos).length > 0

const visitHasCompletionEvidence = (visit: OrderFulfillment) =>
  hasCompletionEvidence(visit) || visit.suppliers.some(hasCompletionEvidence)

const showVisitCompletionEvidence = (row: OrderRow) =>
  row.packageOrder || !trackedSuppliers(row).some(hasCompletionEvidence)

const visitArrivalPhotos = (visit: OrderFulfillment) => {
  const fromSuppliers = visit.suppliers.flatMap((supplier) => supplier.arrivePhotos ?? [])
  const photos = fromSuppliers.length ? fromSuppliers : visit.arrivePhotos ?? []
  return [...new Set(photos)]
}

const positiveCount = (value: unknown) => {
  const count = Number(value)
  return Number.isFinite(count) && count > 0 ? Math.floor(count) : 0
}

const parseAttentionEvents = (value: unknown): OrderAttentionEvent[] => {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return []
    const row = item as Record<string, unknown>
    const seq = Number(row.seqNo)
    return [{
      eventId: normalizeOrderId(row.eventId),
      kind: String(row.kind || "").trim(),
      phase: String(row.phase || "").trim(),
      seqNo: Number.isFinite(seq) && seq > 0 ? seq : null,
      fulfillmentId: normalizeOrderId(row.fulfillmentId),
      createdAt: String(row.createdAt || "").trim(),
      titleI18n: row.titleI18n && typeof row.titleI18n === "object"
        ? row.titleI18n as Record<string, string>
        : {},
    }]
  })
}

const parseFulfillments = (value: unknown): OrderFulfillment[] => {
  if (!Array.isArray(value)) return []
  return value.map((item, index) => {
    const row = item && typeof item === "object" ? item as Record<string, any> : {}
    const id = normalizeOrderId(row.id ?? row.fulfillmentId)
    const seq = Number(row.seqNo)
    const serviceName = pickI18nValue(
      row.spuNameI18n,
      String(row.spuName || row.serviceName || "").trim(),
    )
    const seqText = Number.isFinite(seq) && seq > 0
      ? t("admin.orders.detail.visitSeq", { seq })
      : ""
    const suppliers = (Array.isArray(row.suppliers) ? row.suppliers : []).map(
      (supplier: any, supplierIndex: number) => ({
        id: supplier?.supplierId ?? supplier?.id ?? `${index}-${supplierIndex}`,
        supplierName: String(supplier?.supplierName || "").trim(),
        supplierType: supplierTypeOf(supplier?.supplierType),
        serviceStatus: normalizeOptionalNumberParam(supplier?.serviceStatus),
        serviceStatusText: pickI18nValue(supplier?.serviceStatusI18n, ""),
        arrivePhotos: photoList(supplier?.arrivePhotos),
        completePhotos: photoList(supplier?.completePhotos),
        completionEvidenceGroups: supplier?.completionEvidenceGroups,
        completionEvidenceMedia: supplier?.completionEvidenceMedia,
      }),
    )
    const scheduleStatus = normalizeOptionalNumberParam(row.scheduleStatus)
    const serviceStatus = normalizeOptionalNumberParam(row.serviceStatus)
    const cancelled = scheduleStatus === 2
    const completed = suppliers.length
      ? suppliers.every((supplier: OrderFulfillmentSupplier) => supplier.serviceStatus === 2)
      : serviceStatus === 2
    const scheduleStatusText = pickI18nValue(row.scheduleStatusI18n, "")
    const serviceStatusText = pickI18nValue(row.serviceStatusI18n, "")
    const addressText = [row.serviceAddress, row.building, row.roomNo, row.community]
      .map((part) => String(part || "").trim())
      .filter(Boolean)
      .join(" · ")
    const parsed = {
      cancelled,
      completed,
      scheduleStatusText,
      serviceStatus,
      serviceStatusText,
    }
    return {
      key: String(id || row.fulfillmentNo || `${index}`),
      id,
      title: [seqText, serviceName || String(row.fulfillmentNo || "").trim()]
        .filter(Boolean)
        .join(" · "),
      scheduleText: String(
        row.serviceDateTime || row.serviceTimeDisplay || row.serviceDate || "",
      ).trim(),
      addressText,
      statusText: fulfillmentStatusText(parsed),
      supplierName: String(row.supplierName || "").trim(),
      suppliers,
      arrivePhotos: photoList(row.arrivePhotos),
      arriveRemark: String(row.arriveRemark || "").trim(),
      completePhotos: photoList(row.completePhotos),
      completionEvidenceGroups: row.completionEvidenceGroups,
      completionEvidenceMedia: row.completionEvidenceMedia,
      cancelled,
      completed,
      assignable: !cancelled && !completed,
    }
  })
}

const settlementMoney = (
  row: Record<string, unknown>,
  prefix: "sku" | "addon" | "total" | "amount",
): SettlementMoney => {
  if (prefix === "amount") {
    return {
      withTax: formatMoneyText(row.amountWithTax),
      withoutTax: formatMoneyText(row.amountWithoutTax),
      tax: formatMoneyText(row.taxAmount),
    }
  }
  return {
    withTax: formatMoneyText(row[`${prefix}AmountWithTax`]),
    withoutTax: formatMoneyText(row[`${prefix}AmountWithoutTax`]),
    tax: formatMoneyText(row[`${prefix}TaxAmount`]),
  }
}

const settlementQuoteModeLabel = (row: Record<string, unknown>) => {
  const localized = pickI18nValue(row.quoteModeI18n as I18nText, "")
  if (localized) return localized
  const mode = Number(row.quoteMode)
  if (mode === 1) return t("admin.orders.detail.settlementQuoteFixed")
  if (mode === 2) return t("admin.orders.detail.settlementQuoteHourly")
  if (mode === 3) return t("admin.orders.detail.settlementQuotePersonHour")
  if (mode === 4) return t("admin.orders.detail.settlementQuoteQuantity")
  return ""
}

const settlementMaterialText = (value: unknown) => {
  if (value === true || value === 1 || value === "1") {
    return t("admin.orders.detail.settlementWithMaterial")
  }
  if (value === false || value === 0 || value === "0") {
    return t("admin.orders.detail.settlementWithoutMaterial")
  }
  return ""
}

const settlementOptionalMoney = (value: unknown) => {
  if (value == null || value === "") return ""
  const text = formatMoneyText(value)
  return text === "-" ? "" : text
}

const settlementCount = (value: unknown) => {
  if (value == null || value === "") return null
  const numeric = Number(value)
  return Number.isFinite(numeric) ? numeric : null
}

const parseSupplierSettlements = (
  value: unknown,
  fulfillments: unknown,
  packageItems: unknown,
): SupplierSettlement[] => {
  if (!Array.isArray(value)) return []
  const visits = Array.isArray(fulfillments) && fulfillments.some((visit) =>
    visit && typeof visit === "object" && "title" in visit && "assignable" in visit,
  )
    ? fulfillments as OrderFulfillment[]
    : parseFulfillments(fulfillments)
  const items = Array.isArray(packageItems) ? packageItems : []
  return value.flatMap((entry, index) => {
    if (!entry || typeof entry !== "object") return []
    const row = entry as Record<string, unknown>
    const supplierId = normalizeOrderId(row.supplierId)
    const supplierType = Number(row.supplierType)
    const typeLabel = supplierType === 2
      ? t("admin.orders.form.individualSupplier")
      : supplierType === 1
        ? t("admin.orders.form.companySupplier")
        : ""
    const material = settlementMaterialText(row.withMaterial)
    return [{
      key: String(supplierId || row.supplierNo || index),
      supplierName: String(row.supplierName || "").trim(),
      supplierMeta: [String(row.supplierNo || "").trim(), typeLabel, material]
        .filter(Boolean)
        .join(" · "),
      sku: settlementMoney(row, "sku"),
      addon: settlementMoney(row, "addon"),
      total: settlementMoney(row, "total"),
      items: (Array.isArray(row.items) ? row.items : []).flatMap((item, itemIndex) => {
        if (!item || typeof item !== "object") return []
        const line = item as Record<string, unknown>
        const lineType = String(line.lineType || "").trim().toLowerCase()
        return [{
          key: `${supplierId || index}-${lineType}-${itemIndex}`,
          lineLabel: lineType === "attach"
            ? t("admin.orders.detail.settlementLineAttach")
            : t("admin.orders.detail.settlementLineSku"),
          quoteModeLabel: settlementQuoteModeLabel(line),
          quotePriceText: settlementOptionalMoney(line.quotePrice),
          unitPriceText: settlementOptionalMoney(line.unitPrice),
          unitPriceWithMaterialText: settlementOptionalMoney(line.unitPriceWithMaterial),
          unitPriceWithoutMaterialText: settlementOptionalMoney(line.unitPriceWithoutMaterial),
          unitRateText: settlementOptionalMoney(line.unitRate),
          quantity: settlementCount(line.quantity),
          staffCount: settlementCount(line.staffCount),
          serviceHours: settlementCount(line.serviceHours),
          withMaterialText: settlementMaterialText(line.withMaterial),
          amountWithTaxText: formatMoneyText(line.amountWithTax),
          amountWithoutTaxText: formatMoneyText(line.amountWithoutTax),
          taxAmountText: formatMoneyText(line.taxAmount),
          formula: String(line.formula || "").trim(),
        }]
      }),
      visits: (Array.isArray(row.visits) ? row.visits : []).flatMap((visit, visitIndex) => {
        if (!visit || typeof visit !== "object") return []
        const line = visit as Record<string, unknown>
        const fulfillmentId = normalizeOrderId(line.fulfillmentId)
        const seq = settlementCount(line.seqNo)
        const totalTimes = settlementCount(line.totalTimes)
        const scheduledVisit = fulfillmentId == null
          ? null
          : visits.find((item) => item.id === fulfillmentId)
        const skuId = normalizeOrderId(line.skuId)
        const packageItemId = normalizeOrderId(line.packageItemId)
        const matchedItem = items.find((item) => {
          if (!item || typeof item !== "object") return false
          const packageItem = item as Record<string, unknown>
          if (packageItemId != null && normalizeOrderId(packageItem.id ?? packageItem.packageItemId) === packageItemId) {
            return true
          }
          return skuId != null && normalizeOrderId(packageItem.skuId) === skuId
        }) as Record<string, unknown> | undefined
        const scheduledName = scheduledVisit?.title?.includes(" · ")
          ? scheduledVisit.title.slice(scheduledVisit.title.indexOf(" · ") + 3)
          : ""
        const serviceName = scheduledName
          || pickI18nValue(matchedItem?.spuNameI18n as I18nText, String(matchedItem?.spuName || "").trim())
        const seqLabel = seq != null && totalTimes != null
          ? t("admin.orders.detail.settlementVisitOf", { seq, total: totalTimes })
          : seq != null
            ? t("admin.orders.detail.visitSeq", { seq })
            : ""
        return [{
          key: `${supplierId || index}-${fulfillmentId || "open"}-${seq || visitIndex}-${skuId || visitIndex}`,
          title: [seqLabel, serviceName].filter(Boolean).join(" · ")
            || t("admin.orders.detail.settlementVisit"),
          scheduled: fulfillmentId != null,
          sku: settlementMoney(line, "sku"),
          addon: settlementMoney(line, "addon"),
          total: settlementMoney(line, "amount"),
        }]
      }),
    }]
  })
}

const normalizeOrderSource = (value: unknown) => {
  const text = String(value ?? "").trim().toUpperCase()
  if (text === "APP" || text === "2") return "APP"
  if (text === "WEB" || text === "1") return "WEB"
  return ""
}

const orderSourceLabel = (source: unknown) => {
  const code = normalizeOrderSource(source)
  if (code === "APP") return t("admin.orders.table.sourceApp")
  if (code === "WEB") return t("admin.orders.table.sourceWeb")
  return ""
}

const acceptStatusFallback = (status: number | null) => {
  if (status == null) return ""
  return acceptStatusOptions.value.find((item) => item.value === status)?.label || ""
}

const acceptListFields = (order: any, item: any) => {
  const acceptStatus = parseAcceptStatus(order.acceptStatus ?? item.acceptStatus)
  const tags = orderTagsForDisplay(
    parseOrderTags(order.tags ?? item.tags, (map, fallback) => pickI18nValue(map, fallback)),
    normalizeBoolean(order.urgent ?? item.urgent),
    t("admin.orders.table.urgent"),
  )
  const packageTotalTimes = parsePackageTimes(order.packageTotalTimes ?? item.packageTotalTimes)
  const packageCurrentSeq = parsePackageTimes(order.packageCurrentSeq ?? item.packageCurrentSeq)
  return {
    tags,
    acceptStatus,
    acceptStatusText: pickI18nValue(
      (order.acceptStatusI18n ?? item.acceptStatusI18n ?? {}) as I18nText,
      acceptStatusFallback(acceptStatus),
    ),
    acceptStatusDesc: pickI18nValue(
      (order.acceptStatusDescI18n ?? item.acceptStatusDescI18n ?? {}) as I18nText,
      "",
    ),
    packageTotalTimes,
    packageCurrentSeq,
    packageVisitText: packageVisitLabel(packageTotalTimes, packageCurrentSeq, {
      both: (current, total) => t("admin.orders.table.packageTimes", { current, total }),
      totalOnly: (total) => t("admin.orders.table.packageTimesTotal", { total }),
    }),
  }
}

const parseOrderRow = (item: any): OrderRow => {
  const order = item?.order ?? item?.orderHeader ?? item ?? {}
  const orderId = normalizeOrderId(
    order.orderId ?? item.orderId ?? order.id ?? item.id,
  )
  const rawOrderStatus =
    order.orderStatus ?? item.orderStatus ?? order.status ?? item.status
  const rawPaymentStatus =
    order.paymentStatus ??
    item.paymentStatus ??
    order.payStatus ??
    item.payStatus
  const productNameI18n = (order.productNameI18n ??
    item.productNameI18n ??
    {}) as I18nText
  const orderStatusNameI18n = (order.orderStatusNameI18n ??
    item.orderStatusNameI18n ??
    {}) as I18nText
  const paymentStatusNameI18n = (order.paymentStatusNameI18n ??
    item.paymentStatusNameI18n ??
    {}) as I18nText
  const supplierNameI18n = (order.supplierNameI18n ??
    item.supplierNameI18n ??
    order.supplier?.nameI18n ??
    item.supplier?.nameI18n ??
    {}) as I18nText
  const cancellationReasonI18n = (order.cancelReasonI18n ??
    item.cancelReasonI18n ??
    order.cancellationReasonI18n ??
    item.cancellationReasonI18n ??
    {}) as I18nText
  const orderStatusCode = normalizeCode(rawOrderStatus, orderStatusNameMap)
  const paymentStatusCode = normalizeCode(
    rawPaymentStatus,
    paymentStatusNameMap,
  )
  const contactCustomerName = [
    order.firstName ?? item.firstName,
    order.lastName ?? item.lastName,
  ]
    .map(normalizeCustomerNamePart)
    .filter(Boolean)
    .join(" ")
  const resolvedCustomerName = deDuplicateCustomerName(
    order.customerName ??
      item.customerName ??
      order.contactName ??
      item.contactName ??
      order.recipientName ??
      item.recipientName ??
      (contactCustomerName || undefined) ??
      order.userName ??
      item.userName ??
      order.user?.name ??
      item.user?.name ??
      "",
  )

  return {
    orderId,
    id: orderId ?? String(order.orderNo ?? item.orderNo ?? ""),
    orderNo: String(order.orderNo ?? item.orderNo ?? "").trim(),
    orderSource: normalizeOrderSource(order.orderSource ?? item.orderSource),
    packageOrder: isPackageOrderRecord(order, item),
    packageView: order.packageView ?? item.packageView ?? order.packageDetail ?? item.packageDetail ?? null,
    bookingFulfilmentStatus: order.bookingFulfilmentStatus ?? item.bookingFulfilmentStatus ?? null,
    canMarkFulfilmentUnavailable: normalizeBoolean(
      order.canMarkFulfilmentUnavailable ?? item.canMarkFulfilmentUnavailable,
    ),
    quoteMode: optionalOrderNumber(order.quoteMode ?? item.quoteMode),
    withMaterial: optionalOrderBoolean(order.withMaterial ?? item.withMaterial),
    staffCount: optionalOrderNumber(order.staffCount ?? item.staffCount),
    serviceHours: optionalOrderNumber(order.serviceHours ?? item.serviceHours),
    fulfillments: parseFulfillments(
      order.fulfillmentList ??
        item.fulfillmentList ??
        order.packageView?.fulfillmentList ??
        item.packageView?.fulfillmentList,
    ),
    assignedStaff: collectAssignedStaff(order, item),
    supplierSettlements: parseSupplierSettlements(
      order.supplierSettlements ?? item.supplierSettlements,
      order.fulfillmentList ??
        item.fulfillmentList ??
        order.packageView?.fulfillmentList ??
        item.packageView?.fulfillmentList,
      order.packageView?.packageItems ??
        item.packageView?.packageItems ??
        order.packageDetail?.packageItems ??
        item.packageDetail?.packageItems,
    ),
    userPhone: String(
      order.userPhone ?? item.userPhone ?? order.phone ?? item.phone ?? "",
    ).trim(),
    contactPhone: String(
      order.contactPhone ??
        item.contactPhone ??
        order.recipientPhone ??
        item.recipientPhone ??
        "",
    ).trim(),
    firstName: normalizeCustomerNamePart(order.firstName ?? item.firstName),
    lastName: normalizeCustomerNamePart(order.lastName ?? item.lastName),
    customerName: resolvedCustomerName,
    customerEmail: String(
      order.customerEmail ??
        item.customerEmail ??
        order.userEmail ??
        item.userEmail ??
        order.contactEmail ??
        item.contactEmail ??
        order.email ??
        item.email ??
        order.user?.email ??
        item.user?.email ??
        "",
    ).trim(),
    contactEmail: String(
      order.contactEmail ??
        item.contactEmail ??
        order.recipientEmail ??
        item.recipientEmail ??
        "",
    ).trim(),
    userEmail: String(
      order.userEmail ??
        item.userEmail ??
        order.customerEmail ??
        item.customerEmail ??
        order.user?.email ??
        item.user?.email ??
        "",
    ).trim(),
    customerRemark: String(
      order.customerRemark ??
        item.customerRemark ??
        order.bookingRemark ??
        item.bookingRemark ??
        order.customerNotes ??
        item.customerNotes ??
        order.remark ??
        item.remark ??
        "",
    ).trim(),
    additionalNotes: String(
      order.additionalNotes ?? item.additionalNotes ?? "",
    ).trim(),
    cancelReason: pickI18nValue(
      cancellationReasonI18n,
      String(
        order.cancelReason ??
          item.cancelReason ??
          order.cancellationReason ??
          item.cancellationReason ??
          order.cancelledReason ??
          item.cancelledReason ??
          "",
      ).trim(),
    ),
    cancelReasonRemark: String(
      order.cancelReasonRemark ??
        item.cancelReasonRemark ??
        order.cancellationRemark ??
        item.cancellationRemark ??
        order.cancelRemark ??
        item.cancelRemark ??
        "",
    ).trim(),
    cancelledAt: String(
      order.cancelledAt ??
        item.cancelledAt ??
        order.canceledAt ??
        item.canceledAt ??
        order.cancelTime ??
        item.cancelTime ??
        "",
    ).trim(),
    serviceAddress: String(
      order.serviceAddress ??
        item.serviceAddress ??
        order.fullAddress ??
        item.fullAddress ??
        order.address ??
        item.address ??
        "",
    ).trim(),
    building: String(order.building ?? item.building ?? "").trim(),
    roomNo: String(order.roomNo ?? item.roomNo ?? "").trim(),
    community: String(order.community ?? item.community ?? "").trim(),
    rescheduled: normalizeBoolean(order.rescheduled ?? item.rescheduled),
    rescheduleRead: normalizeBoolean(
      order.rescheduleRead ?? item.rescheduleRead,
    ),
    attentionUnread: normalizeBoolean(order.attentionUnread ?? item.attentionUnread),
    attentionCount: positiveCount(order.attentionCount ?? item.attentionCount),
    attentionKind: String(order.attentionKind ?? item.attentionKind ?? "").trim(),
    attentionSeq: Number.isFinite(Number(order.attentionSeq ?? item.attentionSeq))
      ? Number(order.attentionSeq ?? item.attentionSeq)
      : null,
    attentionPhase: String(order.attentionPhase ?? item.attentionPhase ?? "").trim(),
    attentionTitleI18n: (order.attentionTitleI18n ?? item.attentionTitleI18n ?? {}) as Record<string, string>,
    attentionEvents: parseAttentionEvents(order.attentionEvents ?? item.attentionEvents),
    urgent: normalizeBoolean(order.urgent ?? item.urgent),
    ...acceptListFields(order, item),
    rescheduleChanges: parseRescheduleChanges(
      order.rescheduleChanges ?? item.rescheduleChanges,
    ),
    ...resolveAssignedSuppliers(order, item, supplierNameI18n),
    productName: pickI18nValue(
      productNameI18n,
      String(
        order.productName ??
          item.productName ??
          order.spuName ??
          item.spuName ??
          "",
      ).trim(),
    ),
    adminRemark: String(order.adminRemark ?? item.adminRemark ?? "").trim(),
    specDescText: parseSpecDescText(item),
    specRemarkText: parseSpecRemarkText(item),
    ...parseAttachDetails(item),
    serviceTime: String(
      order.serviceTime ??
        item.serviceTime ??
        order.serviceDateTime ??
        item.serviceDateTime ??
        "",
    ).trim(),
    timeRange: normalizeOptionalNumberParam(order.timeRange ?? item.timeRange),
    orderStatusCode,
    paymentStatusCode,
    orderStatusText: pickI18nValue(
      orderStatusNameI18n,
      orderStatusCode === null
        ? String(rawOrderStatus ?? "").trim() || "-"
        : getOrderStatusText(orderStatusCode),
    ),
    packageAppointmentStatus: pickI18nValue(
      (order.packageAppointmentStatusI18n ??
        item.packageAppointmentStatusI18n ??
        {}) as I18nText,
      "",
    ).trim(),
    paymentStatusText: pickI18nValue(
      paymentStatusNameI18n,
      paymentStatusCode === null
        ? String(rawPaymentStatus ?? "").trim() || "-"
        : getPaymentStatusText(paymentStatusCode),
    ),
    paymentIntentId: String(
      order.paymentIntentId ??
        item.paymentIntentId ??
        order.paymentIntentld ??
        item.paymentIntentld ??
        "",
    ).trim(),
    paymentMethod: String(
      order.paymentMethodName ??
        item.paymentMethodName ??
        order.paymentMethod ??
        item.paymentMethod ??
        "",
    ).trim(),
    paymentMethodDetail: String(
      order.paymentMethodDetail ?? item.paymentMethodDetail ?? "",
    ).trim(),
    paymentGateway: String(
      order.paymentGateway ??
        item.paymentGateway ??
        order.paymentChannelName ??
        item.paymentChannelName ??
        order.paymentChannel ??
        item.paymentChannel ??
        "",
    ).trim(),
    cardLast4: String(order.cardLast4 ?? item.cardLast4 ?? "").trim(),
    paidAt: String(
      order.paidTime ??
        item.paidTime ??
        order.paymentTime ??
        item.paymentTime ??
        order.payTime ??
        item.payTime ??
        "",
    ).trim(),
    receiptUrl: String(
      order.receiptUrl ??
        item.receiptUrl ??
        order.payment?.receiptUrl ??
        item.payment?.receiptUrl ??
        "",
    ).trim(),
    payments: parsePayments(item),
    serviceAmountText: parseMoneyText(item, [
      "serviceAmountWithTax",
      "serviceAmount",
      "baseAmountWithTax",
      "baseAmount",
      "skuAmount",
    ]),
    subtotalText: parseMoneyText(item, [
      "subtotalText",
      "subtotal",
      "subtotalAmount",
      "amountWithoutTax",
    ]),
    taxText: parseMoneyText(item, ["taxText", "taxAmount", "vatAmount", "vat"]),
    amountText: parseAmountText(item),
    marketing: parseMarketing(item),
    campaign: parseCampaign(item),
    createdAt: String(
      order.orderTime ??
        item.orderTime ??
        order.createTime ??
        item.createTime ??
        "",
    ).trim(),
    lineItems: parseLineItems(item),
    refundInfo: parseRefundInfo(item),
  }
}

const preferPopulatedText = (primary: string, fallback: string) => {
  const value = String(primary ?? "").trim()
  return value && value !== "-" ? value : fallback
}

const normalizeOrderDetail = (payload: any, fallback: OrderRow): OrderRow => {
  const root = payload?.data ?? payload ?? {}
  const detailCustomerName = deDuplicateCustomerName(
    [root.firstName, root.lastName]
      .map(normalizeCustomerNamePart)
      .filter(Boolean)
      .join(" ") ||
      String(
        root.customerName ?? root.contactName ?? root.recipientName ?? "",
      ).trim() ||
      fallback.customerName,
  )
  const rawLineItems = Array.isArray(root.lineItems) ? root.lineItems : []
  const sumLineItemAmount = (
    field: "amountWithTax" | "amountWithoutTax" | "taxAmount",
  ) => {
    const values = rawLineItems
      .map((lineItem: any) => Number(lineItem?.[field]))
      .filter((value: number) => Number.isFinite(value))
    return values.length
      ? values.reduce((total: number, value: number) => total + value, 0)
      : undefined
  }
  const attachItems = Array.isArray(root.attachItems)
    ? root.attachItems
    : fallback.attachDetailsText && fallback.attachDetailsText !== "-"
      ? [fallback.attachDetailsText]
      : []
  const parsed = parseOrderRow({
    ...fallback,
    ...root,
    orderId: root.orderId ?? fallback.orderId,
    orderNo: root.orderNo ?? fallback.orderNo,
    productName: fallback.productName || root.productName,
    specDesc: root.specDesc ?? fallback.specDescText,
    attachItems,
    serviceAddress: root.serviceAddress ?? fallback.serviceAddress,
    building: root.building ?? fallback.building,
    roomNo: root.roomNo ?? fallback.roomNo,
    community: root.community ?? fallback.community,
    rescheduled: root.rescheduled ?? fallback.rescheduled,
    rescheduleRead: root.rescheduleRead ?? fallback.rescheduleRead,
    urgent: root.urgent ?? fallback.urgent,
    tags: root.tags ?? fallback.tags,
    acceptStatus: root.acceptStatus ?? fallback.acceptStatus,
    acceptStatusI18n: root.acceptStatusI18n ?? fallback.acceptStatusI18n,
    acceptStatusDescI18n: root.acceptStatusDescI18n ?? fallback.acceptStatusDescI18n,
    packageTotalTimes: root.packageTotalTimes ?? fallback.packageTotalTimes,
    packageCurrentSeq: root.packageCurrentSeq ?? fallback.packageCurrentSeq,
    serviceTime: root.serviceTime ?? fallback.serviceTime,
    timeRange: root.timeRange ?? fallback.timeRange,
    contactPhone: root.contactPhone ?? fallback.contactPhone,
    contactEmail: root.contactEmail ?? fallback.contactEmail,
    firstName: normalizeCustomerNamePart(root.firstName) || fallback.firstName,
    lastName: normalizeCustomerNamePart(root.lastName) || fallback.lastName,
    customerName: detailCustomerName,
    customerEmail: root.userEmail ?? fallback.customerEmail,
    userEmail: root.userEmail ?? fallback.userEmail,
    customerRemark: root.remark ?? fallback.customerRemark,
    cancelReason:
      root.cancelReason ?? root.cancellationReason ?? fallback.cancelReason,
    cancelReasonRemark:
      root.cancelReasonRemark ??
      root.cancellationRemark ??
      fallback.cancelReasonRemark,
    cancelledAt:
      root.cancelledAt ??
      root.canceledAt ??
      root.cancelTime ??
      fallback.cancelledAt,
    orderTime: root.orderTime ?? fallback.createdAt,
    paymentGateway: root.paymentGateway ?? fallback.paymentGateway,
    paymentMethod: fallback.paymentMethod,
    paymentMethodDetail:
      root.paymentMethodDetail ?? fallback.paymentMethodDetail,
    cardLast4: root.cardLast4 ?? fallback.cardLast4,
    paidTime: root.paidTime ?? fallback.paidAt,
    receiptUrl:
      root.receiptUrl ?? root.payment?.receiptUrl ?? fallback.receiptUrl,
    amountWithTax:
      root.amountWithTax ??
      sumLineItemAmount("amountWithTax") ??
      fallback.amountText,
    amountWithoutTax:
      root.amountWithoutTax ??
      sumLineItemAmount("amountWithoutTax") ??
      fallback.subtotalText,
    taxAmount:
      root.taxAmount ?? sumLineItemAmount("taxAmount") ?? fallback.taxText,
    orderStatus: root.orderStatus ?? fallback.orderStatusCode,
    paymentStatus: root.paymentStatus ?? fallback.paymentStatusCode,
    assignedStaff: Array.isArray(root.assignedStaff)
      ? root.assignedStaff
      : fallback.assignedStaff,
  })
  const lineItems = parsed.lineItems.map((lineItem) => {
    const type = lineItem.lineType.toUpperCase()
    if (
      fallback.productName &&
      (type.includes("SERVICE") ||
        type.includes("PRODUCT") ||
        type.includes("SKU"))
    ) {
      return { ...lineItem, name: fallback.productName }
    }
    return lineItem
  })
  const serviceLineItem =
    lineItems.find((lineItem) => {
      const type = lineItem.lineType.toUpperCase()
      return (
        type.includes("SERVICE") ||
        type.includes("PRODUCT") ||
        type.includes("SKU")
      )
    }) ??
    lineItems.find((lineItem) => {
      const type = lineItem.lineType.toUpperCase()
      return !type.includes("ADD") && !type.includes("ATTACH")
    })

  return {
    ...fallback,
    ...parsed,
    orderStatusCode: parsed.orderStatusCode ?? fallback.orderStatusCode,
    paymentStatusCode: parsed.paymentStatusCode ?? fallback.paymentStatusCode,
    orderStatusText: preferPopulatedText(
      parsed.orderStatusText,
      fallback.orderStatusText,
    ),
    paymentStatusText: preferPopulatedText(
      parsed.paymentStatusText,
      fallback.paymentStatusText,
    ),
    paymentIntentId: preferPopulatedText(
      parsed.paymentIntentId,
      fallback.paymentIntentId,
    ),
    supplierName: preferPopulatedText(
      parsed.supplierName,
      fallback.supplierName,
    ),
    serviceAmountText: serviceLineItem
      ? serviceLineItem.amountWithTaxText
      : preferPopulatedText(
          parsed.serviceAmountText,
          fallback.serviceAmountText,
        ),
    lineItems,
    supplierSettlements: parseSupplierSettlements(
      root.supplierSettlements,
      parsed.fulfillments,
      root.packageView?.packageItems ?? root.packageDetail?.packageItems,
    ),
  }
}

const normalizeOptionalParam = (value: unknown) => {
  if (value === null || value === undefined) return ""
  const text = String(value).trim()
  if (!text) return ""
  const lower = text.toLowerCase()
  if (lower === "undefined" || lower === "null") return ""
  return text
}

const normalizeOptionalNumberParam = (value: unknown): number | null => {
  if (value === null || value === undefined || value === "") return null
  const num = Number(value)
  return Number.isFinite(num) ? num : null
}

const requestPayload = computed(() => {
  const payload: Record<string, any> = {
    pageNum: query.pageNum,
    pageSize: query.pageSize,
  }

  const orderNo = normalizeOptionalParam(query.orderNo)
  if (orderNo) payload.orderNo = orderNo

  const customerName = normalizeOptionalParam(query.customerName)
  if (customerName) payload.customerName = customerName

  const contactPhone = normalizeOptionalParam(query.contactPhone)
  if (contactPhone) payload.contactPhone = contactPhone

  if (query.productIds.length) payload.productIds = [...query.productIds]

  const [rawServiceTimeStart = "", rawServiceTimeEnd = ""] = Array.isArray(
    query.serviceTimeRange,
  )
    ? query.serviceTimeRange
    : ["", ""]
  const serviceTimeStart = normalizeOptionalParam(rawServiceTimeStart)
  const serviceTimeEnd = normalizeOptionalParam(rawServiceTimeEnd)
  if (serviceTimeStart) payload.serviceTimeStart = serviceTimeStart
  if (serviceTimeEnd) payload.serviceTimeEnd = serviceTimeEnd

  if (query.orderStatuses.length) {
    payload.orderStatuses = query.orderStatuses.filter(Number.isInteger)
  }

  if (query.paymentStatuses.length) {
    payload.paymentStatuses = query.paymentStatuses.filter(Number.isInteger)
  }

  if (query.acceptStatuses.length) {
    payload.acceptStatuses = query.acceptStatuses.filter((value) =>
      Number.isInteger(value) && value >= 0 && value <= 7,
    )
  }

  payload.rescheduleFilter = query.rescheduleFilter
  if (query.packageOrder === "true") payload.packageOrder = true
  if (query.packageOrder === "false") payload.packageOrder = false
  if (query.serviceTimeSort) {
    payload.sortField = "serviceTime"
    payload.sortOrder =
      query.serviceTimeSort === "SERVICE_TIME_ASC" ? "ASC" : "DESC"
  }

  return payload
})

const sortOrdersByServiceTime = (rows: OrderRow[]) => {
  const pin = (left: OrderRow, right: OrderRow) => {
    const leftPin = hasUnreadOrderAttention(left) ? 0 : 1
    const rightPin = hasUnreadOrderAttention(right) ? 0 : 1
    return leftPin - rightPin
  }
  if (!query.serviceTimeSort) {
    return [...rows].sort(pin)
  }

  const direction = query.serviceTimeSort === "SERVICE_TIME_ASC" ? 1 : -1
  return [...rows].sort((left, right) => {
    const pinned = pin(left, right)
    if (pinned) return pinned
    // The server has already ordered pinned changes by their event time.
    if (hasUnreadOrderAttention(left)) return 0
    const leftDate = parseServiceDate(left.serviceTime)
    const rightDate = parseServiceDate(right.serviceTime)
    if (!leftDate && !rightDate) return 0
    if (!leftDate) return 1
    if (!rightDate) return -1
    return (leftDate.getTime() - rightDate.getTime()) * direction
  })
}

const customerOrderNumber = () => {
  const value = route.query.customerOrderNo
  return typeof value === "string" ? value.trim() : ""
}

let ordersRequestId = 0
const fetchOrders = async (linkedOrderNo = "") => {
  const requestId = ++ordersRequestId
  const payload = requestPayload.value
  const isCurrent = () => requestId === ordersRequestId && (!linkedOrderNo || (
    customerOrderNumber() === linkedOrderNo && query.orderNo === linkedOrderNo && hasAdminMenuAccess("/admin/orders")
  ))
  tableLoading.value = true
  try {
    let parsed = normalizePage(await page(payload))
    if (!isCurrent()) return
    let rows: OrderRow[] = parsed.list.map(parseOrderRow)
    let linkedRow: OrderRow | undefined
    if (linkedOrderNo) {
      // 服务端按订单号模糊查询，也可能匹配数字 ID。仅精确命中的订单才能自动打开并标记已读。
      const matches = (row: OrderRow) => row.orderNo === linkedOrderNo && Number.isSafeInteger(row.orderId)
      linkedRow = rows.find(matches)
      // 限制宽泛查询的自动翻页次数，未命中时保留第一页供人工查找。
      const lastPage = Math.min(10, Math.ceil(parsed.total / parsed.pageSize))
      for (let pageNum = 2; !linkedRow && pageNum <= lastPage; pageNum++) {
        const result = normalizePage(await page({ ...payload, pageNum }))
        if (!isCurrent()) return
        if (!result.list.length) break
        const candidates: OrderRow[] = result.list.map(parseOrderRow)
        linkedRow = candidates.find(matches)
        if (linkedRow) {
          parsed = { ...result, pageNum }
          rows = candidates
        }
      }
    }
    // 未读置顶由服务端排好。这里不再按创建时间重排。
    orders.value = query.serviceTimeSort ? sortOrdersByServiceTime(rows) : rows
    attentionNotices.value = Array.isArray(parsed.attentionNotices)
      ? parsed.attentionNotices.slice(0, 8).map((item: any) => ({
          orderId: Number.isFinite(Number(item?.orderId)) ? Number(item.orderId) : null,
          orderNo: String(item?.orderNo || ""),
          productName: String(item?.productName || ""),
          kind: String(item?.kind || "reschedule"),
          phase: String(item?.phase || ""),
          seqNo: Number.isFinite(Number(item?.seqNo)) ? Number(item.seqNo) : null,
          serviceDate: String(item?.serviceDate || ""),
        }))
      : orders.value.filter(hasUnreadOrderAttention).slice(0, 8).map((row) => ({
          orderId: row.orderId,
          orderNo: row.orderNo,
          productName: row.productName,
          kind: row.attentionKind || "reschedule",
          phase: row.attentionPhase,
          seqNo: row.attentionSeq,
          serviceDate: row.serviceTime,
        }))
    total.value = parsed.total
    query.pageNum = parsed.pageNum
    query.pageSize = parsed.pageSize
    if (linkedRow && !detailDrawerVisible.value) void openOrderDetail(linkedRow)
  } catch (error: any) {
    if (isCurrent()) ElMessage.error(error?.message || t("admin.orders.message.fetchFailed"))
  } finally {
    if (requestId === ordersRequestId) tableLoading.value = false
  }
}

const openRemarkDialog = (row: OrderRow) => {
  if (!row.orderId) {
    ElMessage.warning(t("admin.orders.message.remarkOrderIdMissing"))
    return
  }
  remarkForm.orderId = row.orderId
  remarkForm.orderNo = row.orderNo
  remarkForm.adminRemark = row.adminRemark || ""
  remarkDialogVisible.value = true
}

const submitRemark = async () => {
  if (!remarkForm.orderId) {
    ElMessage.warning(t("admin.orders.message.remarkOrderIdMissing"))
    return
  }
  remarkSubmitting.value = true
  try {
    await updateAdminRemark({
      orderId: remarkForm.orderId,
      adminRemark: remarkForm.adminRemark || "",
    })
    ElMessage.success(t("admin.orders.message.remarkSaveSuccess"))
    remarkDialogVisible.value = false
    const target = orders.value.find(
      (item) => item.orderId === remarkForm.orderId,
    )
    if (target) target.adminRemark = remarkForm.adminRemark || ""
  } catch (error: any) {
    ElMessage.error(
      error?.message || t("admin.orders.message.remarkSaveFailed"),
    )
  } finally {
    remarkSubmitting.value = false
  }
}

const normalizeSupplierOptions = (payload: any): SupplierOption[] => {
  const root = payload?.data ?? payload ?? {}
  const records = Array.isArray(root)
    ? root
    : Array.isArray(root.list)
      ? root.list
      : Array.isArray(root.records)
        ? root.records
        : Array.isArray(root.options)
          ? root.options
          : Array.isArray(root.data)
            ? root.data
            : []

  return records
    .map((item: any) => {
      const supplier = item?.supplier ?? item ?? {}
      const id =
        supplier.id ??
        supplier.supplierId ??
        supplier.value ??
        item?.id ??
        item?.supplierId ??
        item?.value
      const nameI18n = (supplier.nameI18n ??
        supplier.supplierNameI18n ??
        item?.nameI18n ??
        item?.supplierNameI18n ??
        {}) as I18nText
      const supplierName = pickI18nValue(
        nameI18n,
        String(
          supplier.supplierName ??
            supplier.name ??
            supplier.label ??
            item?.supplierName ??
            item?.name ??
            item?.label ??
            "",
        ).trim(),
      )
      if (id === null || id === undefined || !supplierName) return null
      const supplierType = supplierTypeOf(supplier.supplierType ?? item?.supplierType)
      return {
        id,
        supplierName,
        ...(supplierType ? { supplierType } : {}),
      }
    })
    .filter((item: SupplierOption | null): item is SupplierOption => !!item)
}

const loadSupplierOptions = async (keyword = "") => {
  if (!assignDialogVisible.value) return
  const sequence = ++supplierOptionsSequence
  const dialogSequence = assignDialogSequence
  const isCurrent = () => sequence === supplierOptionsSequence && dialogSequence === assignDialogSequence && assignDialogVisible.value
  supplierLoading.value = true
  try {
    const supplierName = normalizeOptionalParam(keyword)
    const res = await querySuppliers({
      ...(supplierName ? { nameKeyword: supplierName } : {}),
    })
    if (!isCurrent()) return
    const nextOptions = normalizeSupplierOptions(res)
    const sameSupplier = (left: SupplierOption, right: SupplierOption) =>
      String(left.id) === String(right.id)
    const merged = supplierOptions.value.filter(
      (item) => String(item.id) === String(assignForm.supplierId ?? ""),
    )
    nextOptions.forEach((item) => {
      const index = merged.findIndex((option) => sameSupplier(option, item))
      if (index < 0) {
        merged.push(item)
        return
      }
      const current = merged[index]
      if (!current) return
      merged[index] = {
        ...current,
        ...item,
        supplierName: item.supplierName || current.supplierName,
        supplierType: item.supplierType ?? current.supplierType,
      }
    })
    supplierOptions.value = merged
  } catch (error: any) {
    if (isCurrent()) ElMessage.error(error?.message || t("admin.orders.message.supplierFetchFailed"))
  } finally {
    if (isCurrent()) supplierLoading.value = false
  }
}

const closeSupplierView = () => {
  supplierViewRequestId.value++
  supplierViewLoading.value = false
}

const openSupplierView = async (row: OrderRow) => {
  const requestId = ++supplierViewRequestId.value
  supplierViewOrderNo.value = row.orderNo
  const currentSupplier = row.suppliers.find(
    (supplier) => String(supplier.id) === String(row.supplierId),
  )
  supplierViewInfo.value = {
    supplierName:
      currentSupplier?.supplierName ||
      row.supplierName ||
      (row.supplierId ? `#${row.supplierId}` : ""),
    contactInfo: "",
    supplierType: currentSupplier?.supplierType,
  }
  supplierViewError.value = ""
  supplierViewLoading.value = false
  supplierViewVisible.value = true
  if (!row.supplierId) return

  supplierViewLoading.value = true
  try {
    const response = await getSupplierDetail(row.supplierId)
    if (requestId !== supplierViewRequestId.value) return
    supplierViewInfo.value = normalizeSupplierCopyInfo(
      response,
      supplierViewInfo.value.supplierName,
    )
  } catch (error: any) {
    if (requestId === supplierViewRequestId.value) {
      supplierViewError.value =
        error?.message || t("admin.orders.supplierView.loadFailed")
    }
  } finally {
    if (requestId === supplierViewRequestId.value)
      supplierViewLoading.value = false
  }
}


const canRecommendSupplier = (row: OrderRow | null | undefined) =>
  Boolean(row?.orderId) &&
  row?.orderStatusCode === 1 &&
  row?.paymentStatusCode === 1 &&
  canAction("btn:/admin/orders:assign")

const recommendMoney = (value: unknown) => {
  if (value == null || value === "") return null
  const numeric = Number(value)
  return Number.isFinite(numeric) ? numeric : null
}

const formatProfitRate = (value: unknown) => {
  if (value == null || value === "") return "-"
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) return "-"
  return `${(numeric * 100).toFixed(1)}%`
}

const recommendSupplierType = (row: RecommendSupplier) => {
  if (row.supplierType === 2) return t("admin.orders.form.individualSupplier")
  if (row.supplierType === 1) return t("admin.orders.form.companySupplier")
  return ""
}

const parseRecommendSuppliers = (payload: unknown): RecommendSupplier[] => {
  const source = Array.isArray(payload)
    ? payload
    : Array.isArray((payload as { data?: unknown })?.data)
      ? ((payload as { data: unknown[] }).data)
      : Array.isArray((payload as { list?: unknown })?.list)
        ? ((payload as { list: unknown[] }).list)
        : []
  return source.flatMap((item) => {
    const row = item && typeof item === "object" ? item as Record<string, unknown> : {}
    const supplierId = Number(row.supplierId)
    if (!Number.isFinite(supplierId) || supplierId <= 0) return []
    const supplierType = Number(row.supplierType)
    return [{
      supplierId,
      supplierName: String(row.supplierName || "").trim(),
      supplierNo: String(row.supplierNo || "").trim(),
      supplierType: supplierType === 1 || supplierType === 2 ? supplierType : null,
      skuSettlementPrice: recommendMoney(row.skuSettlementPrice),
      skuProfitRate: recommendMoney(row.skuProfitRate),
      addonSettlementPrice: recommendMoney(row.addonSettlementPrice),
      addonProfitRate: recommendMoney(row.addonProfitRate),
      totalSettlementPrice: recommendMoney(row.totalSettlementPrice),
      totalProfitRate: recommendMoney(row.totalProfitRate),
    }]
  })
}

const selectRecommendSupplier = (row: RecommendSupplier) => {
  if (row?.supplierId) recommendSupplierId.value = row.supplierId
}

const openRecommendDialog = async (row: OrderRow) => {
  if (!row.orderId || !canRecommendSupplier(row) || recommendSubmitting.value) return
  const visits = row.packageOrder
    ? []
    : row.fulfillments.filter((visit) => visit.assignable && visit.id != null)
  recommendOrderId.value = row.orderId
  recommendOrderNo.value = row.orderNo
  recommendPackageOrder.value = row.packageOrder
  recommendSupplierId.value = null
  recommendVisits.value = visits
  recommendFulfillmentId.value = visits.length === 1 ? visits[0].id : null
  recommendSuppliers.value = []
  assignFailure.value = ""
  recommendVisible.value = true
  const requestId = ++recommendRequest
  recommendLoading.value = true
  try {
    const response = await fulfillableSuppliers(row.orderId)
    if (requestId !== recommendRequest) return
    recommendSuppliers.value = parseRecommendSuppliers(response)
  } catch (error: any) {
    if (requestId !== recommendRequest) return
    recommendSuppliers.value = []
    ElMessage.error(error?.message || t("admin.orders.message.recommendLoadFailed"))
  } finally {
    if (requestId === recommendRequest) recommendLoading.value = false
  }
}

const serverFailureText = (error: unknown) => {
  if (!error || typeof error !== "object") return ""
  const row = error as { message?: unknown; data?: unknown }
  const data = row.data && typeof row.data === "object"
    ? row.data as { message?: unknown; msg?: unknown }
    : null
  const candidates = [data?.message, data?.msg, row.message]
  for (const item of candidates) {
    if (typeof item !== "string") continue
    const text = item.trim()
    if (!text) continue
    if (/^Request failed with status code \d+$/i.test(text)) continue
    if (text === "Network Error" || /^timeout of \d+ms exceeded$/i.test(text)) continue
    return text
  }
  return ""
}

const showAssignFailure = async (error: unknown) => {
  const text = serverFailureText(error)
  assignFailure.value = text
  if (!text) {
    ElMessage.error(t("admin.orders.message.assignNetworkFailed"))
    return
  }
  await ElMessageBox.alert(text, t("admin.orders.message.assignQuoteFailedTitle"), {
    type: "warning",
    confirmButtonText: t("admin.orders.message.assignQuoteFailedOk"),
    customClass: "assign-quote-alert",
  }).catch(() => undefined)
}

const submitRecommendSupplier = async () => {
  if (recommendSubmitting.value || !recommendVisible.value) return
  const orderId = recommendOrderId.value
  const supplierId = recommendSupplierId.value
  if (!orderId || supplierId == null) {
    ElMessage.warning(t("admin.orders.message.recommendSelect"))
    return
  }
  const latest = orders.value.find((row) => row.orderId === orderId)
  if (latest && isSupplierReadOnly(latest)) {
    ElMessage.warning(t("admin.orders.message.supplierReadOnly"))
    return
  }
  // A package is reassigned as a whole, even when only one visit is booked.
  const fulfillmentId = recommendPackageOrder.value ? null : recommendFulfillmentId.value
  if (!recommendPackageOrder.value && recommendVisits.value.length > 1 && fulfillmentId == null) {
    ElMessage.warning(t("admin.orders.message.recommendSelectVisit"))
    return
  }
  recommendSubmitting.value = true
  try {
    await assignFulfillableSupplier({
      orderId,
      supplierId,
      ...(fulfillmentId != null ? { fulfillmentId } : {}),
    })
    assignFailure.value = ""
    ElMessage.success(t("admin.orders.message.assignQuoteSuccess"))
    recommendVisible.value = false
    await fetchOrders()
    const current = detailRow.value
    if (detailDrawerVisible.value && current?.orderId === orderId) {
      const fresh = orders.value.find((item) => item.orderId === orderId) || current
      await openOrderDetail(fresh)
    }
  } catch (error: unknown) {
    await showAssignFailure(error)
  } finally {
    recommendSubmitting.value = false
  }
}

const openAssignDialog = async (row: OrderRow) => {
  if (assignSubmitting.value) return
  const sequence = ++assignDialogSequence
  supplierOptionsSequence += 1
  if (isSupplierReadOnly(row)) {
    assignDialogVisible.value = false
    assignTarget.value = null
    return openSupplierView(row)
  }
  if (!row.orderId) {
    ElMessage.warning(t("admin.orders.message.assignOrderIdMissing"))
    return
  }
  bulkAssignMode.value = false
  bulkAssignTargets.value = []
  assignTarget.value = row
  const suppliers = row.suppliers?.length
    ? row.suppliers
    : row.supplierId
      ? [{ id: row.supplierId, supplierName: row.supplierName }]
      : []
  assignForm.orderId = row.orderId
  assignForm.orderNo = row.orderNo
  assignRequiresSupplierChoice.value = suppliers.length > 1
  supplierOptions.value = suppliers.filter((supplier) => supplier.supplierName)
  assignForm.supplierId = suppliers.length === 1 ? suppliers[0]?.id ?? null : null
  assignFailure.value = ""
  assignSupplierPreview.value = {
    supplierName: row.supplierName || "",
    contactInfo: "",
  }
  assignDialogVisible.value = true
  await loadSupplierOptions()
  const isCurrent = () => sequence === assignDialogSequence && assignDialogVisible.value && assignForm.orderId === row.orderId
  if (!isCurrent() || suppliers.length !== 1 || !suppliers[0]?.id) return
  try {
    const detail = await getSupplierDetail(suppliers[0].id)
    if (!isCurrent()) return
    assignSupplierPreview.value = normalizeSupplierCopyInfo(detail, suppliers[0].supplierName)
  } catch {
    if (!isCurrent()) return
    assignSupplierPreview.value = {
      supplierName: row.supplierName || "",
      contactInfo: "",
    }
  }
}

const openBulkAssignDialog = async () => {
  if (assignSubmitting.value) return
  assignDialogSequence += 1
  supplierOptionsSequence += 1
  const targets = selectedRows.value.filter((row) => row.orderId)
  if (targets.some(isSupplierReadOnly)) {
    ElMessage.warning(t("admin.orders.message.supplierReadOnly"))
    return
  }
  if (!targets.length) {
    ElMessage.warning(t("admin.orders.message.bulkNoValidOrders"))
    return
  }
  bulkAssignMode.value = true
  assignTarget.value = null
  bulkAssignTargets.value = targets
  assignForm.orderId = null
  assignForm.orderNo = ""
  assignForm.supplierId = null
  assignRequiresSupplierChoice.value = false
  supplierOptions.value = []
  assignDialogVisible.value = true
  await loadSupplierOptions()
}

const submitSupplierAssignment = async () => {
  if (assignSubmitting.value || !assignDialogVisible.value) return
  if (assignRequiresSupplierChoice.value) {
    ElMessage.warning(t("admin.orders.form.singleSupplierRequired"))
    return
  }
  const targets = bulkAssignMode.value
    ? bulkAssignTargets.value
    : assignTarget.value
      ? [assignTarget.value]
      : []
  if (!targets.length) return
  // 提交时再次检查当前行状态，避免通过批量入口或旧弹窗修改只读订单。
  if (
    targets.some((target) =>
      isSupplierReadOnly(
        orders.value.find((row) => row.orderId === target.orderId) || target,
      ),
    )
  ) {
    ElMessage.warning(t("admin.orders.message.supplierReadOnly"))
    return
  }
  if (!bulkAssignMode.value && !assignForm.orderId) {
    ElMessage.warning(t("admin.orders.message.assignOrderIdMissing"))
    return
  }
  const selectedId = assignForm.supplierId
  const clearing = selectedId == null || selectedId === ""
  const supplierId = clearing ? null : Number(selectedId)
  if (!clearing && ((typeof selectedId !== "number" && typeof selectedId !== "string")
    || (typeof selectedId === "string" && !/^[1-9]\d*$/.test(selectedId.trim()))
    || !Number.isSafeInteger(supplierId) || Number(supplierId) <= 0)) {
    ElMessage.warning(t("admin.orders.form.supplierInvalid"))
    return
  }
  const supplierIds = supplierId == null ? [] : [supplierId]
  const sequence = assignDialogSequence
  const isCurrent = () => sequence === assignDialogSequence && assignDialogVisible.value
  const bulk = bulkAssignMode.value
  const targetOrderId = assignForm.orderId
  const successfulOrderIds = new Set<number>()
  assignSubmitting.value = true
  try {
    const selectedSuppliers = supplierIds.map((id) => {
      const matched = supplierOptions.value.find(
        (item) => Number(item.id) === id,
      )
      return {
        id,
        supplierName: matched?.supplierName || "",
      }
    })
    const supplierName = selectedSuppliers
      .map((supplier) => supplier.supplierName)
      .filter(Boolean)
      .join("、")
    const applySelection = (row: OrderRow): OrderRow => ({
      ...row,
      supplierId: selectedSuppliers[0]?.id ?? null,
      supplierName,
      suppliers: selectedSuppliers,
    })
    const assignChosenSupplier = (orderId: number) =>
      supplierIds.length
        ? assignFulfillableSupplier({
            orderId,
            supplierId: supplierIds[0] as number,
            supplierIds: supplierIds as number[],
          })
        : updateSupplier({ orderId, supplierIds })
    if (bulk) {
      const results = await Promise.allSettled(
        targets.map((row) => assignChosenSupplier(row.orderId as number)),
      )
      if (!isCurrent()) return
      const failedIds = new Set(
        results.flatMap((result, index) =>
          result.status === "rejected"
            ? [targets[index]?.orderId]
            : [],
        ),
      )
      const reasons = [
        ...new Set(
          results.flatMap((result) =>
            result.status === "rejected" ? [serverFailureText(result.reason)] : [],
          ).filter(Boolean),
        ),
      ]
      const failed = failedIds.size
      const success = results.length - failed
      targets.forEach((row) => {
        if (row.orderId && !failedIds.has(row.orderId)) successfulOrderIds.add(row.orderId)
      })
      assignFailure.value = reasons.join("\n\n")
      if (reasons.length) {
        await ElMessageBox.alert(reasons.join("\n\n"), t("admin.orders.message.assignQuoteFailedTitle"), {
          type: "warning",
          confirmButtonText: t("admin.orders.message.assignQuoteFailedOk"),
          customClass: "assign-quote-alert",
        }).catch(() => undefined)
      } else if (failed > 0) {
        ElMessage.error(t("admin.orders.message.assignNetworkFailed"))
      }
      if (!isCurrent()) return
      if (failed === 0) {
        ElMessage.success(
          supplierIds.length
            ? t("admin.orders.message.assignQuoteSuccess")
            : t("admin.orders.message.bulkAssignSuccess", { count: success }),
        )
      } else if (success > 0) {
        ElMessage.warning(
          t("admin.orders.message.bulkAssignPartial", { success, failed }),
        )
      }
      if (success === 0) return
      assignFailure.value = ""
      assignDialogVisible.value = false
      await fetchOrders()
      orders.value = orders.value.map((row) =>
        targets.some((target) => target.orderId === row.orderId) &&
        !failedIds.has(row.orderId)
          ? applySelection(row)
          : row,
      )
    } else {
      await assignChosenSupplier(targetOrderId as number)
      if (!isCurrent()) return
      successfulOrderIds.add(targetOrderId as number)
      assignFailure.value = ""
      ElMessage.success(
        t(
          supplierIds.length
            ? "admin.orders.message.assignQuoteSuccess"
            : "admin.orders.message.unassignSuccess",
        ),
      )
      assignDialogVisible.value = false
      await fetchOrders()
      orders.value = orders.value.map((row) =>
        targets.some((target) => target.orderId === row.orderId)
          ? applySelection(row)
          : row,
      )
    }
    const current = detailRow.value
    if (
      detailDrawerVisible.value && current?.orderId &&
      successfulOrderIds.has(current.orderId)
    ) {
      const fresh = orders.value.find((row) => row.orderId === current.orderId) || applySelection(current)
      await openOrderDetail(fresh)
    }
  } catch (error: unknown) {
    if (!isCurrent()) return
    await showAssignFailure(error)
  } finally {
    assignSubmitting.value = false
  }
}

const handleBulkMarkCompleted = async () => {
  const targets = selectedRows.value.filter((row) => row.orderId)
  if (!targets.length) {
    ElMessage.warning(t("admin.orders.message.bulkNoValidOrders"))
    return
  }
  const pending = targets.filter((row) => row.orderStatusCode !== 2)
  if (!pending.length) {
    ElMessage.info(t("admin.orders.message.bulkCompleteNoOrders"))
    return
  }

  try {
    await ElMessageBox.confirm(
      t("admin.orders.message.bulkCompleteConfirm", { count: pending.length }),
      t("admin.orders.message.bulkCompleteConfirmTitle"),
      { type: "warning" },
    )
  } catch {
    return
  }

  bulkCompleting.value = true
  try {
    const results = await Promise.allSettled(
      pending.map((row) =>
        updateOrderStatus({
          orderId: row.orderId as number,
          orderStatus: 2,
        }),
      ),
    )
    const failed = results.filter(
      (result) => result.status === "rejected",
    ).length
    const success = results.length - failed
    if (failed === 0) {
      ElMessage.success(
        t("admin.orders.message.bulkCompleteSuccess", { count: success }),
      )
    } else if (success > 0) {
      ElMessage.warning(
        t("admin.orders.message.bulkCompletePartial", { success, failed }),
      )
    } else {
      ElMessage.error(t("admin.orders.message.statusUpdateFailed"))
    }
    await fetchOrders()
  } catch (error: any) {
    ElMessage.error(
      error?.message || t("admin.orders.message.statusUpdateFailed"),
    )
  } finally {
    bulkCompleting.value = false
  }
}

const normalizeSupplierCopyInfo = (payload: any, fallbackName = "") => {
  const root = payload?.data ?? payload ?? {}
  const supplier = root?.supplier ?? root
  const nameI18n = (root?.nameI18n ??
    root?.supplierNameI18n ??
    supplier?.nameI18n ??
    supplier?.supplierNameI18n ??
    {}) as I18nText
  return {
    supplierName: pickI18nValue(
      nameI18n,
      String(supplier?.supplierName ?? supplier?.name ?? fallbackName).trim(),
    ),
    contactInfo: String(supplier?.contactInfo ?? "").trim(),
    supplierType: supplierTypeOf(supplier?.supplierType ?? root?.supplierType),
  }
}

const writeClipboardText = async (text: string) => {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text)
      return
    } catch {
      // Fall back to the selection-based copy flow when clipboard permission is unavailable.
    }
  }

  const textarea = document.createElement("textarea")
  textarea.value = text
  textarea.setAttribute("readonly", "")
  textarea.style.position = "fixed"
  textarea.style.opacity = "0"
  document.body.appendChild(textarea)
  textarea.select()
  const copied = document.execCommand("copy")
  textarea.remove()
  if (!copied) {
    throw new Error(t("admin.orders.message.copySupplierFailed"))
  }
}

const formatCopyField = (label: string, value: unknown) => {
  const normalizedLabel = String(label || "")
    .trim()
    .replace(/[：:]$/, "")
  const rawValue = String(value ?? "").trim()
  const normalizedValue = rawValue === "-" ? "" : rawValue
  const separator = locale.value === "zh" ? "：" : ": "
  return `${normalizedLabel}${separator}${normalizedValue}`
}

const copySupplierInfo = async (row: OrderRow) => {
  copyingOrderId.value = row.id
  try {
    const supplier = row.supplierId
      ? normalizeSupplierCopyInfo(
          await getSupplierDetail(row.supplierId),
          row.supplierName,
        )
      : {
          supplierName: row.supplierName || "",
          contactInfo: "",
        }
    const content = [
      formatCopyField(t("admin.orders.table.orderNo"), row.orderNo),
      formatCopyField(t("admin.orders.table.productName"), row.productName),
      formatCopyField(t("admin.orders.table.specDesc"), row.specDescText),
      formatCopyField(
        t("admin.orders.table.attachDetails"),
        row.attachDetailsText,
      ),
      formatCopyField(
        t("admin.orders.table.serviceAddress"),
        row.serviceAddress,
      ),
      formatCopyField(
        t("admin.orders.copyFields.servicePhone"),
        row.contactPhone,
      ),
      formatCopyField(t("admin.orders.table.serviceTime"), row.serviceTime),
      formatCopyField(
        t("admin.supplier.table.supplierName"),
        supplier.supplierName,
      ),
      formatCopyField(
        t("admin.supplier.table.contactInfo"),
        supplier.contactInfo,
      ),
    ].join("\n")
    await writeClipboardText(content)
    ElMessage.success(t("admin.orders.message.copySupplierSuccess"))
  } catch (error: any) {
    ElMessage.error(
      error?.message || t("admin.orders.message.copySupplierFailed"),
    )
  } finally {
    copyingOrderId.value = null
  }
}

const getExportFileName = () => {
  const now = new Date()
  const date = [
    now.getFullYear(),
    `${now.getMonth() + 1}`.padStart(2, "0"),
    `${now.getDate()}`.padStart(2, "0"),
  ].join("")
  const time = [
    `${now.getHours()}`.padStart(2, "0"),
    `${now.getMinutes()}`.padStart(2, "0"),
    `${now.getSeconds()}`.padStart(2, "0"),
  ].join("")
  return `orders-${date}-${time}.xlsx`
}

const handleSelectionChange = (rows: OrderRow[]) => {
  selectedRows.value = Array.isArray(rows) ? rows : []
}

const downloadBlob = (blob: Blob, fileName: string) => {
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 0)
}

const getCurrentExportFilters = (): OrderExportPayload => ({
  ...requestPayload.value,
})

const handleExport = async (filters: OrderExportPayload) => {
  exportLoading.value = true
  try {
    const response = await exportOrders(filters)
    const rawBlob =
      response instanceof Blob ? response : (response as any)?.data
    if (!(rawBlob instanceof Blob)) {
      throw new Error(t("admin.orders.message.exportInvalidFile"))
    }
    if (rawBlob.size === 0) {
      throw new Error(t("admin.orders.message.exportInvalidFile"))
    }
    if (rawBlob.type.includes("json")) {
      const text = await rawBlob.text()
      let message = t("admin.orders.message.exportFailed")
      try {
        const payload = JSON.parse(text)
        message = payload?.message || payload?.msg || message
      } catch {
        message = text || message
      }
      throw new Error(message)
    }

    downloadBlob(rawBlob, getExportFileName())
    ElMessage.success(t("admin.orders.message.exportSuccess"))
  } catch (error: any) {
    ElMessage.error(error?.message || t("admin.orders.message.exportFailed"))
  } finally {
    exportLoading.value = false
  }
}

const handleExportSelected = async () => {
  const orderIds = selectedRows.value
    .map((row) => row.orderId)
    .filter((orderId): orderId is number => Number.isFinite(orderId))
  if (!orderIds.length) {
    ElMessage.warning(t("admin.orders.message.exportNoData"))
    return
  }
  await handleExport({ orderIds })
}

const handleExportCommand = async (command: "current" | "all" | "date") => {
  const filters = getCurrentExportFilters()
  if (command === "current") {
    if (!orders.value.length) {
      ElMessage.warning(t("admin.orders.message.exportNoData"))
      return
    }
    await handleExport({
      ...filters,
      exportScope: "CURRENT_PAGE",
      pageNum: query.pageNum,
      pageSize: query.pageSize,
    })
    return
  }
  if (command === "all") {
    await handleExport({
      ...filters,
      exportScope: "ALL",
    })
    return
  }
  const [serviceTimeStart, serviceTimeEnd] = query.serviceTimeRange
  if (!serviceTimeStart || !serviceTimeEnd) {
    ElMessage.warning(t("admin.orders.message.exportDateRequired"))
    return
  }
  await handleExport({
    ...filters,
    exportScope: "SERVICE_DATE",
    serviceTimeStart,
    serviceTimeEnd,
  })
}

const loadServiceOptions = async () => {
  try {
    const response = await pageServices({ pageNum: 1, pageSize: 500 })
    const root = response?.data ?? response ?? {}
    const list = Array.isArray(root)
      ? root
      : Array.isArray(root.list)
        ? root.list
        : Array.isArray(root.records)
          ? root.records
          : []
    serviceOptions.value = list
      .map((entry: any) => {
        const item = entry?.productSpu ?? entry?.spu ?? entry ?? {}
        const value = Number(item.id ?? item.spuId ?? item.productId)
        const label = pickI18nValue(
          item.nameI18n ?? item.spuNameI18n ?? entry?.nameI18n ?? {},
          String(item.spuName ?? item.productName ?? item.name ?? "").trim(),
        )
        return Number.isFinite(value) && label ? { value, label } : null
      })
      .filter(
        (
          item: { value: number; label: string } | null,
        ): item is {
          value: number
          label: string
        } => Boolean(item),
      )
  } catch {
    serviceOptions.value = []
  }
}

const handleSearch = () => {
  query.pageNum = 1
  fetchOrders()
}

const clearOrderFilters = () => {
  query.orderNo = ""
  query.customerName = ""
  query.contactPhone = ""
  query.productIds = []
  query.serviceTimeRange = []
  query.orderStatuses = []
  query.paymentStatuses = []
  query.acceptStatuses = []
  query.rescheduleFilter = "ALL"
  query.packageOrder = ""
  query.serviceTimeSort = ""
  query.pageNum = 1
  query.pageSize = 10
}

const reset = () => {
  clearOrderFilters()
  fetchOrders()
}

const onPageChange = (pageNum: number) => {
  query.pageNum = pageNum
  fetchOrders()
}

const onSizeChange = (pageSize: number) => {
  query.pageSize = pageSize
  query.pageNum = 1
  fetchOrders()
}

const applyCoverageDispatchFilters = () => {
  const date = route.query?.coverageDispatchDate
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false
  const day = new Date(`${date}T00:00:00Z`)
  if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== date) return false
  const orderNo = route.query?.orderNo
  query.orderNo = typeof orderNo === "string" ? orderNo.trim() : ""
  query.serviceTimeRange = [date, date]
  query.orderStatuses = [1]
  query.paymentStatuses = [1]
  query.packageOrder = "false"
  query.serviceTimeSort = "SERVICE_TIME_ASC"
  query.pageNum = 1
  return true
}

const loadRouteOrders = (initial = false) => {
  const orderNo = customerOrderNumber()
  if (orderNo && !route.query.coverageDispatchDate && !route.query.attentionOrderId) {
    if (!hasAdminMenuAccess("/admin/orders")) return
    // 客户历史包含未支付、已取消和套餐订单，不继承 H5 的已付筛选。
    clearOrderFilters()
    query.orderNo = orderNo
    void fetchOrders(orderNo)
  } else if (applyCoverageDispatchFilters() || initial) {
    void fetchOrders()
  }
}

watch(
  [() => route.query.coverageDispatchDate, () => route.query.orderNo, customerOrderNumber],
  ([, , orderNo], [, , previous]) => {
    if (previous && previous !== orderNo) {
      detailRequestId.value++
      detailDrawerVisible.value = false
      refreshAfterAttentionRead.value = false
      if (!orderNo) {
        clearOrderFilters()
        if (isOrdersH5.value) query.paymentStatuses = [1]
      }
    }
    loadRouteOrders(Boolean(previous && !orderNo))
  },
)

const openAttentionFromRoute = () => {
  const orderId = Number(route.query.attentionOrderId)
  if (!Number.isFinite(orderId) || orderId <= 0) return
  openAttention({
    orderId,
    orderNo: String(route.query.attentionOrderNo || ""),
    kind: String(route.query.attentionKind || ""),
  })
  const nextQuery = { ...route.query }
  delete nextQuery.attentionOrderId
  delete nextQuery.attentionOrderNo
  delete nextQuery.attentionKind
  void router.replace({ query: nextQuery })
}

watch(() => route.query.attentionOrderId, openAttentionFromRoute)

onMounted(() => {
  window.addEventListener("beforeprint", handleBeforePrint)
  window.addEventListener("afterprint", handleAfterPrint)
  void loadServiceTimeRanges()
  void loadServiceOptions()
  loadRouteOrders(true)
  openAttentionFromRoute()
})

onBeforeUnmount(() => {
  ordersRequestId++
  detailRequestId.value++
  assignDialogSequence += 1
  supplierOptionsSequence += 1
  window.removeEventListener("beforeprint", handleBeforePrint)
  window.removeEventListener("afterprint", handleAfterPrint)
  removeOrderPrintRoot()
})
</script>

<style scoped>
.refund-reason-form {
  margin-top: 18px;
}
.page {
  --el-font-size-base: 12px;
  --el-component-size: 30px;
  --el-component-size-small: 26px;
  padding: 12px;
  font-size: 12px;
}
.page > :deep(.el-card) {
  --el-card-padding: 12px;
  border: 0;
  border-radius: 0;
  box-shadow: none;
}
.table-stack {
  min-width: 0;
  max-width: 100%;
  display: flex;
  flex-direction: column;
  gap: 3px;
  overflow: hidden;
  line-height: 1.35;
}
.table-stack strong {
  color: #05152b;
  font-weight: 700;
}
.table-stack span,
.table-stack small {
  color: #64748b;
  overflow-wrap: anywhere;
}
.table-stack__ellipsis {
  display: block;
  width: 100%;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.table-stack .spec-remark-text {
  color: #8a5b12;
}
.order-paid-addons {
  display: grid;
  gap: 2px;
  margin-block: 3px;
  padding: 5px 7px;
  border-inline-start: 2px solid #19806e;
  border-radius: 4px;
  background: #e9f7f2;
  line-height: 1.35;
  white-space: normal;
  overflow-wrap: anywhere;
}
.order-paid-addons strong,
.order-paid-addons .order-paid-addons__item {
  color: #126052;
}
.order-remark-text {
  color: #05152b;
  font-weight: 600;
}
.payment-status-cell {
  display: inline-flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}
.payment-status-cell small {
  color: #8a5a2b;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.2;
}
.reschedule-compact {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  white-space: nowrap;
}
.reschedule-compact > span,
.reschedule-history__index {
  width: 20px;
  height: 20px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: #fee2e2;
  color: #b91c1c;
  font-size: 10px;
  font-weight: 800;
  flex: 0 0 auto;
}
.reschedule-history__item .reschedule-history__index {
  width: auto;
  min-width: 20px;
  padding: 0 5px;
}
.reschedule-history {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.reschedule-history__order {
  margin: 0 0 2px;
  color: #64748b;
  font-size: 12px;
}
.reschedule-history__order strong {
  color: #2f7ee0;
}
.reschedule-history__item {
  display: grid;
  grid-template-columns: 20px minmax(0, 1fr);
  gap: 10px;
  padding-bottom: 12px;
  border-bottom: 1px solid #f0f2f5;
}
.reschedule-history__item:last-child {
  padding-bottom: 0;
  border-bottom: 0;
}
.reschedule-history__item strong {
  color: #334155;
  font-size: 12px;
}
.operation-logs {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 120px;
}
.operation-logs__order,
.operation-logs__empty {
  margin: 0;
}
.operation-logs__order {
  color: #64748b;
  font-size: 12px;
}
.operation-logs__order strong {
  color: #2f7ee0;
}
.operation-logs__empty {
  padding: 28px 0 12px;
  color: #94a3b8;
  text-align: center;
  font-size: 13px;
}
.operation-logs__list {
  display: flex;
  flex-direction: column;
  max-height: min(62vh, 520px);
  overflow: auto;
  padding-right: 4px;
}
.operation-logs__item {
  display: grid;
  grid-template-columns: 12px minmax(0, 1fr);
  gap: 12px;
}
.operation-logs__rail {
  position: relative;
}
.operation-logs__rail::before {
  content: "";
  position: absolute;
  top: 8px;
  bottom: 0;
  left: 4px;
  width: 1px;
  background: #e2e8f0;
}
.operation-logs__item:last-child .operation-logs__rail::before {
  display: none;
}
.operation-logs__dot {
  position: relative;
  z-index: 1;
  display: block;
  width: 9px;
  height: 9px;
  margin-top: 5px;
  border-radius: 50%;
  background: #2f7ee0;
  box-shadow: 0 0 0 3px #e8f2fc;
}
.operation-logs__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}
.operation-logs__head strong {
  color: #0f172a;
  font-size: 13px;
}
.operation-logs__head time {
  flex: 0 0 auto;
  color: #94a3b8;
  font-size: 12px;
}
.operation-logs__meta {
  margin: 4px 0 0;
  color: #64748b;
  font-size: 12px;
}
.operation-logs__content {
  margin: 6px 0 14px;
  color: #334155;
  font-size: 13px;
  line-height: 1.55;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.operation-logs__item:last-child .operation-logs__content {
  margin-bottom: 0;
}
.operation-log-sheet {
  position: fixed;
  top: 0;
  left: -10000px;
  z-index: -1;
  width: 794px;
  box-sizing: border-box;
  padding: 36px 40px 48px;
  background: #fff;
  color: #111;
}
.operation-log-sheet__header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  padding-bottom: 16px;
  border-bottom: 2px solid #111;
}
.operation-log-sheet__header p,
.operation-log-sheet li p {
  margin: 0;
}
.operation-log-sheet__meta {
  margin-top: 4px;
  color: #667085;
  font-size: 12px;
}
.operation-log-sheet__body {
  margin-top: 6px;
  color: #1f2937;
  font-size: 14px;
  line-height: 1.55;
  white-space: pre-wrap;
}
.operation-log-sheet__header p {
  color: #667085;
  font-size: 13px;
}
.operation-log-sheet__header h1 {
  margin: 4px 0 0;
  color: #111;
  font-size: 28px;
  line-height: 1.2;
}
.operation-log-sheet__header > span {
  flex: 0 0 auto;
  color: #667085;
  font-size: 12px;
}
.operation-log-sheet ol {
  margin: 0;
  padding: 0;
  list-style: none;
}
.operation-log-sheet li {
  padding: 16px 0;
  border-bottom: 1px solid #e5e7eb;
}
.operation-log-sheet li > div {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
}
.operation-log-sheet li strong {
  color: #111;
  font-size: 15px;
}
.operation-log-sheet li time {
  color: #667085;
  font-size: 12px;
}
.reschedule-history__item p {
  margin: 3px 0 0;
  color: #64748b;
  font-size: 11px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}
.export-caret {
  margin-left: 6px;
  font-size: 14px;
}
.toolbar {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 12px;
}
.toolbar-row {
  display: flex;
  gap: 8px;
  align-items: center;
  flex-wrap: wrap;
}
.toolbar-time {
  display: flex;
  align-items: center;
  gap: 6px;
}
.toolbar-time__label {
  color: #606266;
  font-size: 12px;
  white-space: nowrap;
}
.toolbar .el-input,
.toolbar .el-select,
.toolbar .el-date-editor {
  width: 160px;
}
.toolbar-time .el-date-editor {
  width: 250px;
}
.bulk-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 12px;
  padding: 10px 16px;
  border: 1px solid #dbe3ec;
  border-radius: 8px;
  background: #f8fafc;
}
.bulk-bar__count {
  font-weight: 700;
  color: #05152b;
}
.bulk-bar__label {
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: #64748b;
}
.bulk-bar__actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.bulk-bar__actions .el-button + .el-button {
  margin-left: 0;
}
.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
.order-number-cell {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 6px;
}
.order-number-link {
  height: auto;
  padding: 0;
  font-weight: 600;
}
.order-reschedule-alert {
  margin-left: 0;
  vertical-align: middle;
}
.order-source-mark {
  display: block;
  margin-top: 2px;
  color: #6b7280;
  font-size: 12px;
  line-height: 1.2;
}
.orders-h5__no small {
  margin-left: 6px;
  color: #6b7280;
  font-size: 12px;
  font-weight: 600;
}
.order-urgent-mark,
.order-list-tag {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 7px;
  border: 1px solid #f3d7a1;
  border-radius: 4px;
  background: #fff0d5;
  color: #9a5700;
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
  white-space: nowrap;
}
.order-list-tag--STARTING_SOON {
  border-color: #c5d7f2;
  background: #eef4fc;
  color: #2b5f9e;
}
.order-list-tag--SERVICE_TODAY {
  border-color: #b9ddd4;
  background: #eef8f5;
  color: #1f6b5a;
}
.package-visit-text,
.accept-status-text {
  display: block;
  margin-top: 4px;
  color: #53687b;
  font-size: 12px;
  line-height: 1.4;
  white-space: normal;
}
.service-day-label {
  width: fit-content;
  padding: 2px 8px;
  border-radius: 999px;
  background: #eef2f7;
  color: #526176;
  font-size: 12px;
  font-weight: 700;
}
.service-day-label--today {
  background: #fff0d5;
  color: #9a5700;
}
.service-day-label--tomorrow {
  background: #e8f2ff;
  color: #185ca8;
}
.order-attention-badge {
  display: inline-flex;
  gap: 4px;
  align-items: center;
}
.order-attention-badge em {
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: 99px;
  background: #c24545;
  color: #fff;
  font-style: normal;
  font-size: 11px;
  font-weight: 700;
  line-height: 16px;
  text-align: center;
}
.order-attention-events {
  margin: 0 0 16px;
  padding: 12px 14px;
  border: 1px solid #f3d7a2;
  border-radius: 12px;
  background: #fff8ec;
}
.order-attention-events strong {
  color: #8a4b00;
  font-size: 13px;
}
.order-attention-events p {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 8px 0 0;
}
.order-attention-events em {
  color: #8a4b00;
  font-style: normal;
  font-weight: 700;
}
.order-attention {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin: 0 0 12px;
  padding: 10px 12px;
  border: 1px solid #f3d7a2;
  border-radius: 12px;
  background: #fff8ec;
}
.order-attention strong {
  color: #8a4b00;
  font-size: 13px;
}
.order-attention button {
  display: inline-flex;
  gap: 8px;
  align-items: center;
  max-width: 100%;
  padding: 6px 10px;
  border: 0;
  border-radius: 999px;
  background: #fff;
  color: #3d2a12;
  cursor: pointer;
}
.order-attention em {
  color: #9a3412;
  font-style: normal;
  font-weight: 650;
}
.order-status-legend {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 10px;
  padding: 7px 10px;
  border: 1px solid #ebeef5;
  border-radius: 4px;
  background: #fafbfc;
  color: #606266;
  font-size: 12px;
}
.order-status-legend strong {
  margin-right: 4px;
}
.order-status-legend__item {
  padding: 2px 8px;
  border: 1px solid #dcdfe6;
  border-radius: 3px;
  background-color: var(--order-status-bg);
}
.order-status--neutral,
:deep(.el-table__body tr.order-status--neutral) {
  --order-status-bg: #ffffff;
}
.order-status--action-needed,
:deep(.el-table__body tr.order-status--action-needed) {
  --order-status-bg: #e7f6ec;
}
.order-status--completed,
:deep(.el-table__body tr.order-status--completed) {
  --order-status-bg: #e8f2ff;
}
.order-status--closed,
:deep(.el-table__body tr.order-status--closed) {
  --order-status-bg: #e5e7eb;
}
/* 固定列与悬停行同样使用订单状态底色，不被表格默认背景覆盖。 */
.orders-table :deep(.el-table__body tr > td.el-table__cell) {
  background-color: var(--order-status-bg, #ffffff) !important;
}
.orders-table :deep(.el-table__cell) {
  padding: 6px 0;
  font-size: 12px;
}
.orders-table :deep(.el-table__header .cell) {
  line-height: 1.3;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  word-break: keep-all;
}
.orders-table :deep(.el-table__body .cell) {
  line-height: 1.4;
  word-break: normal;
}
.orders-table :deep(.el-table__body .cell .el-tooltip__trigger) {
  display: block;
  max-width: 100%;
  min-width: 0;
  overflow: hidden;
}
.orders-table :deep(.el-button.is-link) {
  height: 24px;
  padding: 0 3px;
  font-size: 12px;
}
.order-table-actions,
.supplier-cell {
  display: flex;
  min-width: 0;
  flex-direction: column;
  align-items: flex-start;
}
.order-table-actions :deep(.el-button + .el-button),
.supplier-cell :deep(.el-button + .el-button) {
  margin-left: 0;
}
.supplier-cell > span {
  display: block;
  width: 100%;
  overflow: hidden;
  color: #606266;
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.supplier-progress {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
  margin-top: 4px;
}
.supplier-progress__line {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}
.supplier-progress__line small {
  overflow: hidden;
  color: #7a7166;
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.order-fulfillments {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.supplier-settlements {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.supplier-settlements__supplier,
.supplier-settlements__item,
.supplier-settlements__visit {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px;
  border: 1px solid #e1e8f0;
  border-radius: 12px;
  background: #f8fafc;
}
.supplier-settlements h4,
.supplier-settlements p {
  margin: 0;
}
.supplier-settlements header {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: baseline;
  justify-content: space-between;
}
.supplier-settlements header small,
.supplier-settlements p span,
.supplier-settlements p small {
  color: #7a7166;
  font-size: 12px;
}
.supplier-settlements p span {
  display: block;
}
.supplier-settlements__totals {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 8px;
}
.supplier-settlements__totals div {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px;
  border-radius: 10px;
  background: #fff;
}
.supplier-settlements__totals span {
  color: #7a7166;
  font-size: 12px;
}
.supplier-settlements__totals small {
  color: #667085;
  font-size: 12px;
}
.order-fulfillments__card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border: 1px solid #e1e8f0;
  border-radius: 12px;
  background: #f8fafc;
}
.order-fulfillments__card header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.order-fulfillments__card p {
  margin: 0;
  color: #3d4a5c;
  font-size: 13px;
  line-height: 1.5;
}
.order-fulfillments__card p span {
  display: block;
  margin-bottom: 2px;
  color: #7a7166;
  font-size: 12px;
}
.order-fulfillments__suppliers {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.order-fulfillments__suppliers span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: #05152b;
  font-size: 13px;
}
.order-fulfillments__staff {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 8px;
  border-top: 1px solid #e1e8f0;
}
.order-fulfillments__staff strong {
  color: #05152b;
  font-size: 13px;
}
.order-fulfillments__staff a {
  color: #1d4f91;
  text-decoration: none;
}
.assign-hint,
.h5-assign__hint,
.recommend-hint,
.recommend-empty {
  margin: 8px 0 0;
  color: #7a7166;
  font-size: 12px;
  line-height: 1.5;
}
.assign-hint--error,
.h5-assign__error {
  color: #9f1239;
  font-size: 14px;
  font-weight: 650;
  white-space: pre-wrap;
  word-break: break-word;
}
.recommend-hint {
  margin-top: 0;
  margin-bottom: 12px;
}
.package-assign-warning {
  margin: 8px 0 12px;
  padding: 10px 12px;
  border-radius: 8px;
  background: #fff6e5;
  color: #784608;
  font-size: 13px;
  line-height: 1.55;
}
.recommend-sub {
  color: #7a7166;
  font-size: 12px;
  line-height: 1.4;
}
.assign-staff {
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
}
.assign-staff p {
  margin: 0;
  color: #3d3428;
  font-size: 13px;
  line-height: 1.5;
}
.assign-staff span {
  margin-right: 6px;
  color: #7a7166;
}
.assign-staff a {
  color: #1d4f91;
  text-decoration: none;
}
.assign-staff em {
  display: block;
  color: #7a7166;
  font-style: normal;
  font-size: 12px;
}
.assign-staff__empty {
  color: #7a7166;
}
.service-progress {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.service-progress__supplier {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border: 1px solid #efe6d6;
  border-radius: 12px;
  background: #fffdf8;
}
.service-progress__supplier header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.service-progress__supplier p {
  margin: 0;
  color: #3d4a5c;
  font-size: 13px;
  line-height: 1.5;
}
.service-progress__supplier p span {
  display: block;
  margin-bottom: 2px;
  color: #7a7166;
  font-size: 12px;
}
.service-progress__photos {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.service-progress__photos > span {
  width: 100%;
  color: #7a7166;
  font-size: 12px;
}
.service-progress__photos :deep(.el-image) {
  width: 72px;
  height: 72px;
  border-radius: 8px;
  overflow: hidden;
}
.orders-table :deep(.el-tag) {
  height: 22px;
  padding: 0 7px;
  font-size: 11px;
}
.supplier-view {
  display: flex;
  flex-direction: column;
  gap: 16px;
  overflow-wrap: anywhere;
}
.supplier-view p {
  margin: 0;
  color: #606266;
}
:deep(.el-table__body tr.order-row--rescheduled-unread .order-number-link) {
  color: #dc2626;
}
:deep(.orders-table .el-table__body tr.order-row--rescheduled-unread > td.el-table__cell) {
  background: #fdeaea !important;
}
.order-status-select {
  width: 100%;
  max-width: 112px;
}
.order-status-select--action-needed :deep(.el-select__wrapper) {
  background: #eefaf0;
  box-shadow: 0 0 0 1px #bfe8cb inset;
}
.order-status-select--completed :deep(.el-select__wrapper) {
  background: #eaf2ff;
  box-shadow: 0 0 0 1px #cfe2fb inset;
}
.order-status-select--closed :deep(.el-select__wrapper) {
  background: #f2f2f4;
  box-shadow: 0 0 0 1px #dcdfe6 inset;
}
.order-number-link {
  display: block;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.order-detail {
  min-height: 100%;
  padding: 4px;
  color: #05152b;
}
.order-detail__hero {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24px;
  padding: 4px 2px 20px;
}
.order-detail__toolbar {
  margin: 14px 0;
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
.order-detail__panel-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.order-detail__panel-title h3 {
  margin: 0;
}
.detail-edit-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}
.detail-edit-section {
  padding: 18px;
  border: 1px solid #e3eaf2;
  border-radius: 16px;
  background: #fbfcfe;
}
.detail-edit-section + .detail-edit-section {
  margin-top: 16px;
}
.detail-edit-section h4 {
  margin: 0 0 16px;
  color: #05152b;
  font-size: 15px;
}
.detail-edit-section :deep(.el-form-item:last-child) {
  margin-bottom: 0;
}
:deep(.order-detail-edit-dialog .el-date-editor.el-input),
:deep(.order-detail-edit-dialog .el-select) {
  width: 100%;
}
.order-print-root {
  padding: 0 !important;
  min-height: 0 !important;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
.order-print-root .order-print-sheet {
  min-height: 0 !important;
}
.order-print-sheet :deep(.el-button) {
  display: none !important;
}
.order-print-root .order-detail__hero {
  gap: 12px !important;
  padding: 0 0 8px !important;
}
.order-print-root .order-detail__title {
  font-size: 18px !important;
}
.order-print-root .order-detail__booked-at {
  margin-top: 2px !important;
  font-size: 11px !important;
}
.order-print-root .order-detail__amount strong {
  font-size: 16px !important;
}
.order-print-root .order-detail__toolbar,
.order-print-root .h5-actions,
.order-print-root .h5-nav,
.order-print-root .h5-supplier,
.order-print-root .h5-supplier__actions,
.order-print-root .order-detail__panel-title .el-button {
  display: none !important;
}
.order-print-root .order-detail__status-bar,
.order-print-root .order-detail__panel {
  box-shadow: none !important;
}
.order-print-root .order-detail__status-bar {
  gap: 8px !important;
  margin-bottom: 8px !important;
  padding: 6px 8px !important;
}
.order-print-root .order-detail__columns {
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr) !important;
  gap: 8px !important;
}
.order-print-root .order-detail__stack {
  gap: 8px !important;
}
.order-print-root .order-detail__panel {
  padding: 8px !important;
}
.order-print-root .order-detail__panel h3 {
  margin: 0 0 6px !important;
  padding-bottom: 4px !important;
  font-size: 12px !important;
}
.order-print-root .order-detail__service-heading {
  margin-bottom: 6px !important;
  font-size: 12px !important;
}
.order-print-root .order-detail__list > div + div,
.order-print-root .order-detail__list--customer > div + div {
  margin-top: 4px !important;
}
.order-print-root .order-detail__list dt,
.order-print-root .order-detail__payment-grid dt,
.order-print-root .order-detail__refund-grid dt {
  margin-bottom: 1px !important;
  font-size: 9px !important;
}
.order-print-root .order-detail__list dd,
.order-print-root .order-detail__payment-grid dd,
.order-print-root .order-detail__refund-grid dd {
  font-size: 11px !important;
  line-height: 1.35 !important;
}
.order-print-root .order-detail__schedule {
  margin-top: 6px !important;
  padding-top: 6px !important;
  gap: 2px !important;
}
.order-print-root .order-detail__schedule strong {
  font-size: 12px !important;
}
.order-print-root .order-detail__line-items {
  gap: 4px !important;
  margin-bottom: 6px !important;
  padding-bottom: 6px !important;
}
.order-print-root .order-detail__line-item {
  flex-direction: row !important;
  padding: 4px 6px !important;
  gap: 8px !important;
}
.order-print-root .order-detail__line-item-amount {
  align-items: flex-end !important;
  text-align: right !important;
}
.order-print-root .order-detail__summary-row + .order-detail__summary-row:not(.order-detail__summary-row--total) {
  margin-top: 3px !important;
}
.order-print-root .order-detail__summary-row--total {
  margin-top: 4px !important;
  padding-top: 4px !important;
  font-size: 12px !important;
}
.order-print-root .order-detail__summary-row--total strong {
  font-size: 13px !important;
}
.order-print-root .order-detail__note {
  min-height: 0 !important;
  padding: 4px 6px !important;
  font-size: 11px !important;
  line-height: 1.4 !important;
}
.order-print-root .order-detail__list--customer {
  display: grid !important;
  grid-template-columns: 1fr 1fr !important;
  gap: 4px 8px !important;
}
.order-print-root .order-detail__list--customer > div {
  margin-top: 0 !important;
}
.order-print-root .order-detail__payment,
.order-print-root .order-detail__refund,
.order-print-root .order-detail__cancellation {
  margin-top: 8px !important;
}
.order-print-root .order-detail__payment-grid,
.order-print-root .order-detail__payment-record dl {
  grid-template-columns: repeat(4, minmax(0, 1fr)) !important;
  gap: 6px 8px !important;
}
.order-print-root .order-detail__payments {
  gap: 6px !important;
}
.order-print-root .order-detail__payment-record {
  padding: 6px !important;
}
.order-print-root .order-detail__receipt {
  display: none !important;
}
.order-print-root .order-detail__refund-grid {
  grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
  gap: 6px 8px !important;
}
.order-print-root .order-detail__refund-reason {
  grid-column: 1 / -1 !important;
}
.order-print-root .service-progress {
  gap: 6px !important;
}
.order-print-root .service-progress__supplier {
  gap: 4px !important;
  padding: 6px !important;
}
.order-print-root .service-progress__photos :deep(.el-image) {
  width: 36px !important;
  height: 36px !important;
}
.order-detail__eyebrow {
  margin-bottom: 4px;
  color: #7a8494;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.order-detail__title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin: 0;
  color: #05152b;
  font-size: 28px;
  line-height: 1.2;
}
.order-detail__booked-at {
  margin: 8px 0 0;
  color: #697386;
  font-size: 13px;
}
.order-detail__amount {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 5px;
  color: #7a8494;
  font-size: 12px;
}
.order-detail__amount strong {
  color: #0b8f55;
  font-size: 22px;
}
.order-detail__status-bar,
.order-detail__panel {
  border: 1px solid #e3e8ef;
  border-radius: 10px;
  background: #fff;
  box-shadow: 0 3px 12px rgb(5 21 43 / 5%);
}
.order-detail__status-bar {
  display: flex;
  align-items: center;
  gap: 18px;
  margin-bottom: 18px;
  padding: 13px 18px;
}
.order-detail__tags {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.order-status-cell {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}
.package-appointment-status {
  margin: 0;
  color: #8a5a12;
  font-size: 12px;
  line-height: 1.4;
  white-space: normal;
}
.order-detail__columns {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(280px, 2fr);
  gap: 18px;
}
.order-detail__stack {
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.order-detail__panel {
  padding: 18px 20px;
}
.order-detail__panel h3 {
  margin: 0 0 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid #edf0f4;
  color: #05152b;
  font-size: 16px;
}
.order-price-card {
  margin: 4px 0 18px;
  padding: 14px;
  border: 1px solid #e3eaf2;
  border-radius: 14px;
  background: #f8fafd;
}
.order-price-card__head {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: flex-start;
  margin-bottom: 12px;
}
.order-price-card__head h4 {
  margin: 0;
  font-size: 14px;
}
.order-price-card__head p {
  margin: 4px 0 0;
  color: #303b4b;
}
.order-price-card__head span,
.order-price-card__head small {
  margin-left: 8px;
  color: #6b7a90;
}
.order-price-card__head em {
  padding: 3px 8px;
  border-radius: 999px;
  background: #e8faf7;
  color: #0a7a6a;
  font-style: normal;
  font-size: 12px;
  font-weight: 700;
}
.order-price-card__table {
  width: 100%;
  border-collapse: collapse;
}
.order-price-card__table th,
.order-price-card__table td {
  padding: 10px 8px;
  border-top: 1px solid #e3eaf2;
  text-align: right;
  vertical-align: top;
}
.order-price-card__table th:first-child,
.order-price-card__table td:first-child {
  text-align: left;
}
.order-price-card__table thead th {
  border-top: 0;
  color: #6b7a90;
  font-size: 12px;
  font-weight: 700;
}
.order-price-card__table b,
.order-price-card__table small {
  display: block;
}
.order-price-card__table small {
  margin-top: 2px;
  color: #6b7a90;
  font-size: 12px;
}
.order-price-card__table tfoot th,
.order-price-card__table tfoot td {
  background: #fff;
  font-weight: 700;
}
.order-price-card__table .is-save {
  color: #0a7a6a;
  font-weight: 700;
}
.order-price-card__shares {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-top: 12px;
}
.order-price-card__shares article {
  padding: 12px;
  border-radius: 12px;
  background: #fff;
}
.order-price-card__shares span,
.order-price-card__shares strong,
.order-price-card__shares b {
  display: block;
}
.order-price-card__shares span {
  color: #6b7a90;
  font-size: 12px;
}
.order-price-card__shares strong {
  margin-top: 4px;
  color: #06182f;
  font-size: 18px;
}
.order-price-card__shares b {
  margin-top: 2px;
  color: #0a7a6a;
}
.order-detail__summary-row.is-discount strong {
  color: #0a7a6a;
}
.order-detail__service-heading,
.order-detail__summary-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}
.order-detail__service-heading {
  margin-bottom: 16px;
  font-size: 15px;
}
.order-detail__list,
.order-detail__payment-grid {
  margin: 0;
}
.order-detail__list > div + div {
  margin-top: 13px;
}
.order-detail__list dt,
.order-detail__payment-grid dt {
  margin-bottom: 5px;
  color: #8791a1;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}
.order-detail__list dd,
.order-detail__payment-grid dd {
  margin: 0;
  color: #303b4b;
  font-size: 13px;
  line-height: 1.55;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}
.order-detail__schedule {
  display: flex;
  flex-direction: column;
  gap: 5px;
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid #edf0f4;
  color: #7a8494;
  font-size: 12px;
}
.order-detail__schedule strong {
  color: var(--hx-champagne-600, #a97b38);
  font-size: 15px;
}
.order-detail__line-items {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 16px;
  padding-bottom: 16px;
  border-bottom: 1px solid #edf0f4;
}
.order-detail__line-item {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 11px 12px;
  border-radius: 8px;
  background: #f7f9fc;
}
.order-detail__line-item-main,
.order-detail__line-item-amount {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.order-detail__line-item-main span,
.order-detail__line-item-main small {
  align-self: flex-start;
  padding: 2px 7px;
  border-radius: 999px;
  background: #e8eef7;
  color: #52627a;
  font-size: 10px;
  font-weight: 700;
}
.order-detail__line-item-main span.is-addon {
  background: #f8efe2;
  color: #8a5a12;
}
.order-detail__line-item-amount {
  align-items: flex-end;
  color: #05152b;
  text-align: right;
}
.order-detail__line-item-amount small {
  color: #8791a1;
  font-size: 11px;
  line-height: 1.45;
}
.order-detail__summary-row--total {
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px solid #edf0f4;
  color: #05152b;
  font-size: 15px;
}
.order-detail__summary-row
  + .order-detail__summary-row:not(.order-detail__summary-row--total) {
  margin-top: 10px;
}
.order-detail__summary-row--total strong {
  color: #0b8f55;
  font-size: 18px;
}
.order-detail__note {
  min-height: 76px;
  padding: 13px 14px;
  border: 1px solid #e9edf2;
  border-radius: 7px;
  background: #fafbfc;
  color: #5f6978;
  font-size: 13px;
  line-height: 1.65;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}
.order-detail__list--customer > div + div {
  margin-top: 14px;
}
.order-detail__payment {
  margin-top: 18px;
}
.order-detail__payments {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.order-detail__payment-record {
  padding: 14px;
  border: 1px solid #e7edf4;
  border-radius: 10px;
  background: #fbfcfe;
}
.order-detail__payment-record.is-addon {
  border-color: #f0e2cc;
  background: #fffdf8;
}
.order-detail__payment-record header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}
.order-detail__payment-record header strong {
  color: #05152b;
  font-size: 14px;
}
.order-detail__payment-record header small {
  display: inline-block;
  margin-top: 4px;
  color: #8a5a12;
  font-size: 11px;
  font-weight: 700;
}
.order-detail__payment-record-amount {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
}
.order-detail__payment-record-amount b {
  color: #05152b;
  font-size: 16px;
}
.order-detail__payment-record-amount em {
  color: #8791a1;
  font-size: 12px;
  font-style: normal;
  font-weight: 700;
}
.order-detail__payment-record-amount em.is-paid {
  color: #0b8f55;
}
.order-detail__payment-record dl {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 12px 16px;
  margin: 0;
}
.order-detail__payment-record dt {
  margin-bottom: 5px;
  color: #8791a1;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}
.order-detail__payment-record dd {
  margin: 0;
  color: #303b4b;
  font-size: 13px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}
.order-detail__receipt {
  margin-top: 12px;
  padding: 0;
  border: 0;
  background: none;
  color: #8a5a12;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}
.order-detail__payment-attaches {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 12px 0 0;
  padding: 12px 0 0;
  border-top: 1px solid #edf0f4;
  list-style: none;
}
.order-detail__payment-attaches li {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  color: #303b4b;
  font-size: 13px;
}
.order-detail__payment-attaches em {
  color: #8791a1;
  font-style: normal;
}
.order-detail__payment-grid,
.order-detail__refund-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 20px;
}
.order-detail__refund {
  margin-top: 18px;
  border-color: #f0d7a6;
  background: #fffdf8;
}
.order-detail__refund-grid {
  margin: 0;
}
.order-detail__refund-grid dt {
  margin-bottom: 5px;
  color: #8791a1;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}
.order-detail__refund-grid dd {
  margin: 0;
  color: #303b4b;
  font-size: 13px;
  line-height: 1.55;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}
.order-detail__refund-reason {
  grid-column: span 2;
}
.order-detail__success {
  color: #0b8f55 !important;
  font-weight: 700;
}
.order-detail__payment-method {
  display: flex;
  gap: 6px;
  margin-top: 16px;
  color: #8791a1;
  font-size: 12px;
}
.order-detail__payment-method strong {
  color: #303b4b;
}
@media (max-width: 760px) {
  .page {
    padding: 12px;
  }
  .order-detail__hero {
    flex-direction: column;
  }
  .order-detail__amount {
    align-items: flex-start;
  }
  .order-detail__status-bar {
    align-items: flex-start;
    flex-direction: column;
    gap: 10px;
  }
  .order-detail__columns,
  .order-detail__payment-grid,
  .order-detail__payment-record dl,
  .order-detail__refund-grid {
    grid-template-columns: 1fr;
  }
  .order-detail__payment-record header,
  .order-detail__payment-attaches li {
    flex-direction: column;
  }
  .order-detail__payment-record-amount {
    align-items: flex-start;
  }
  .order-detail__refund-reason {
    grid-column: auto;
  }
  .order-detail__panel {
    padding: 16px;
  }
  .order-detail__toolbar {
    justify-content: flex-start;
    flex-wrap: wrap;
  }
  .detail-edit-grid {
    grid-template-columns: 1fr;
    gap: 0;
  }
  .detail-edit-section {
    padding: 14px;
  }
  .order-detail__line-item {
    flex-direction: column;
  }
  .order-detail__line-item-amount {
    align-items: flex-start;
    text-align: left;
  }
}


.page--h5 {
  max-width: 100%;
  min-height: 100%;
  overflow-x: hidden;
  background: #e7ebf0;
}

.orders-h5 {
  display: flex;
  flex-direction: column;
  min-height: calc(100vh - 48px);
  min-height: calc(100dvh - 48px);
  color: #102033;
}

.orders-h5__bar {
  position: sticky;
  top: 0;
  z-index: 4;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  background: rgba(231, 235, 240, 0.92);
  backdrop-filter: blur(10px);
}

.orders-h5__search {
  flex: 1;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  min-width: 0;
}

.orders-h5__kind {
  flex: 1 1 132px;
}

.orders-h5__filter,
.orders-h5__pager button,
.orders-h5__ghost,
.orders-h5__solid,
.h5-nav {
  border: 0;
  background: transparent;
  font: inherit;
}

.orders-h5__filter {
  flex: 0 0 auto;
  height: 36px;
  padding: 0 12px;
  border-radius: 999px;
  background: #05152b;
  color: #fff;
  font-size: 13px;
  font-weight: 700;
}

.orders-h5__count {
  margin: 0;
  color: #6d7c8f;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.orders-h5__empty {
  margin: 48px 20px;
  color: #6d7c8f;
  text-align: center;
}

.orders-h5__list {
  margin: 0 12px;
  overflow: hidden;
  border: 1px solid rgba(16, 32, 51, 0.08);
  border-radius: 18px;
  background: #fff;
}

.orders-h5__row {
  width: 100%;
  display: grid;
  grid-template-columns: 4px minmax(0, 1fr) 16px;
  gap: 12px;
  align-items: center;
  padding: 14px 12px 14px 0;
  border: 0;
  border-bottom: 1px solid #eef2f6;
  background: #fff;
  color: inherit;
  text-align: left;
  cursor: pointer;
}

.orders-h5__row:last-child {
  border-bottom: 0;
}

.orders-h5__row:active {
  background: #f4f7fb;
}

.orders-h5__rail {
  align-self: stretch;
  border-radius: 0 3px 3px 0;
  background: #9aabbe;
}

.orders-h5__row.order-status--action-needed .orders-h5__rail {
  background: #c9842a;
}

.orders-h5__row.order-status--completed .orders-h5__rail {
  background: #1f7a4d;
}

.orders-h5__row.order-status--closed .orders-h5__rail {
  background: #8b97a6;
}

.orders-h5__row.order-row--rescheduled-unread .orders-h5__rail {
  background: #b42318;
}

.orders-h5__main {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.orders-h5__top,
.orders-h5__sub,
.orders-h5__pills {
  display: flex;
  align-items: center;
  gap: 8px;
}

.orders-h5__top {
  justify-content: space-between;
}

.orders-h5__no {
  font-size: 15px;
  font-weight: 750;
  letter-spacing: -0.02em;
}

.orders-h5__amount {
  color: #05152b;
  font-size: 15px;
  font-weight: 750;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.orders-h5__service,
.orders-h5__sub {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.orders-h5__service {
  color: #24364c;
  font-size: 14px;
}

.orders-h5__sub {
  color: #6d7c8f;
  font-size: 12px;
}

.orders-h5__pills {
  flex-wrap: wrap;
  margin-top: 4px;
}

.orders-h5__status-wrap {
  display: inline-flex;
}

.orders-h5__status {
  width: 132px;
}

.orders-h5__status :deep(.el-select__wrapper) {
  min-height: 28px;
  border-radius: 999px;
  font-size: 12px;
}

.orders-h5__pill {
  padding: 2px 7px;
  border-radius: 999px;
  background: #eef3f8;
  color: #24364c;
  font-size: 11px;
  font-weight: 700;
}

.orders-h5__pill--package {
  background: #fff4df;
  color: #9a5700;
}

.orders-h5__pill--quiet {
  background: transparent;
  color: #6d7c8f;
  padding-left: 0;
}

.orders-h5__pill--alert {
  background: #fde8e6;
  color: #b42318;
}

.orders-h5__pill--addon {
  background: #e9f7f2;
  color: #126052;
}

.orders-h5__pill--urgent {
  background: #fff0d5;
  color: #9a5700;
}

.orders-h5__pill--tag {
  background: #eef4fc;
  color: #2b5f9e;
}

.orders-h5__chevron {
  color: #9aabbe;
  font-size: 22px;
  line-height: 1;
}

.orders-h5__pager {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: auto;
  padding: 12px 16px calc(12px + env(safe-area-inset-bottom));
  color: #6d7c8f;
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}

.orders-h5__pager button {
  min-width: 72px;
  height: 36px;
  border-radius: 999px;
  background: #fff;
  color: #05152b;
  font-weight: 700;
}

.orders-h5__pager button:disabled {
  color: #b7c2ce;
}

.orders-h5__filters {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-bottom: 8px;
}

.orders-h5__filters .el-select,
.orders-h5__filters .el-date-editor,
.orders-h5__filters .el-input {
  width: 100% !important;
  max-width: 100%;
  box-sizing: border-box;
}

.orders-h5__filter-actions {
  display: flex;
  gap: 8px;
  margin-top: 6px;
}

.orders-h5__ghost,
.orders-h5__solid {
  flex: 1;
  height: 44px;
  border-radius: 12px;
  font-size: 15px;
  font-weight: 750;
}

.orders-h5__ghost {
  background: #eef2f6;
  color: #24364c;
}

.orders-h5__solid {
  background: #05152b;
  color: #fff;
}
</style>

<style>
.orders-h5-detail.el-drawer {
  background: #eef1f5;
}

.orders-h5-detail .el-drawer__body {
  max-width: 100%;
  overflow-x: hidden;
  padding: 0 0 28px;
}

.h5-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin: 0 0 12px;
}

.h5-actions button {
  min-height: 40px;
  padding: 8px 10px;
  border: 0;
  border-radius: 12px;
  background: #fff;
  color: #05152b;
  font-size: 13px;
  font-weight: 750;
}

.h5-status-select {
  width: min(148px, 46vw);
}

.orders-h5-detail .order-detail,
.orders-h5-detail .order-detail__toolbar,
.orders-h5-detail .order-detail__list,
.orders-h5-detail .order-detail__payment-grid,
.orders-h5-detail .order-detail__refund-grid {
  max-width: 100%;
  min-width: 0;
}

.orders-h5-detail .order-detail__toolbar {
  display: grid;
  grid-template-columns: 1fr 1fr;
}

.orders-h5-detail .order-detail__toolbar .el-button {
  width: 100%;
  min-width: 0;
  height: auto;
  min-height: 40px;
  margin: 0;
  white-space: normal;
}

.h5-nav {
  position: sticky;
  top: 0;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  height: 48px;
  padding: 0 8px;
  border: 0;
  background: rgba(238, 241, 245, 0.94);
  color: #05152b;
  font-size: 16px;
  font-weight: 750;
  text-align: left;
}

.h5-nav span {
  font-size: 28px;
  line-height: 1;
}

.h5-supplier {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  margin: 0 0 12px;
  padding: 14px 16px;
  border-radius: 16px;
  background: #fff;
  color: #05152b;
}

.h5-supplier__copy {
  min-width: 0;
}

.h5-supplier__copy small {
  display: block;
  margin-bottom: 4px;
  color: #6b7c90;
  font-size: 12px;
}

.h5-supplier__copy strong {
  display: block;
  overflow: hidden;
  font-size: 16px;
  font-weight: 750;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.h5-supplier__actions {
  display: flex;
  flex: none;
  gap: 8px;
}

.h5-supplier__btn {
  height: 36px;
  padding: 0 12px;
  border: 0;
  border-radius: 10px;
  background: #05152b;
  color: #fff;
  font-size: 13px;
  font-weight: 750;
}

.h5-supplier__btn--ghost {
  background: #eef2f6;
  color: #05152b;
}

.h5-assign__order,
.h5-assign__current,
.h5-assign__hint,
.h5-assign__error {
  margin: 0 0 10px;
  color: #5d6e82;
  font-size: 13px;
}
.h5-assign__error {
  color: #9f1239;
  font-size: 14px;
  font-weight: 650;
  white-space: pre-wrap;
  word-break: break-word;
}

.h5-assign__current {
  color: #05152b;
  font-weight: 750;
}

.h5-assign__current span {
  display: block;
  margin-top: 4px;
  color: #5d6e82;
  font-weight: 500;
}

.h5-assign :deep(.el-select) {
  width: 100%;
  margin-top: 8px;
}

.orders-h5-select {
  z-index: 5400 !important;
}

.h5-assign__list button {
  width: 100%;
  min-height: 44px;
  padding: 10px 12px;
  border: 1px solid #d7e0ea;
  border-radius: 12px;
  background: #fff;
  color: #05152b;
  font-size: 15px;
  font-weight: 650;
  text-align: left;
}

.h5-assign__list button.is-active {
  border-color: #05152b;
  background: #f1f4f7;
}

.h5-assign__footer {
  display: flex;
  gap: 8px;
  margin-top: 16px;
}

.h5-assign__footer button {
  flex: 1;
  height: 44px;
  border: 0;
  border-radius: 12px;
  background: #eef2f6;
  color: #05152b;
  font-size: 15px;
  font-weight: 750;
}

.h5-assign__footer button:last-child {
  background: #05152b;
  color: #fff;
}

.h5-assign__footer button:disabled {
  opacity: 0.6;
}

.h5-supplier-view {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 0;
}

.h5-supplier-view div {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.h5-supplier-view dt {
  color: #6b7c90;
  font-size: 12px;
}

.h5-supplier-view dd {
  margin: 0;
  color: #05152b;
  font-size: 15px;
  font-weight: 700;
  overflow-wrap: anywhere;
}

.orders-h5-dialog-mask {
  z-index: 5000 !important;
}

.orders-h5-detail .order-detail {
  margin: 0 12px;
}

.orders-h5-detail .order-detail__hero,
.orders-h5-detail .order-detail__toolbar {
  border-radius: 16px;
}

.orders-h5-detail .order-detail__toolbar {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.orders-h5-detail .order-detail__toolbar .el-button {
  width: 100%;
  min-width: 0;
  height: auto;
  min-height: 40px;
  margin: 0;
  white-space: normal;
}

.el-overlay:has(.orders-h5-dialog) {
  z-index: 5300 !important;
}

.el-overlay-dialog:has(.orders-h5-dialog) {
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.orders-h5-dialog.el-dialog {
  width: 100% !important;
  max-width: 100%;
  margin: 0;
  border-radius: 22px 22px 0 0;
  max-height: 92dvh;
  display: flex;
  flex-direction: column;
}

.orders-h5-dialog .el-dialog__body {
  overflow: auto;
  padding: 4px 16px 12px;
}

.orders-h5-dialog .el-dialog__footer {
  display: flex;
  gap: 8px;
  padding: 12px 16px calc(12px + env(safe-area-inset-bottom));
}

.orders-h5-dialog .el-dialog__footer .el-button {
  flex: 1;
  height: 42px;
  margin: 0;
}

.orders-h5-dialog .el-form-item {
  display: block;
}

.orders-h5-dialog .el-form-item__label {
  width: auto !important;
  height: auto;
  justify-content: flex-start;
  padding: 0 0 6px;
  line-height: 1.3;
}

.orders-h5-dialog .el-form-item__content {
  margin-left: 0 !important;
}

.orders-h5-sheet.el-drawer {
  border-radius: 22px 22px 0 0;
  max-height: 88dvh;
}

.orders-h5-sheet .el-drawer__body {
  padding: 0 16px calc(16px + env(safe-area-inset-bottom));
}

.order-print-root {
  position: fixed !important;
  left: -10000px !important;
  top: 0 !important;
  width: 190mm !important;
  min-height: 0 !important;
  background: #fff !important;
}

@page {
  size: A4 portrait;
  margin: 8mm;
}

@media print {
  body.printing-order-detail {
    height: auto !important;
    margin: 0 !important;
    overflow: visible !important;
    background: #fff !important;
  }

  body.printing-order-detail > *:not(.order-print-root) {
    display: none !important;
  }

  body.printing-order-detail > .order-print-root {
    display: block !important;
    position: static !important;
    left: auto !important;
    top: auto !important;
    width: 190mm !important;
    min-height: 0 !important;
    margin: 0 !important;
    background: #fff !important;
    break-after: avoid;
    page-break-after: avoid;
  }
}
</style>

<style>
.assign-quote-alert {
  width: min(520px, calc(100vw - 32px));
}

.assign-quote-alert .el-message-box__message {
  white-space: pre-wrap;
  word-break: break-word;
  line-height: 1.6;
  text-align: start;
}
.el-overlay:has(.assign-quote-alert) {
  z-index: 6400 !important;
}
</style>
