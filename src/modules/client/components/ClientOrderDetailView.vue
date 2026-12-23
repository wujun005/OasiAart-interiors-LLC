<template>
  <main
    class="client-order-detail"
    :class="{ 'client-order-detail--mobile': mobile }"
  >
    <div class="client-order-detail__container">
      <nav class="client-order-detail__navigation" :aria-label="locale.startsWith('ar') ? 'تنقل الحجوزات' : locale.startsWith('zh') ? '订单导航' : 'Booking navigation'">
        <button class="client-order-detail__back" type="button" @click="goBack">
          <span aria-hidden="true">←</span>
          {{ locale.startsWith('ar') ? "العودة إلى كل الحجوزات" : locale.startsWith("zh") ? "返回全部订单" : "Back to My Bookings" }}
        </button>
      </nav>

      <section v-if="loading" class="client-order-detail__state">
        <span class="client-order-detail__spinner" />
        {{
          locale.startsWith('ar') ? "جارٍ تحميل حجزك…" : locale.startsWith("zh") ? "正在加载订单…" : "Loading your booking…"
        }}
      </section>
      <section
        v-else-if="!order"
        class="client-order-detail__state client-order-detail__state--empty"
      >
        <strong>{{
          locale.startsWith('ar') ? "لم يتم العثور على الحجز" : locale.startsWith("zh") ? "未找到该订单" : "Booking not found"
        }}</strong>
        <p>
          {{
            locale.startsWith('ar') ? "قد يكون الحجز ما زال قيد المزامنة. حدّث الصفحة بعد قليل أو ارجع إلى طلباتك." : locale.startsWith("zh")
              ? "订单可能仍在同步，请稍后刷新或返回订单列表。"
              : "The booking may still be syncing. Please refresh shortly or return to your orders."
          }}
        </p>
        <button type="button" @click="goBack">
          {{ locale.startsWith('ar') ? "عرض حجوزاتي" : locale.startsWith("zh") ? "查看订单列表" : "View My Bookings" }}
        </button>
      </section>

      <template v-else>
        <header class="client-order-detail__hero">
          <div>
            <span class="client-order-detail__eyebrow hourx-wordmark"
              >HourX Home Services</span
            >
            <h1>
              {{ locale.startsWith('ar') ? "تفاصيل الحجز" : locale.startsWith("zh") ? "订单详情" : "Booking Details" }}
            </h1>
            <p>{{ locale.startsWith('ar') ? "مرجع الحجز" : locale.startsWith("zh") ? "预约编号" : "Booking Reference" }}: {{ order.orderNo }}</p>
          </div>
          <div class="client-order-detail__hero-actions">
            <span class="client-order-detail__status" :class="`is-${statusTone}`">{{ statusText }}</span>
            <div v-if="!mobile && visibleActions.length" class="client-order-detail__actions">
              <button
                v-for="action in visibleActions"
                :key="action.key"
                type="button"
                :class="action.tone"
                @click="runAction(action.key)"
              >
                {{ action.label }}
              </button>
            </div>
          </div>
        </header>

        <div class="client-order-detail__progress-panel">
          <section
            class="client-order-detail__progress"
            :class="{ 'has-service-stages': serviceProgressSteps.length }"
            :aria-label="locale.startsWith('ar') ? 'تقدم الحجز' : locale.startsWith('zh') ? '订单进度' : 'Booking progress'"
          >
            <div
              v-for="(step, index) in displayedProgressSteps"
              :key="index"
              :class="{ 'is-active': index <= displayedProgressIndex }"
              :aria-current="index === displayedProgressIndex ? 'step' : undefined"
            >
              <span class="client-order-detail__progress-icon">
                <i>{{ index < displayedProgressIndex ? "✓" : index + 1 }}</i>
              </span>
              <span class="client-order-detail__progress-label">{{ step.label }}</span>
              <span v-if="step.time" class="client-order-detail__progress-time">{{ step.time }}</span>
            </div>
          </section>

          <section
            class="client-order-detail__status-box"
            :class="`is-${statusTone}`"
            aria-live="polite"
          >
            <span aria-hidden="true">✓</span>
            <div>
              <strong>{{ statusBoxTitle }}</strong>
              <p v-if="statusBoxMessage">{{ statusBoxMessage }}</p>
            </div>
          </section>
        </div>

        <AddExtraServiceButton v-if="canAddExtra" class="client-order-detail__extras" @click="runAction('add-addons')" />

        <div class="client-order-detail__grid">
          <div class="client-order-detail__column">
            <section
              class="client-order-detail__panel client-order-detail__service"
            >
              <div class="client-order-detail__section-title">
                <span>{{
                  locale.startsWith('ar') ? "الخدمة المحجوزة" : locale.startsWith("zh") ? "服务内容" : "Booked Service"
                }}</span>
              </div>
              <div class="client-order-detail__service-main">
                <img :src="orderImage || order.spuImage || fallbackImage" :alt="serviceTitle" />
                <div>
                  <h2>{{ serviceTitle }}</h2>
                  <p v-if="naturalSpecText" class="client-order-detail__service-variant">
                    {{ naturalSpecText }}
                  </p>
                  <p v-if="!mobile && singlePackageService" class="client-order-detail__service-variant">
                    {{ singlePackageService.times }}
                  </p>
                </div>
              </div>
              <div
                v-if="serviceDescriptionHtml"
                class="client-order-detail__service-description"
                v-html="serviceDescriptionHtml"
              />
              <ul v-if="!mobile && packageItemViews.length && !singlePackageService" class="client-order-detail__package-items">
                <li v-for="item in packageItemViews" :key="item.id">
                  <strong>{{ item.name }}</strong>
                  <small v-if="item.spec">{{ item.spec }}</small>
                  <span>{{ item.times }}</span>
                </li>
              </ul>
              <div v-if="purchasedAttaches.length" class="client-order-detail__attaches">
                <b>{{ locale.startsWith('ar') ? "خدمات إضافية" : locale.startsWith("zh") ? "附加项" : "Add-ons" }}</b>
                <ul>
                  <li v-for="item in purchasedAttaches" :key="item.id">
                    <div>
                      <strong>{{ item.label }}</strong>
                      <small v-if="item.typeName && item.typeName !== item.label">{{ item.typeName }}</small>
                      <small v-if="item.source" :class="{ 'is-addon': item.addon }">{{ item.source }}</small>
                      <em v-if="attachQuantityText(item)">{{ attachQuantityText(item) }}</em>
                    </div>
                    <dl>
                      <div v-if="item.unitPriceWithTax != null">
                        <dt>{{ locale.startsWith('ar') ? "سعر الوحدة شامل الضريبة" : locale.startsWith("zh") ? "含税单价" : "Unit price incl. VAT" }}</dt>
                        <dd>{{ formatAed(item.unitPriceWithTax) }}</dd>
                      </div>
                      <div v-else-if="item.unitPriceWithoutTax != null">
                        <dt>{{ locale.startsWith('ar') ? "سعر الوحدة غير شامل الضريبة" : locale.startsWith("zh") ? "不含税单价" : "Unit price excl. VAT" }}</dt>
                        <dd>{{ formatAed(item.unitPriceWithoutTax) }}</dd>
                      </div>
                      <div v-if="item.amountWithoutTax != null">
                        <dt>{{ locale.startsWith('ar') ? "المجموع الفرعي غير شامل الضريبة" : locale.startsWith("zh") ? "不含税小计" : "Subtotal excl. VAT" }}</dt>
                        <dd>{{ formatAed(item.amountWithoutTax) }}</dd>
                      </div>
                      <div v-if="item.taxAmount != null">
                        <dt>{{ locale.startsWith('ar') ? "ضريبة القيمة المضافة" : locale.startsWith("zh") ? "税额" : "VAT" }}</dt>
                        <dd>{{ formatAed(item.taxAmount) }}</dd>
                      </div>
                      <div v-if="item.amountWithTax != null">
                        <dt>{{ locale.startsWith('ar') ? "الإجمالي شامل الضريبة" : locale.startsWith("zh") ? "含税金额" : "Total incl. VAT" }}</dt>
                        <dd>{{ formatAed(item.amountWithTax) }}</dd>
                      </div>
                    </dl>
                  </li>
                </ul>
              </div>
            </section>

            <section v-if="mobile && isPackageOrder" class="client-order-detail__panel">
              <div class="client-order-detail__section-title">
                <span>{{ t("client.home.packages.includedServices") }}</span>
              </div>
              <p v-if="packageValidText" class="client-order-detail__included-validity">{{ packageValidText }}</p>
              <ul v-if="packageServiceSummaries.length" class="client-order-detail__included-services">
                <li v-for="service in packageServiceSummaries" :key="service.key">
                  <strong>{{ service.name }}</strong>
                  <span v-if="service.spec">{{ service.spec }}</span>
                  <span v-if="service.timesText">{{ service.timesText }}</span>
                </li>
              </ul>
              <p v-else class="client-order-detail__included-validity">{{ packageRemainingText }}</p>
            </section>

            <section
              v-if="isPackageOrder"
              class="client-order-detail__fulfillments"
              :class="{ 'client-order-detail__panel': !mobile }"
            >
              <div
                v-if="!mobile || packageVisitPlan.total || !packageFulfillmentViews.length || canBookPackageVisit || packageVisitRefreshNeeded"
                :class="{ 'client-order-detail__panel': mobile }"
              >
                <div class="client-order-detail__section-title client-order-detail__visits-header">
                  <h2>{{ packageVisitsHeading }}</h2>
                  <p v-if="packageVisitPlan.total || packageUsage.cancelledTimes" class="client-order-detail__visit-count">
                    {{ packageVisitTotalText }}
                  </p>
                </div>
                <div v-if="showPackageVisitTrack" class="client-order-detail__visit-progress">
                  <ol
                    ref="packageVisitTrack"
                    class="client-order-detail__visit-track"
                    :style="{ '--visit-count': packageVisitPlan.total }"
                    :aria-label="locale.startsWith('ar') ? 'تقدم زيارات الباقة' : locale.startsWith('zh') ? '套餐预约进度' : 'Package visit progress'"
                    :tabindex="packageVisitPlan.total > 3 ? 0 : undefined"
                  >
                    <li
                      v-for="visit in packageVisitPlan.rounds"
                      :key="visit.number"
                      class="client-order-detail__visit-step"
                      :class="[`is-${visit.state}`, { 'is-next': visit.number === packageVisitPlan.next }]"
                      :aria-current="visit.number === packageVisitPlan.next ? 'step' : undefined"
                    >
                      <span class="client-order-detail__visit-step-marker" aria-hidden="true">
                        {{ visit.state === "completed" ? "✓" : visit.state === "cancelled" ? "×" : visit.number }}
                      </span>
                      <strong>{{ packageVisitLabel(visit.number) }}</strong>
                      <small>{{ visitStepLabel(visit) }}</small>
                    </li>
                  </ol>
                </div>
                <div class="client-order-detail__visit-actions">
                  <p
                    v-if="packagePreviousVisitOpen && packageBookableServices.length"
                    class="client-order-detail__visit-count"
                  >
                    {{ packageNextVisitHint(locale) }}
                  </p>
                  <button
                    v-if="canBookPackageVisit && !showNextVisitInActions"
                    type="button"
                    class="client-order-detail__book-visit"
                    :disabled="bookVisitSubmitting"
                    @click="openBookVisit"
                  >
                    {{ scheduleVisitLabel }}
                  </button>
                  <template v-else-if="packageVisitRefreshNeeded">
                    <p role="status" class="client-order-detail__visit-count">
                      {{ bookVisitSubmitting
                        ? (locale.startsWith('ar') ? "جارٍ تحديث تقدم الزيارات…" : locale.startsWith("zh") ? "正在更新预约进度…" : "Updating visit progress…")
                        : (locale.startsWith('ar') ? "تم حجز الزيارة. حدّث الصفحة لرؤية أحدث التقدم." : locale.startsWith("zh") ? "预约已提交，请刷新预约进度。" : "Visit booked. Refresh to see the latest progress.") }}
                    </p>
                    <button
                      v-if="!bookVisitSubmitting"
                      type="button"
                      class="client-order-detail__book-visit"
                      @click="retryPackageVisitRefresh"
                    >
                      {{ locale.startsWith('ar') ? "تحديث الزيارات" : locale.startsWith("zh") ? "刷新预约进度" : "Refresh visits" }}
                    </button>
                  </template>
                </div>

                <p
                  v-if="!packageFulfillmentViews.length"
                  class="client-order-detail__fulfillment-empty"
                >
                  {{
                    locale.startsWith('ar') ? "لم تُجدول أي زيارة بعد. ستظهر الحجوزات القادمة هنا." : locale.startsWith("zh")
                      ? "暂无预约记录，后续预约会显示在这里。"
                      : "No visits have been scheduled yet. Future bookings will appear here."
                  }}
                </p>
              </div>

              <div v-if="packageFulfillmentViews.length" class="client-order-detail__fulfillment-list">
                <article
                  v-for="visit in packageFulfillmentViews"
                  :key="visit.id"
                  :id="highlightedVisit === visit.fulfillmentNo && visit.fulfillmentNo ? 'booking-schedule' : undefined"
                  :tabindex="highlightedVisit === visit.fulfillmentNo && visit.fulfillmentNo ? -1 : undefined"
                  class="client-order-detail__fulfillment-card"
                  :class="{ 'is-rescheduled-time': highlightedVisit === visit.fulfillmentNo && visit.fulfillmentNo }"
                >
                  <header>
                    <div class="client-order-detail__fulfillment-badges">
                      <span v-if="visit.visitLabel" class="client-order-detail__visit-number">
                        {{ visit.visitLabel }}
                      </span>
                      <span
                        class="client-order-detail__fulfillment-status"
                        :class="`is-${visit.statusTone}`"
                      >
                        {{ visit.statusText }}
                      </span>
                    </div>
                    <div class="client-order-detail__fulfillment-identity">
                      <h3>{{ visit.visitLabel || visit.serviceName }}</h3>
                      <p v-if="visit.includedServices.length" class="client-order-detail__visit-includes">
                        {{ orderCopy("This visit includes", "本次服务", "تشمل هذه الزيارة") }}：{{ visit.includedServices.join(locale.startsWith("zh") ? "、" : ", ") }}
                      </p>
                      <small v-if="visit.fulfillmentNo">{{ visit.fulfillmentNo }}</small>
                    </div>
                  </header>

                  <div class="client-order-detail__fulfillment-facts">
                    <div>
                      <span aria-hidden="true">◷</span>
                      <p>
                        <small>{{
                          locale.startsWith('ar') ? "الوقت المحدد" : locale.startsWith("zh") ? "预约时间" : "Scheduled time"
                        }}</small>
                        <strong>{{ visit.scheduleText }}</strong>
                      </p>
                    </div>
                    <div>
                      <span aria-hidden="true">⌖</span>
                      <p>
                        <small>{{
                          locale.startsWith('ar') ? "عنوان الخدمة" : locale.startsWith("zh") ? "服务地址" : "Service address"
                        }}</small>
                        <strong>{{ visit.addressText }}</strong>
                      </p>
                    </div>
                    <div v-if="visit.contactText">
                      <span aria-hidden="true">♙</span>
                      <p>
                        <small>{{
                          locale.startsWith('ar') ? "جهة اتصال الحجز" : locale.startsWith("zh") ? "预约联系人" : "Booking contact"
                        }}</small>
                        <strong>{{ visit.contactText }}</strong>
                      </p>
                    </div>
                  </div>

                  <dl v-if="visit.completedAtText" class="client-order-detail__visit-times">
                    <div>
                      <dt>{{ customerServiceStageLabel(2, locale) }}</dt><dd>{{ visit.completedAtText }}</dd>
                    </div>
                  </dl>

                  <p v-if="visit.remark" class="client-order-detail__fulfillment-note">
                    <b>{{ locale.startsWith('ar') ? "ملاحظات الحجز" : locale.startsWith("zh") ? "预约备注" : "Booking notes" }}</b>
                    {{ visit.remark }}
                  </p>
                  <p
                    v-if="visit.cancelTimeText"
                    class="client-order-detail__fulfillment-note is-cancelled"
                  >
                    <b>{{ locale.startsWith('ar') ? "الإلغاء" : locale.startsWith("zh") ? "取消信息" : "Cancellation" }}</b>
                    {{ visit.cancelTimeText }}
                  </p>
                  <p v-if="visit.rescheduleNotice" class="client-order-detail__reschedule-notice" role="status">
                    {{ visit.rescheduleNotice }}
                  </p>
                  <div v-if="visit.canReschedule || visit.canCancel" class="client-order-detail__visit-actions">
                    <button v-if="visit.canReschedule" type="button" @click="openVisitReschedule(visit)">
                      {{ orderCopy("Reschedule", "改期", "تغيير الموعد") }}
                    </button>
                    <button
                      v-if="visit.canCancel"
                      type="button"
                      class="is-danger"
                      :disabled="visitCancelling === visit.fulfillmentNo"
                      @click="cancelVisit(visit)"
                    >
                      {{ locale.startsWith('ar') ? "إلغاء هذه الزيارة" : locale.startsWith("zh") ? "取消这次上门" : "Cancel this visit" }}
                    </button>
                  </div>
                </article>
              </div>
            </section>

            <section class="client-order-detail__panel">
              <div class="client-order-detail__section-title">
                <span>{{
                  locale.startsWith('ar') ? "جدول الخدمة" : locale.startsWith("zh") ? "服务安排" : "Service Schedule"
                }}</span>
              </div>
              <dl class="client-order-detail__facts">
                <template v-if="isPackageOrder && !mobile">
                  <div
                    v-for="service in packageServiceSummaries"
                    :key="service.key"
                  >
                    <dt>◷</dt>
                    <dd>
                      <small
                        >{{ service.name
                        }}<template v-if="service.spec">
                          · {{ service.spec }}</template
                        ></small
                      ><strong>{{ service.timesText }}</strong>
                    </dd>
                  </div>
                  <div v-if="!packageServiceSummaries.length">
                    <dt>◷</dt>
                    <dd>
                      <small>{{ t("client.home.packages.remainingLabel") }}</small
                      ><strong>{{ packageRemainingText }}</strong>
                    </dd>
                  </div>
                  <div v-if="packageValidText">
                    <dt>⌖</dt>
                    <dd>
                      <small>{{ t("client.home.packages.validity") }}</small
                      ><strong>{{ packageValidText }}</strong>
                    </dd>
                  </div>
                </template>
                <div
                  v-if="!isPackageOrder || (mobile && order.serviceDateTime)"
                  :id="!isPackageOrder ? 'booking-schedule' : undefined"
                  :tabindex="!isPackageOrder ? -1 : undefined"
                  :class="{ 'is-rescheduled-time': !isPackageOrder && highlightedVisit === '' }"
                >
                  <dt>◷</dt>
                  <dd>
                    <small>{{
                      locale.startsWith('ar') ? "تاريخ الخدمة ووقتها" : locale.startsWith("zh") ? "服务时间" : "Service Date & Time"
                    }}</small
                    ><strong>{{ formattedServiceSchedule }}</strong>
                  </dd>
                </div>
                <div v-if="!isPackageOrder || (mobile && serviceAddressText)">
                  <dt>⌖</dt>
                  <dd>
                    <small>{{
                      locale.startsWith('ar') ? "عنوان الخدمة" : locale.startsWith("zh") ? "服务地址" : "Service Address"
                    }}</small
                    ><strong>{{ displayValue(serviceAddressText) }}</strong>
                  </dd>
                </div>
                <div>
                  <dt>▣</dt>
                  <dd>
                    <small>{{
                      locale.startsWith('ar') ? "تاريخ الحجز" : locale.startsWith("zh") ? "创建时间" : "Booked On"
                    }}</small
                    ><strong>{{ formattedCreatedAt }}</strong>
                  </dd>
                </div>
              </dl>
            </section>
          </div>

          <div class="client-order-detail__column">
            <section class="client-order-detail__panel">
              <div class="client-order-detail__section-title">
                <span>{{
                  locale.startsWith('ar') ? "ملخص الدفع" : locale.startsWith("zh") ? "支付摘要" : "Payment Summary"
                }}</span>
              </div>
              <dl class="client-order-detail__info-list">
                <div v-if="paymentSummaryText">
                  <dt>{{ paymentSummaryLabel }}</dt>
                  <dd>{{ paymentSummaryText }}</dd>
                </div>
                <template v-if="serverPaymentSummary">
                  <div v-for="row in serverPaymentSummary.rows" :key="row.key" class="is-payment-item">
                    <dt>{{ row.label }}</dt>
                    <dd>{{ formatAed(row.amount) }}</dd>
                  </div>
                  <div v-if="serverPaymentSummary.savedAmount > 0" class="is-discount">
                    <dt>{{ paymentVoucherLabel }}</dt>
                    <dd>− {{ formatAed(serverPaymentSummary.savedAmount) }}</dd>
                  </div>
                </template>
                <template v-else>
                <div v-if="campaignCatalog != null">
                  <dt>{{ locale.startsWith('ar') ? "السعر قبل العرض غير شامل الضريبة" : locale.startsWith("zh") ? "活动前价格（不含税）" : "Price before deal excl. VAT" }}</dt>
                  <dd>{{ formatAed(campaignCatalog) }}</dd>
                </div>
                <div v-if="campaignDiscount > 0" class="is-discount">
                  <dt>{{ campaignLabel }}</dt>
                  <dd>− {{ formatAed(campaignDiscount) }}</dd>
                </div>
                <div v-if="couponPriceLines.length" class="client-order-detail__price-lines">
                  <table>
                    <thead>
                      <tr>
                        <th>{{ locale.startsWith('ar') ? "البند" : locale.startsWith("zh") ? "项目" : "Item" }}</th>
                        <th>{{ locale.startsWith('ar') ? "الأصلي" : locale.startsWith("zh") ? "原价" : "Original" }}</th>
                        <th>{{ locale.startsWith('ar') ? "بعد الخصم" : locale.startsWith("zh") ? "折后价" : "Discounted" }}</th>
                        <th>{{ locale.startsWith('ar') ? "التوفير" : locale.startsWith("zh") ? "优惠" : "Saved" }}</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr v-for="line in couponPriceLines" :key="line.key">
                        <td :data-label="locale.startsWith('ar') ? 'البند' : locale.startsWith('zh') ? '项目' : 'Item'">{{ line.name }}</td>
                        <td :data-label="locale.startsWith('ar') ? 'الأصلي' : locale.startsWith('zh') ? '原价' : 'Original'">{{ formatAed(line.original) }}</td>
                        <td :data-label="locale.startsWith('ar') ? 'بعد الخصم' : locale.startsWith('zh') ? '折后价' : 'Discounted'">{{ formatAed(line.discounted) }}</td>
                        <td :data-label="locale.startsWith('ar') ? 'التوفير' : locale.startsWith('zh') ? '优惠' : 'Saved'">− {{ formatAed(line.discount) }}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <div v-else-if="couponOriginal != null">
                  <dt>{{ locale.startsWith('ar') ? "السعر الأصلي غير شامل الضريبة" : locale.startsWith("zh") ? "商品原价（不含税）" : "Original price excl. VAT" }}</dt>
                  <dd>{{ formatAed(couponOriginal) }}</dd>
                </div>
                <div v-if="couponBefore != null">
                  <dt>{{ locale.startsWith('ar') ? "قبل القسيمة شامل الضريبة" : locale.startsWith("zh") ? "用券前含税" : "Before voucher incl. VAT" }}</dt>
                  <dd>{{ formatAed(couponBefore) }}</dd>
                </div>
                <div v-if="couponDiscount > 0" class="is-discount">
                  <dt>{{ couponLabel }}</dt>
                  <dd>− {{ formatAed(couponDiscount) }}</dd>
                </div>
                <div v-for="line in addonChargeLines" :key="line.key">
                  <dt>{{ line.label }}</dt>
                  <dd>{{ line.amountText }}</dd>
                </div>
                <div>
                  <dt>{{ locale.startsWith('ar') ? "المجموع الفرعي" : locale.startsWith("zh") ? "小计" : "Subtotal" }}</dt>
                  <dd>{{ formatAed(orderSubtotal) }}</dd>
                </div>
                </template>
                <div v-if="displayedVat != null">
                  <dt>{{ locale.startsWith('ar') ? "ضريبة القيمة المضافة (5%)" : locale.startsWith("zh") ? "增值税（VAT 5%）" : "VAT (5%)" }}</dt>
                  <dd>{{ formatAed(displayedVat) }}</dd>
                </div>
                <div
                  class="is-total"
                  :class="{ 'has-refund-breakdown': showRefundBreakdown }"
                >
                  <dt>
                    {{ locale.startsWith("ar") ? (rawStatus === 1 || rawStatus === 2 ? "الإجمالي المدفوع شامل الضريبة" : "الإجمالي شامل الضريبة") : locale.startsWith("zh") ? "订单总计（含税）" : rawStatus === 1 || rawStatus === 2 ? "Total Paid" : "Total" }}
                  </dt>
                  <dd v-if="displayedOrderTotal === 0 && hasFreeOrderPrice(order) && !showRefundBreakdown">
                    <ZeroPrice :original="order?.originalAmountWithTax" />
                  </dd>
                  <dd v-else>{{ formatAed(displayedOrderTotal) }}</dd>
                </div>
                <div v-if="showRefundBreakdown" class="is-refund-deduction">
                  <dt>{{ locale.startsWith('ar') ? "المبلغ المخصوم" : locale.startsWith("zh") ? "扣款金额" : "Deducted amount" }}</dt>
                  <dd>− {{ formatAed(refundHandlingFeeAmount) }}</dd>
                </div>
                <div v-if="showRefundBreakdown" class="is-refund-amount">
                  <dt>{{ locale.startsWith('ar') ? "مبلغ الاسترداد" : locale.startsWith("zh") ? "退款金额" : "Refund amount" }}</dt>
                  <dd>{{ formatAed(refundedAmount) }}</dd>
                </div>
              </dl>
              <button
                class="client-order-detail__receipt-link"
                type="button"
                :disabled="receiptPreviewing"
                @click="startReceiptEmail"
              >
                {{ locale.startsWith('ar') ? "إيصال الدفع" : locale.startsWith("zh") ? "付款收据" : "Payment receipt" }}
              </button>
            </section>

            <div v-if="showNextVisitInActions || (mobile && visibleActions.length)" class="client-order-detail__actions client-order-detail__receipt-actions">
              <button
                v-if="showNextVisitInActions"
                type="button"
                class="primary"
                :disabled="bookVisitSubmitting"
                @click="openBookVisit"
              >
                {{ scheduleVisitLabel }}
              </button>
              <button
                v-for="action in visibleActions"
                :key="action.key"
                type="button"
                :class="action.tone"
                @click="runAction(action.key)"
              >
                {{ action.label }}
              </button>
            </div>

            <section class="client-order-detail__panel">
              <div class="client-order-detail__section-title">
                <span>{{
                  locale.startsWith('ar') ? "بيانات الاتصال" : locale.startsWith("zh") ? "联系人信息" : "Contact Details"
                }}</span>
              </div>
              <dl class="client-order-detail__info-list">
                <div>
                  <dt>{{ locale.startsWith('ar') ? "العميل" : locale.startsWith("zh") ? "联系人" : "Customer" }}</dt>
                  <dd>
                    {{
                      displayValue(formatContactName(order.firstName, order.lastName))
                    }}
                  </dd>
                </div>
                <div>
                  <dt>{{ locale.startsWith('ar') ? "الهاتف" : locale.startsWith("zh") ? "联系电话" : "Phone" }}</dt>
                  <dd>{{ displayValue(order.phone) }}</dd>
                </div>
                <div>
                  <dt>{{ locale.startsWith('ar') ? "البريد الإلكتروني" : locale.startsWith("zh") ? "邮箱" : "Email" }}</dt>
                  <dd>{{ displayValue(orderEmail) }}</dd>
                </div>
                <div v-if="String(order.remark || '').trim()">
                  <dt>
                    {{ locale.startsWith('ar') ? "ملاحظات الحجز" : locale.startsWith("zh") ? "预订备注" : "Booking notes" }}
                  </dt>
                  <dd>{{ displayValue(order.remark) }}</dd>
                </div>
                <div v-if="String(order.additionalNotes || '').trim()">
                  <dt>
                    {{ locale.startsWith('ar') ? "ملاحظات العنوان" : locale.startsWith("zh") ? "地址额外备注" : "Address notes" }}
                  </dt>
                  <dd>{{ displayValue(order.additionalNotes) }}</dd>
                </div>
              </dl>
            </section>
          </div>
        </div>
      </template>
    </div>

    <div
      v-if="reviewDialogVisible"
      class="client-order-detail__review-backdrop"
      role="presentation"
      @click.self="closeReview"
    >
      <section
        class="client-order-detail__review-dialog"
        role="dialog"
        aria-modal="true"
        :aria-label="locale.startsWith('ar') ? 'اترك تقييماً' : locale.startsWith('zh') ? '留下评价' : 'Leave Feedback'"
      >
        <button
          class="client-order-detail__review-close"
          type="button"
          :disabled="reviewSubmitting"
          :aria-label="locale.startsWith('ar') ? 'إغلاق' : locale.startsWith('zh') ? '关闭' : 'Close'"
          @click="closeReview"
        >
          ×
        </button>
        <span class="client-order-detail__review-kicker">{{
          locale.startsWith('ar') ? "تقييم الخدمة" : locale.startsWith("zh") ? "服务评价" : "SERVICE REVIEW"
        }}</span>
        <h2>{{ locale.startsWith('ar') ? "اترك تقييماً" : locale.startsWith("zh") ? "留下评价" : "Leave Feedback" }}</h2>
        <p>
          {{
            locale.startsWith('ar') ? `كيف كانت خدمة ${serviceTitle}؟` : locale.startsWith("zh")
              ? `请评价本次${serviceTitle}服务。`
              : `How was your ${serviceTitle} service?`
          }}
        </p>
        <span class="client-order-detail__review-field-label">
          {{ locale.startsWith('ar') ? "التقييم" : locale.startsWith("zh") ? "评分" : "Rating" }}
        </span>
        <div
          class="client-order-detail__review-stars"
          :aria-label="locale.startsWith('ar') ? 'التقييم' : locale.startsWith('zh') ? '评分' : 'Rating'"
        >
          <button
            v-for="star in 5"
            :key="star"
            type="button"
            :class="{ 'is-active': star <= reviewRating }"
            @click="reviewRating = star"
          >
            ★
          </button>
        </div>
        <small
          v-if="reviewRatingLabel"
          class="client-order-detail__review-rating-label"
        >
          {{ reviewRatingLabel }}
        </small>
        <div class="client-order-detail__review-tag-field">
          <span class="client-order-detail__review-field-label">
            {{
              locale.startsWith('ar') ? "ما الذي أعجبك أكثر؟" : locale.startsWith("zh")
                ? "你最满意什么？"
                : "WHAT DID YOU LIKE MOST?"
            }}
          </span>
          <div class="client-order-detail__review-tags">
            <button
              v-for="tag in reviewTagOptions"
              :key="tag"
              type="button"
              :class="{ 'is-selected': reviewTags.includes(tag) }"
              @click="toggleReviewTag(tag)"
            >
              {{ tag }}
            </button>
          </div>
        </div>
        <span class="client-order-detail__review-field-label">
          {{ locale.startsWith('ar') ? "تعليق" : locale.startsWith("zh") ? "评价内容" : "Comment" }}
        </span>
        <textarea
          v-model.trim="reviewContent"
          maxlength="500"
          :placeholder="
            locale.startsWith('ar') ? 'اكتب تقييمك…' : locale.startsWith('zh') ? '写下您的服务体验…' : 'Write your review…'
          "
        />
        <small class="client-order-detail__review-counter">
          {{ reviewContent.length }}/500
        </small>
        <p v-if="reviewError" class="client-order-detail__review-error">
          {{ reviewError }}
        </p>
        <button
          class="client-order-detail__review-submit"
          type="button"
          :disabled="reviewSubmitting"
          @click="submitFeedback"
        >
          {{
            reviewSubmitting
              ? locale.startsWith('ar') ? "جارٍ الإرسال…" : locale.startsWith("zh")
                ? "提交中…"
                : "Submitting…"
              : locale.startsWith('ar') ? "إرسال التقييم" : locale.startsWith("zh")
                ? "提交评价"
                : "Submit Review"
          }}
        </button>
      </section>
    </div>

    <div
      v-if="receiptDialogOpen"
      class="client-order-detail__review-backdrop"
      role="presentation"
      @click.self="closeReceiptDialog"
    >
      <section
        class="client-order-detail__review-dialog"
        role="dialog"
        aria-modal="true"
        :aria-label="locale.startsWith('zh') ? '发送付款收据' : 'Send payment receipt'"
      >
        <button
          class="client-order-detail__review-close"
          type="button"
          :disabled="receiptSending || receiptOpening"
          :aria-label="locale.startsWith('zh') ? '关闭' : 'Close'"
          @click="closeReceiptDialog"
        >
          ×
        </button>
        <h2>{{ locale.startsWith('zh') ? '发送付款收据' : locale.startsWith('ar') ? 'إرسال إيصال الدفع' : 'Send payment receipt' }}</h2>
        <p>{{ locale.startsWith('zh') ? '收据会发到这个邮箱。' : locale.startsWith('ar') ? 'سيُرسل الإيصال إلى هذا البريد.' : 'The receipt will be emailed to this address.' }}</p>
        <p v-if="receiptCount > 0">
          {{ locale.startsWith('zh') ? `邮件里会附上 ${receiptCount} 份收据。` : locale.startsWith('ar') ? `سيُرفق ${receiptCount} إيصال في الرسالة.` : `${receiptCount} receipt will be attached.` }}
        </p>
        <label class="client-order-detail__receipt-email">
          <span>{{ locale.startsWith('zh') ? '邮箱' : locale.startsWith('ar') ? 'البريد الإلكتروني' : 'Email' }}</span>
          <input v-model="receiptEmail" type="email" :disabled="receiptSending || receiptOpening" />
        </label>
        <div class="client-order-detail__receipt-dialog-actions">
          <button type="button" :disabled="receiptSending || receiptOpening" @click="openStripeReceipt">
            {{ locale.startsWith('zh') ? '打开收据' : locale.startsWith('ar') ? 'فتح الإيصال' : 'Open receipt' }}
          </button>
          <button type="button" class="primary" :disabled="receiptSending || receiptOpening" @click="sendReceiptEmail">
            {{ locale.startsWith('zh') ? '发送' : locale.startsWith('ar') ? 'إرسال' : 'Send' }}
          </button>
        </div>
      </section>
    </div>
    <RescheduleSuccessDialog
      v-if="rescheduleConfirmationOpen && latestReschedule"
      :appointment="latestReschedule"
      :locale="locale"
      @view="viewRescheduledBooking"
      @dismiss="rescheduleConfirmationOpen = false"
    />
    <H5BookingRescheduleSheet
      v-if="mobile"
      :view="rescheduleDialogVisible ? 'reschedule' : manageBookingVisible ? 'manage' : null"
      :locale="locale"
      :visit-label="rescheduleForm.visitLabel"
      :guidance="packageRescheduleGuidance"
      :date="rescheduleForm.serviceTime"
      :minimum-date="minRescheduleDate"
      :maximum-date="isPackageOrder ? packageLastDate : ''"
      :time-range="rescheduleForm.timeRange"
      :slots="selectableRescheduleTimeOptions"
      :loading="isRescheduleTimeLoading"
      :failed="rescheduleTimeFailed"
      :submitting="isRescheduleSubmitting"
      :allow-reschedule="canRescheduleRegularOrder"
      @close="closeReschedule"
      @open-reschedule="openReschedule"
      @open-refund="openMobileRefund"
      @change-date="changeMobileRescheduleDate"
      @change-time="rescheduleForm.timeRange = $event"
      @retry="fetchRescheduleAvailableTimes"
      @submit="submitReschedule"
    />
    <div
      v-if="!mobile && rescheduleDialogVisible"
      class="client-order-detail__review-backdrop"
      role="presentation"
      @click.self="closeReschedule"
    >
      <section
        class="client-order-detail__review-dialog client-order-detail__reschedule-dialog"
        role="dialog"
        aria-modal="true"
        :aria-label="locale.startsWith('ar') ? 'إدارة الحجز' : locale.startsWith('zh') ? '管理预订' : 'Manage Booking'"
      >
        <button
          class="client-order-detail__review-close"
          type="button"
          :disabled="isRescheduleSubmitting"
          :aria-label="locale.startsWith('ar') ? 'إغلاق' : locale.startsWith('zh') ? '关闭' : 'Close'"
          @click="closeReschedule"
        >
          ×
        </button>
        <span class="client-order-detail__review-kicker">{{
          locale.startsWith('ar') ? "إدارة الحجز" : locale.startsWith("zh") ? "管理预订" : "MANAGE BOOKING"
        }}</span>
        <h2>
          {{
            rescheduleForm.visitLabel
              ? locale.startsWith('ar') ? `إعادة جدولة ${rescheduleForm.visitLabel}` : locale.startsWith("zh")
                ? `调整${rescheduleForm.visitLabel}`
                : `Reschedule ${rescheduleForm.visitLabel}`
              : locale.startsWith('ar') ? "إعادة جدولة الحجز" : locale.startsWith("zh")
                ? "调整服务时间"
                : "Reschedule Booking"
          }}
        </h2>

        <div class="client-order-detail__reschedule-summary">
          <span>{{ serviceTitle }}</span>
          <small>{{
            locale.startsWith('ar') ? "الموعد الحالي" : locale.startsWith("zh") ? "当前安排" : "Current Appointment"
          }}</small>
          <strong>{{ rescheduleForm.summaryText || formattedServiceSchedule }}</strong>
        </div>

        <div class="client-order-detail__reschedule-grid">
          <label>
            <span>{{
              locale.startsWith('ar') ? "تاريخ الخدمة الجديد" : locale.startsWith("zh") ? "新的服务日期" : "New Service Date"
            }}</span>
            <el-config-provider :locale="rescheduleDatePickerLocale">
              <el-date-picker
                v-model="rescheduleForm.serviceTime"
                class="client-order-detail__reschedule-date"
                type="date"
                format="YYYY-MM-DD"
                value-format="YYYY-MM-DD"
                :editable="false"
                :clearable="false"
                :disabled-date="isRescheduleDateDisabled"
                :placeholder="
                  locale.startsWith('ar') ? 'اختر تاريخ الخدمة' : locale.startsWith('zh')
                    ? '请选择服务日期'
                    : 'Select service date'
                "
                @change="handleRescheduleDateChange"
              />
            </el-config-provider>
          </label>
          <label>
            <span>{{
              locale.startsWith('ar') ? "الأوقات المتاحة" : locale.startsWith("zh") ? "新的服务时段" : "Available Time Slots"
            }}</span>
            <select
              v-model.number="rescheduleForm.timeRange"
              @mousedown="handleRescheduleTimeOpen"
            >
              <option :value="null" disabled>
                {{ rescheduleTimePlaceholder }}
              </option>
              <option
                v-for="slot in selectableRescheduleTimeOptions"
                :key="slot.timeRange"
                :value="slot.timeRange"
                :disabled="!slot.available || slot.isCurrent"
              >
                {{ slot.time }}{{ slot.isCurrent ? (locale.startsWith('ar') ? " (الموعد الحالي)" : locale.startsWith("zh") ? "（当前时段）" : " (current slot)") : "" }}
              </option>
            </select>
          </label>
        </div>

        <p v-if="packageRescheduleGuidance" class="client-order-detail__reschedule-note">
          {{ packageRescheduleGuidance }}
        </p>
        <p v-else class="client-order-detail__reschedule-note">
          {{
            locale.startsWith('ar') ? "يتم التحقق من التوفر والحد الأدنى لوقت الحجز المسبق عند الإرسال." : locale.startsWith("zh")
              ? "提交后系统会检查时段容量及服务开始前的时间限制。"
              : "Availability and the minimum advance-time rule are checked when you submit."
          }}
        </p>

        <div class="client-order-detail__reschedule-actions">
          <button
            class="client-order-detail__review-submit"
            type="button"
            :disabled="
              isRescheduleSubmitting || isRescheduleTimeLoading
            "
            @click="submitReschedule"
          >
            {{
              isRescheduleSubmitting
                ? locale.startsWith('ar') ? "جارٍ الإرسال…" : locale.startsWith("zh")
                  ? "提交中…"
                  : "Submitting…"
                : locale.startsWith('ar') ? "طلب إعادة الجدولة" : locale.startsWith("zh")
                  ? "确认改期"
                  : "Request Reschedule"
            }}
          </button>
          <button
            v-if="!isPackageOrder && !serviceHasStarted(regularService)"
            class="client-order-detail__reschedule-cancel"
            type="button"
            :disabled="isRescheduleSubmitting"
            @click="cancelFromManage"
          >
            {{ locale.startsWith('ar') ? "إلغاء الحجز" : locale.startsWith("zh") ? "取消预订" : "Cancel Booking" }}
          </button>
        </div>
      </section>
    </div>

    <div
      v-if="cancelVisitTarget"
      class="client-order-detail__review-backdrop"
      role="presentation"
      @click.self="cancelVisitTarget = null"
    >
      <section class="client-order-detail__cancel-visit" role="dialog" aria-modal="true">
        <span>!</span>
        <h2>{{ cancelVisitCopy.title }}</h2>
        <p>{{ cancelVisitCopy.only }}</p>
        <p>{{ cancelVisitCopy.remaining }}</p>
        <p>{{ cancelVisitCopy.noReschedule }}</p>
        <button type="button" :disabled="visitCancelling !== ''" @click="confirmCancelVisit">
          {{ cancelVisitCopy.yes }}
        </button>
        <button type="button" class="is-quiet" :disabled="visitCancelling !== ''" @click="cancelVisitTarget = null">
          {{ cancelVisitCopy.keep }}
        </button>
      </section>
    </div>

    <div
      v-if="cancelDialogVisible"
      class="client-order-detail__review-backdrop"
      role="presentation"
      @click.self="closeCancellation"
    >
      <CancellationModalContent
        :allow-reschedule="canRescheduleRegularOrder"
        :locale="locale"
        :reasons="cancelReasonOptions"
        :reason="cancelForm.reason"
        :other-reason="cancelForm.otherReason"
        :service-name="serviceTitle"
        :schedule="formattedServiceSchedule"
        :amount-text="cancelForm.amountText"
        :handling-fee-text="cancelForm.handlingFeeText"
        :mode="cancelForm.mode"
        :submitting="isCancelSubmitting"
        :confirmed="cancelConfirmed"
        @update:reason="cancelForm.reason = $event"
        @update:other-reason="cancelForm.otherReason = $event"
        @close="closeCancellation"
        @done="closeCancellation"
        @reschedule="rescheduleFromCancellation"
        @confirm="submitCancellation"
      />
    </div>

    <div
      v-if="bookVisitVisible"
      class="client-order-detail__review-backdrop"
      role="presentation"
      @click.self="closeBookVisit"
    >
      <section
        class="client-order-detail__review-dialog client-order-detail__reschedule-dialog client-order-detail__book-dialog"
        role="dialog"
        aria-modal="true"
        :aria-label="scheduleVisitLabel"
      >
        <button
          class="client-order-detail__review-close"
          type="button"
          :disabled="bookVisitSubmitting"
          :aria-label="locale.startsWith('ar') ? 'إغلاق' : locale.startsWith('zh') ? '关闭' : 'Close'"
          @click="closeBookVisit"
        >
          ×
        </button>
        <span class="client-order-detail__review-kicker">{{
          locale.startsWith('ar') ? "زيارة الباقة" : locale.startsWith("zh") ? "套餐履约" : "PACKAGE VISIT"
        }}</span>
        <h2>{{ scheduleVisitLabel }}</h2>
        <p>
          {{
            locale.startsWith('ar') ? "احجز زيارة واحدة لكل خدمة ما زالت لها زيارات متبقية، في الوقت نفسه. تحتفظ كل خدمة بعنوانها المثبت." : locale.startsWith("zh")
              ? "本次将为所有还有次数的服务各预约 1 次，使用同一上门时间。已有锁定地点的服务将各自沿用原地址。"
              : "Book one visit for every service with visits remaining, at the same time. Each service keeps its own locked address."
          }}
        </p>

        <ul class="client-order-detail__book-services">
          <li v-for="item in packageBookableServices" :key="item.id">
            <div class="client-order-detail__book-service-heading">
              <strong>{{ item.name }}</strong>
              <span>{{ locale.startsWith('ar') ? `زيارة واحدة · متبقٍ ${item.remaining}` : locale.startsWith("zh") ? `1 次 · 剩余 ${item.remaining} 次` : `1 visit · ${item.remaining} left` }}</span>
            </div>
            <small v-if="item.spec">{{ item.spec }}</small>
            <p v-if="item.lockedAddress" class="client-order-detail__book-lock">
              <b>{{ locale.startsWith('ar') ? "الإبقاء على العنوان المثبت" : locale.startsWith("zh") ? "沿用锁定地址" : "Keep the locked address" }}</b>
              {{ item.lockedAddress }}
            </p>
          </li>
        </ul>

        <p v-if="isPackageOrder" class="client-order-detail__reschedule-note">{{ packageChangeGuidance }}</p>
        <p v-if="bookLeadHours >= 21" class="client-order-detail__reschedule-note">{{ laterVisitLeadText }}</p>
        <div class="client-order-detail__reschedule-grid">
          <label>
            <span>{{ locale.startsWith('ar') ? "تاريخ الزيارة" : locale.startsWith("zh") ? "上门日期" : "Visit date" }}</span>
            <input
              v-if="mobile"
              v-model="bookForm.serviceDate"
              class="client-order-detail__native-date"
              type="date"
              :min="minRescheduleDate"
              :max="packageLastDate || undefined"
              :disabled="bookVisitSubmitting"
            />
            <el-config-provider v-else :locale="rescheduleDatePickerLocale">
              <el-date-picker
                v-model="bookForm.serviceDate"
                class="client-order-detail__reschedule-date"
                type="date"
                format="YYYY-MM-DD"
                value-format="YYYY-MM-DD"
                :editable="false"
                :clearable="false"
                :disabled="bookVisitSubmitting"
                :disabled-date="isRescheduleDateDisabled"
                :placeholder="locale.startsWith('ar') ? 'اختر تاريخاً' : locale.startsWith('zh') ? '请选择日期' : 'Select a date'"
              />
            </el-config-provider>
          </label>
          <label>
            <span>{{ locale.startsWith('ar') ? "الفترة الزمنية" : locale.startsWith("zh") ? "上门时段" : "Time slot" }}</span>
            <select
              v-model.number="bookForm.timeRange"
              :disabled="bookVisitSubmitting || bookTimeLoading"
              @mousedown="fetchBookAvailableTimes"
            >
              <option :value="null" disabled>{{ bookTimePlaceholder }}</option>
              <option
                v-for="slot in bookTimeOptions"
                :key="slot.timeRange"
                :value="slot.timeRange"
                :disabled="!slot.available"
              >
                {{ slot.time }}
              </option>
            </select>
          </label>
        </div>

        <p v-if="bookTimeError" class="client-order-detail__book-error" role="alert">
          {{ bookTimeError }}
          <button type="button" :disabled="bookTimeLoading" @click="fetchBookAvailableTimes">
            {{ locale.startsWith('ar') ? "إعادة المحاولة" : locale.startsWith("zh") ? "重试" : "Retry" }}
          </button>
        </p>
        <template v-if="needsBookAddress">
          <p class="client-order-detail__book-address-hint">
            {{ locale.startsWith('ar') ? "تستخدم الخدمات بلا عنوان مثبت العنوان أدناه. وتحتفظ الخدمات الأخرى بعناوينها." : locale.startsWith("zh")
              ? "尚未锁定地点的服务将使用下面填写的同一地址；已有锁定地点的服务继续使用各自原地址。"
              : "Services without a locked address will use the address below. Other services keep their own addresses." }}
          </p>
          <label v-if="savedAddresses.length" class="client-order-detail__book-field">
            <span>{{ locale.startsWith('ar') ? "عنوان محفوظ" : locale.startsWith("zh") ? "已保存地址" : "Saved address" }}</span>
            <select :disabled="bookVisitSubmitting" @change="applySavedAddress">
              <option value="">
                {{ locale.startsWith('ar') ? "إدخال يدوي" : locale.startsWith("zh") ? "手动填写" : "Enter manually" }}
              </option>
              <option v-for="item in savedAddresses" :key="item.id" :value="item.id">
                {{ item.address }}
              </option>
            </select>
          </label>
          <div class="client-order-detail__reschedule-grid">
            <label>
              <span>{{ locale.startsWith('ar') ? "الاسم الأول" : locale.startsWith("zh") ? "名" : "First name" }}</span>
              <input v-model.trim="bookForm.firstName" :disabled="bookVisitSubmitting" />
            </label>
            <label>
              <span>{{ locale.startsWith('ar') ? "اسم العائلة" : locale.startsWith("zh") ? "姓" : "Last name" }}</span>
              <input v-model.trim="bookForm.lastName" :disabled="bookVisitSubmitting" />
            </label>
          </div>
          <label class="client-order-detail__book-field">
            <span>{{ locale.startsWith('ar') ? "الهاتف" : locale.startsWith("zh") ? "手机号" : "Phone" }}</span>
            <input v-model.trim="bookForm.phone" :disabled="bookVisitSubmitting" />
          </label>
          <label class="client-order-detail__book-field">
            <span>{{ locale.startsWith('ar') ? "عنوان الخدمة" : locale.startsWith("zh") ? "服务地址" : "Service address" }}</span>
            <input v-model.trim="bookForm.serviceAddress" :disabled="bookVisitSubmitting" />
          </label>
          <div class="client-order-detail__reschedule-grid">
            <label>
              <span>{{ locale.startsWith('ar') ? "المبنى" : locale.startsWith("zh") ? "楼栋" : "Building" }}</span>
              <input v-model.trim="bookForm.building" :disabled="bookVisitSubmitting" />
            </label>
            <label>
              <span>{{ locale.startsWith('ar') ? "الغرفة" : locale.startsWith("zh") ? "房号" : "Room" }}</span>
              <input v-model.trim="bookForm.roomNo" :disabled="bookVisitSubmitting" />
            </label>
          </div>
          <label class="client-order-detail__book-field">
            <span>{{ locale.startsWith('ar') ? "المجتمع السكني" : locale.startsWith("zh") ? "社区" : "Community" }}</span>
            <input v-model.trim="bookForm.community" :disabled="bookVisitSubmitting" />
          </label>
        </template>
        <label v-if="needsBookAddress" class="client-order-detail__book-field">
          <span>{{ locale.startsWith('ar') ? "ملاحظات" : locale.startsWith("zh") ? "备注" : "Notes" }}</span>
          <input v-model.trim="bookForm.remark" :disabled="bookVisitSubmitting" />
        </label>

        <div class="client-order-detail__reschedule-actions">
          <button
            class="client-order-detail__review-submit"
            type="button"
            :disabled="bookVisitSubmitting || bookTimeLoading || !bookTimeReady"
            @click="submitBookVisit"
          >
            {{
              bookVisitSubmitting
                ? locale.startsWith('ar') ? "جارٍ الإرسال…" : locale.startsWith("zh")
                  ? "提交中…"
                  : "Submitting…"
                : locale.startsWith('ar') ? "تأكيد الزيارة" : locale.startsWith("zh")
                  ? "确认预约"
                  : "Confirm visit"
            }}
          </button>
          <button
            class="client-order-detail__reschedule-cancel"
            type="button"
            :disabled="bookVisitSubmitting"
            @click="closeBookVisit"
          >
            {{ locale.startsWith('ar') ? "إلغاء" : locale.startsWith("zh") ? "取消" : "Cancel" }}
          </button>
        </div>
      </section>
    </div>

    <aside v-if="cartCount" class="client-order-detail__cart-bar">
      <span>🛒</span>
      <div>
        <strong>{{
          locale.startsWith('ar') ? `${cartCount} ${cartCount > 1 ? "خدمات" : "خدمة"} بانتظارك في السلة` : locale.startsWith("zh")
            ? `购物车中有 ${cartCount} 项服务`
            : `${cartCount} service${cartCount > 1 ? "s" : ""} waiting in your cart`
        }}</strong
        ><small>{{
          locale.startsWith('ar') ? "أتمم الدفع معاً عندما تكون جاهزاً" : locale.startsWith("zh")
            ? "可一起结算，减少重复填写"
            : "Checkout together when you are ready"
        }}</small>
      </div>
      <button
        type="button"
        @click="router.push({ name: mobile ? 'h5-cart' : 'cart' })"
      >
        {{ locale.startsWith('ar') ? "عرض السلة" : locale.startsWith("zh") ? "查看购物车" : "View Cart" }}
      </button>
    </aside>
  </main>
</template>

<script setup lang="ts">
import { pickContentText, pickPromotionText } from "@/modules/client/locales/supported"
import { ElMessage } from "element-plus"
import elLocaleEn from "element-plus/es/locale/lang/en"
import elLocaleZhCn from "element-plus/es/locale/lang/zh-cn"
import elLocaleAr from "element-plus/es/locale/lang/ar"
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from "vue"
import { useI18n } from "vue-i18n"
import { useRoute, useRouter } from "vue-router"
import fallbackImage from "@/assets/images/client/kv.png"
import ZeroPrice from "@/modules/client/components/ZeroPrice.vue"
import { hasFreeOrderPrice } from "@/modules/client/utils/zero-price"
import CancellationModalContent from "@/modules/client/components/CancellationModalContent.vue"
import RescheduleSuccessDialog from "@/modules/client/components/RescheduleSuccessDialog.vue"
import AddExtraServiceButton from "@/modules/client/components/AddExtraServiceButton.vue"
import {
  cancelOrder,
  cancelPackageFulfillment,
  checkOrderRefund,
  fulfillPackageOrder,
  getAvailableSelectTime,
  getClientAddressList,
  getClientOrderDetail,
  previewOrderReceipt,
  refreshOrderReceipt,
  sendOrderReceipt,
  getClientProfile,
  getOrderByOrderNo,
  getOrderList,
  getOrderRefundAmount,
  getRefundReasons,
  requestOrderRefund,
  rescheduleOrder,
  reschedulePackageFulfillment,
  review,
  type ClientAddressRecord,
  type FulfillmentProgress,
  type OrderListRecord,
  type OrderRefundCheckResult,
  type RefundReasonRecord,
} from "@/modules/client/api"
import { useCart } from "@/modules/client/composables/useCart"
import H5BookingRescheduleSheet from "@/modules/h5/components/H5BookingRescheduleSheet.vue"
import { normalizeRichTextHtml } from "@/modules/client/utils/richText"
import { isHiddenTabbyMethod } from "@/modules/client/utils/tabby-checkout"
import { loadPackageBookingTimes } from "@/modules/client/utils/package-booking-times"
import { buildPackageVisitProgress } from "@/modules/client/utils/package-visit-progress"
import {
  customerOrderServiceProgress, customerPackageExpired, customerPackageQuota, customerPackageUsage,
  customerPackageVisitBlocked, customerPackageVisits, customerServiceStageLabel, packageNextVisitHint,
  packageSlotMeetsLead, packageVisitRescheduleBlock, packageVisitRescheduleCutoff,
  serviceHasStarted, serviceStage, serviceStages,
} from "@/modules/client/utils/customer-fulfillment"
import { canAddPaidOrderAddons } from "@/modules/client/utils/order-addons"
import {
  formatCreatedAt,
  formatServiceSchedule,
  confirmedRescheduleAppointment,
  rescheduledSlotText,
  type RescheduledAppointment,
} from "@/modules/client/utils/order-date-time"
import {
  customerCancellationReasonOptions,
  customerOrderStatus,
  formatContactName,
  localizeOrderText,
  readPurchasedAttachLines,
} from "@/modules/client/utils/order-localization"
import {
  packageServiceLines,
  packageTimesText,
} from "@/modules/client/utils/order-list-page"

const props = withDefaults(defineProps<{ mobile?: boolean }>(), {
  mobile: false,
})
const route = useRoute()
const router = useRouter()
const { t, locale } = useI18n({ useScope: "global" })
const { cartCount, refreshCart } = useCart()
const loading = ref(true)
const order = ref<OrderListRecord | null>(null)
const rescheduledVisits = reactive(new Set<string>())
const rescheduleNow = ref(Date.now())
const profileEmail = ref("")
const reviewDialogVisible = ref(false)
const reviewSubmitting = ref(false)
const reviewRating = ref(0)
const reviewContent = ref("")
const reviewTags = ref<string[]>([])
const reviewError = ref("")
const cancelDialogVisible = ref(false)
const isCancelSubmitting = ref(false)
const cancelConfirmed = ref(false)
let cancellationPreview = 0
const refundReasonRecords = ref<RefundReasonRecord[]>([])
const cancelForm = reactive({
  reason: "",
  otherReason: "",
  mode: "refund" as "refund" | "cancel",
  amountText: "",
  handlingFeeText: "",
})
const refundSummaryFallback = reactive({
  handlingFee: null as number | null,
  refundedAmount: null as number | null,
})

// Reschedule dialog state
const rescheduleDialogVisible = ref(false)
const manageBookingVisible = ref(false)
const latestReschedule = ref<RescheduledAppointment | null>(null)
const rescheduleConfirmationOpen = ref(false)
const displayAcknowledgedReschedule = ref(false)
const highlightedVisit = ref<string | null>(null)
let rescheduleSubmission = 0
const isRescheduleSubmitting = ref(false)
const isRescheduleTimeLoading = ref(false)
const rescheduleTimeFailed = ref(false)
let rescheduleTimeRequest = 0
const lastLoadedRescheduleKey = ref("")
const rescheduleAvailableTimeRecords = ref<any[]>([])
const rescheduleForm = reactive({
  fulfillmentNo: "",
  spuId: "",
  visitLabel: "",
  summaryText: "",
  currentServiceDate: "",
  currentTimeText: "",
  serviceTime: "",
  timeRange: null as number | null,
  sequence: 1,
})
const visitCancelling = ref("")
const normalizeTimeSlot = (value: string) =>
  String(value || "").replace(/\s/g, "").replace(/[–—]/g, "-")

type AvailableTimeRecord = {
  time?: string
  avaiable?: boolean
  available?: boolean
  timeRange?: number | string
}

const i18nText = (map?: Record<string, string>, fallback = ""): string =>
  pickContentText(map, locale.value, fallback)
const cancelReasonOptions = computed(() =>
  customerCancellationReasonOptions(refundReasonRecords.value, locale.value),
)
const selectedCancelReason = computed(() =>
  cancelReasonOptions.value.find((item) => item.value === cancelForm.reason),
)
const isPackageOrder = computed(() => {
  const current = order.value
  if (!current) return false
  return (
    current.packageOrder === true ||
    Number(current.orderType) === 2 ||
    current.packageView?.packageOrder === true ||
    Number(current.packageView?.orderType) === 2 ||
    current.packageView?.packageId != null ||
    current.packageId != null
  )
})
const orderImage = computed(
  () =>
    (order.value?.imageUrls || []).find((url) => String(url || "").trim()) ||
    order.value?.spuImage ||
    "",
)
const serviceTitle = computed(() =>
  i18nText(
    isPackageOrder.value
      ? order.value?.packageNameI18n || order.value?.nameI18n
      : order.value?.spuNameI18n,
    isPackageOrder.value
      ? locale.value.startsWith('ar') ? "باقة" : locale.value.startsWith("zh")
        ? "套餐"
        : "Package"
      : order.value?.spuName ||
        (locale.value.startsWith('ar') ? "خدمة منزلية" : locale.value.startsWith("zh") ? "家居服务" : "Home service"),
  ),
)
const serviceDescriptionHtml = computed(() =>
  normalizeRichTextHtml(
    i18nText(
      isPackageOrder.value
        ? order.value?.packageDescI18n || order.value?.descI18n
        : order.value?.descI18n,
    ),
  ),
)
const sharedVisitQuota = computed(() => customerPackageQuota(order.value))
const packageUsage = computed(() => customerPackageUsage(order.value, sharedVisitQuota.value))
const packageItemViews = computed(() =>
  (order.value?.packageItems || []).map((item, index) => ({
    id: String(item.skuId ?? item.spuId ?? index),
    name: i18nText(
      item.spuNameI18n,
      locale.value.startsWith('ar') ? "الخدمة" : locale.value.startsWith("zh") ? "服务" : "Service",
    ),
    times: t("client.home.packages.itemTimes", sharedVisitQuota.value?.visitNumber ?? (Number(item.redeemTimes) || 0)),
    spec: (item.specI18n || [])
      .map((spec) => i18nText(spec.specValueNameI18n))
      .filter(Boolean)
      .join(", "),
  })),
)
const singlePackageService = computed(() => {
  const items = packageItemViews.value
  return items.length === 1 && items[0].name === serviceTitle.value ? items[0] : null
})
const packageVisits = computed(() => customerPackageVisits(order.value))
// Refresh at the next deadline even if the customer leaves the detail open.
const visitDeadlines = computed(() => packageVisits.value
  .filter((item) => Number(item.scheduleStatus) === 1)
  .map(packageVisitRescheduleCutoff)
  .filter((time): time is number => time !== null))
watch(visitDeadlines, (deadlines, _, onCleanup) => {
  if (typeof window === "undefined" || !isPackageOrder.value) return
  let timer: number | undefined
  const schedule = () => {
    rescheduleNow.value = Date.now()
    const next = Math.min(...deadlines.filter((time) => time >= rescheduleNow.value))
    if (Number.isFinite(next)) {
      timer = window.setTimeout(schedule, Math.min(next - rescheduleNow.value + 1, 2_147_483_647))
    }
  }
  schedule()
  onCleanup(() => window.clearTimeout(timer))
})
const recordedTime = (value: unknown) => {
  if (typeof value !== "string") return null
  const text = value.trim()
  if (!/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?$/i.test(text)) return null
  const iso = text.replace(" ", "T")
  const timestamp = Date.parse(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(iso) ? iso : `${iso}+04:00`)
  return Number.isFinite(timestamp) ? { text, timestamp } : null
}
const serviceCompletionTime = (progress: FulfillmentProgress, legacyProgress: FulfillmentProgress[] = []) => {
  let time = recordedTime(progress.completeTime)
  if (!time && serviceStage(progress.serviceStatus) === 2) {
    // Legacy responses omit the visit completion time. Use the last
    // assignment completion only when every assignment has a completion time.
    for (const item of legacyProgress) {
      if (!item || typeof item !== "object" || Array.isArray(item)) return ""
      const memberStage = serviceStage(item.serviceStatus)
      const memberTime = recordedTime(item.completeTime)
      if (!memberTime || (memberStage !== undefined && memberStage !== 2)) return ""
      if (!time || memberTime.timestamp > time.timestamp) time = memberTime
    }
  }
  return time ? formatCreatedAt(time.text, locale.value, "") : ""
}
const packageServicesOnVisit = (visit: number) => {
  const items = order.value?.packageItems ?? []
  return items.flatMap((item) => {
    const times = sharedVisitQuota.value?.visitNumber ?? Number(item.totalTimes ?? item.redeemTimes)
    if (!Number.isFinite(times) || times < visit) return []
    const name = i18nText(item.spuNameI18n, "")
    return name ? [name] : []
  })
}
const packageFulfillmentViews = computed(() =>
  packageVisits.value.map((item, index) => {
    const fulfillmentNo = String(item.fulfillmentNo || "").trim()
    const referenceSequence = /-(?:SPU|SKU)\d+-N(\d+)$/i.exec(fulfillmentNo)?.[1]
    const sequence = Math.max(1, Number(item.seqNo) || Number(referenceSequence) || index + 1)
    const scheduleStatus = Number(item.scheduleStatus)
    const serviceStatus = serviceStage(item.serviceStatus)
    const acknowledgedSchedule = displayAcknowledgedReschedule.value && scheduleStatus === 1 && serviceStatus !== 2
      && latestReschedule.value?.fulfillmentNo === fulfillmentNo ? latestReschedule.value : null
    const rawSchedule =
      (acknowledgedSchedule ? rescheduledSlotText(acknowledgedSchedule) : "") ||
      String(item.serviceDateTime || "").trim() ||
      String(item.serviceTimeDisplay || "").trim() ||
      String(item.serviceDate || "").trim()
    const scheduleSource = acknowledgedSchedule ? rawSchedule : `${item.serviceDateTime || ""} ${item.serviceTimeDisplay || ""}`
    const serviceDate = acknowledgedSchedule?.date || String(item.serviceDate || "").trim().slice(0, 10)
      || (/\d{4}-\d{2}-\d{2}/.exec(scheduleSource)?.[0] || "")
    const timeMatch = /\d{1,2}:\d{2}(?:\s*[-–]\s*\d{1,2}:\d{2})?/.exec(scheduleSource)
    const addressText = [
      item.serviceAddress,
      item.building,
      item.roomNo,
      item.community,
    ]
      .map((value) => String(value || "").trim())
      .filter(Boolean)
      .join(", ")
    const cancelled = scheduleStatus === 2
    const completed = !cancelled && serviceStatus === 2
    const inProgress = !cancelled && (serviceStatus === 1 || serviceStatus === 3 || serviceStatus === 4)
    const scheduled = !cancelled && scheduleStatus === 1
    const contactName = [item.firstName, item.lastName]
      .map((value) => String(value || "").trim())
      .filter(Boolean)
      .join(" ")
    const contactText = [contactName, item.phone, item.email]
      .map((value) => String(value || "").trim())
      .filter(Boolean)
      .join(" · ")
    const legacyProgress = Array.isArray(item.suppliers) ? item.suppliers : []
    const cancelTime = cancelled ? recordedTime(item.cancelTime) : null

    const visitNumber = packageVisitPlan.value.numberByFulfillment.get(index)
    const canChange = Boolean(fulfillmentNo) && scheduled && !completed && rawStatus.value === 1
    const block = canChange ? packageVisitRescheduleBlock(
      rescheduledVisits.has(fulfillmentNo) ? { ...item, rescheduleUsed: true } : item,
      rescheduleNow.value,
    ) : "inactive"
    let rescheduleNotice = ""
    if (block === "used") {
      rescheduleNotice = orderCopy(
        "You’ve already used the free reschedule for this visit.",
        "本次免费改期机会已使用。",
        "لقد استخدمت فرصة تغيير موعد هذه الزيارة مجانًا.",
      )
    } else if (block === "tooLate") {
      rescheduleNotice = orderCopy(
        "It’s too late to reschedule. At least 2 hours’ notice is required.",
        "距原预约开始不足 2 小时，无法改期。",
        "لا يمكن تغيير الموعد قبل أقل من ساعتين من بدء الزيارة.",
      )
    } else if (block === "unavailable") {
      rescheduleNotice = i18nText(item.cannotRescheduleReason, orderCopy(
        "This visit cannot be rescheduled.", "本次上门无法改期。", "لا يمكن تغيير موعد هذه الزيارة.",
      ))
    }
    return {
      id: String(item.fulfillmentNo || `${item.skuId || "visit"}-${sequence}-${index}`),
      fulfillmentNo,
      sequence,
      spuId: String(item.spuId || "").trim(),
      serviceDate,
      timeRange: Number(item.timeRange),
      currentTimeText: timeMatch?.[0] || "",
      canCancel: canChange,
      canReschedule: block === null,
      rescheduleNotice,
      visitLabel: cancelled && sequence > 0 && !sharedVisitQuota.value
        ? packageVisitLabel(sequence)
        : visitNumber != null
        ? packageVisitLabel(visitNumber)
        : locale.value.startsWith('ar') ? "زيارة باقة" : locale.value.startsWith("zh") ? "套餐上门" : "Package visit",
      includedServices: packageServicesOnVisit(visitNumber ?? sequence),
      serviceName: i18nText(
        item.spuNameI18n,
        locale.value.startsWith('ar') ? "خدمة الباقة" : locale.value.startsWith("zh") ? "套餐服务" : "Package service",
      ),
      statusText: cancelled
        ? orderCopy("Cancelled", "已取消", "ملغى")
        : serviceStatus !== undefined && (completed || inProgress || (scheduled && serviceStatus === 0))
          ? customerServiceStageLabel(serviceStatus, locale.value)
          : scheduled
            ? orderCopy("Scheduled", "已预约", "مجدول")
            : orderCopy("Not scheduled", "待预约", "غير مجدول"),
      statusTone: cancelled
        ? "cancelled"
        : completed
          ? "completed"
          : inProgress
            ? "progress"
            : scheduled
              ? "scheduled"
              : "pending",
      scheduleText: rawSchedule
        ? formatServiceSchedule(
            rawSchedule,
            locale.value,
            locale.value.startsWith('ar') ? "لم يُجدول بعد" : locale.value.startsWith("zh") ? "暂未预约时间" : "Not scheduled yet",
          )
        : locale.value.startsWith('ar') ? "لم يُجدول بعد" : locale.value.startsWith("zh")
          ? "暂未预约时间"
          : "Not scheduled yet",
      addressText:
        addressText ||
        (locale.value.startsWith('ar') ? "لم يُدخل عنوان الخدمة" : locale.value.startsWith("zh") ? "暂未填写服务地址" : "Service address not provided"),
      contactText,
      completedAtText: serviceCompletionTime(item, legacyProgress),
      remark: String(item.remark || "").trim(),
      cancelTimeText: cancelTime ? formatCreatedAt(cancelTime.text, locale.value, "") : "",
    }
  }),
)
const packageVisitRemaining = (item: NonNullable<OrderListRecord["packageItems"]>[number]) => {
  const shared = sharedVisitQuota.value
  if (shared?.remainingTimes != null) return shared.remainingTimes
  const remaining = item.remainingTimes == null ? NaN : Number(item.remainingTimes)
  if (Number.isFinite(remaining)) return remaining
  const redeem = shared?.visitNumber ?? Number(item.redeemTimes)
  const occupied = Number(item.occupiedTimes)
  if (Number.isFinite(redeem) && Number.isFinite(occupied)) return Math.max(0, redeem - occupied)
  return Number.isFinite(redeem) ? redeem : 0
}
const packageExpired = computed(() => customerPackageExpired(order.value?.validUntil))
const packageBookableServices = computed(() =>
  packageUsage.value.services
    .map((item, index) => {
      const spuId = String(item.spuId ?? "").trim()
      const spuBound = Number(item.bindType) === 1 || item.skuId == null
      const snapshot = order.value?.packageSnapshot?.items?.find((row) =>
        spuBound
          ? String(row.spuId ?? "") === spuId && (Number(row.bindType) === 1 || row.skuId == null)
          : String(row.skuId ?? "") === String(item.skuId),
      )
      const skuId = String(spuBound ? snapshot?.chosenSkuId ?? "" : item.skuId ?? "")
      const specs = item.specI18n?.length ? item.specI18n : snapshot?.specs || snapshot?.specI18n || []
      const spec = specs
        .map((row) => {
          const typeName = localizeOrderText(row.specTypeNameI18n, "", locale.value, "type")
          const valueName = localizeOrderText(row.specValueNameI18n, "", locale.value)
          if (!valueName) return typeName
          if (locale.value.startsWith("zh")) return [typeName, valueName].filter(Boolean).join(": ")
          if (!typeName || typeName.toLowerCase() === valueName.toLowerCase() || valueName.toLowerCase().startsWith(`${typeName.toLowerCase()}:`)) return valueName
          if (/[\u4e00-\u9fff]/.test(typeName) && !/[\u4e00-\u9fff]/.test(valueName)) return valueName
          return [typeName, valueName].filter(Boolean).join(": ")
        })
        .filter(Boolean)
        .join(" / ")
      const name = i18nText(
        item.spuNameI18n,
        locale.value.startsWith('ar') ? "خدمة الباقة" : locale.value.startsWith("zh") ? "套餐服务" : "Package service",
      )
      const previousVisit = packageVisits.value.find((row) =>
        Number(row.scheduleStatus) !== 2 && String(row.serviceAddress || "").trim()
        && (skuId ? String(row.skuId ?? "") === skuId : String(row.spuId ?? "") === spuId),
      )
      const locked = String(item.serviceAddress || "").trim() ? item : previousVisit
      return {
        id: `${spuBound ? "spu" : "sku"}:${spuId}:${skuId}:${index}`,
        spuId,
        name,
        spec,
        lockedAddress: locked ? [locked.serviceAddress, locked.building, locked.roomNo, locked.community]
          .map((part) => String(part || "").trim()).filter(Boolean).join(" · ") : "",
        remaining: packageVisitRemaining(item),
      }
    })
    .filter((item) => item.remaining > 0),
)
const packagePreviousVisitOpen = computed(() =>
  rawStatus.value === 1 && !packageExpired.value && customerPackageVisitBlocked(order.value),
)
const packageCanSchedule = computed(
  () =>
    isPackageOrder.value &&
    rawStatus.value === 1 &&
    order.value?.canFulfill !== false &&
    !packagePreviousVisitOpen.value &&
    !packageExpired.value &&
    packageBookableServices.value.length > 0,
)
const packageVisitPlan = computed(() => buildPackageVisitProgress(
  packageUsage.value.services,
  packageVisits.value,
  packageCanSchedule.value,
  sharedVisitQuota.value,
))
const canBookPackageVisit = computed(
  () => packageCanSchedule.value && !packageVisitRefreshNeeded.value,
)
const showNextVisitInActions = computed(
  () => props.mobile && canBookPackageVisit.value && packageVisitPlan.value.completed > 0,
)
const packageVisitLabel = (number: number) =>
  locale.value.startsWith('ar') ? `الزيارة ${number}` : locale.value.startsWith("zh") ? `第 ${number} 次` : `Visit ${number}`
const orderCopy = (en: string, zh: string, ar: string) =>
  locale.value.startsWith("ar") ? ar : locale.value.startsWith("zh") ? zh : en
const scheduleVisitLabel = computed(() => {
  const next = packageVisitPlan.value.next
  if (next === null) return orderCopy("Schedule a visit", "预约上门", "جدولة زيارة")
  return orderCopy(`Schedule Visit ${next}`, `预约第 ${next} 次`, `جدولة الزيارة ${next}`)
})
const packageVisitsHeading = computed(() => {
  const historyOnly = props.mobile && packageVisitPlan.value.total === 0
  if (historyOnly) return orderCopy("Visits & fulfilment", "预约与履约记录", "سجل الزيارات")
  return orderCopy("Package Visits", "套餐预约", "زيارات الباقة")
})
const showPackageVisitTrack = computed(() => {
  const { total, completed, rounds } = packageVisitPlan.value
  if (!total) return false
  const { completedTimes, cancelledTimes } = packageUsage.value
  // A list fallback can include the counts without the corresponding visit numbers.
  if ((completedTimes ?? 0) > completed || cancelledTimes > packageVisits.value.filter((visit) => Number(visit.scheduleStatus) === 2).length) return false
  return rawStatus.value !== 2 || rounds.every(({ state }) => state === "completed" || state === "cancelled")
})
const packageVisitTotalText = computed(() => {
  const { total } = packageVisitPlan.value
  const { completedTimes, cancelledTimes } = packageUsage.value
  const completed = completedTimes ?? packageVisitPlan.value.completed
  if (cancelledTimes > 0) {
    if (!total) return t("client.orderList.cancelledVisits", cancelledTimes)
    if (!sharedVisitQuota.value && packageUsage.value.services.length > 1) {
      return orderCopy(
        `${total} ${total === 1 ? "visit" : "visits"} · ${cancelledTimes} service ${cancelledTimes === 1 ? "cancellation" : "cancellations"}`,
        `共 ${total} 次上门，子服务累计取消 ${cancelledTimes} 次。`,
        `إجمالي الزيارات ${total} · إلغاءات الخدمات الفردية ${cancelledTimes}`,
      )
    }
    if (completedTimes == null && packageVisits.value.length === 0 && cancelledTimes < total) {
      return orderCopy(
        `${total} total · ${cancelledTimes} cancelled`,
        `共 ${total} 次 · 已取消 ${cancelledTimes} 次`,
        `الإجمالي ${total} · الملغاة ${cancelledTimes}`,
      )
    }
    return orderCopy(
      `${total} total · ${completed} completed · ${cancelledTimes} cancelled`,
      `共 ${total} 次 · 已完成 ${completed} 次 · 已取消 ${cancelledTimes} 次`,
      `الإجمالي ${total} · المكتملة ${completed} · الملغاة ${cancelledTimes}`,
    )
  }
  if (completed > 0) {
    return orderCopy(
      `${completed} of ${total} ${total === 1 ? "visit" : "visits"} completed.`,
      `已完成 ${completed} / ${total} 次上门。`,
      `اكتمل ${completed} من أصل ${total} من زيارات الباقة.`,
    )
  }
  return orderCopy(
    `Your package includes ${total} ${total === 1 ? "visit" : "visits"}.`,
    `您的套餐包含 ${total} 次上门。`,
    total === 1 ? "تشمل باقتك زيارة واحدة." : `تشمل باقتك ${total} زيارات.`,
  )
})
const visitStepLabel = (visit: ReturnType<typeof buildPackageVisitProgress>["rounds"][number]) => {
  switch (visit.state) {
    case "completed": return orderCopy("Completed", "已完成", "مكتمل")
    case "scheduled": return orderCopy("Scheduled", "已预约", "مجدول")
    case "cancelled": return orderCopy("Cancelled", "已取消", "ملغى")
    case "partial": return orderCopy("Partly scheduled", "部分已预约", "مجدول جزئياً")
    case "pending": return orderCopy("Pending", "待确认", "بانتظار التأكيد")
    case "unavailable": return orderCopy("Unavailable", "不可预约", "غير متاح")
    case "available":
      return visit.number === packageVisitPlan.value.next
        ? orderCopy("To be scheduled", "待预约", "بانتظار الجدولة")
        : orderCopy("Available", "可预约", "متاح")
  }
}
const packageVisitTrack = ref<HTMLOListElement | null>(null)
const packageVisitLabels = {
  total: "client.orderList.visitTotal",
  completed: "client.orderList.visitCompleted",
  cancelled: "client.orderList.visitCancelled",
  inProgress: "client.orderList.visitInProgress",
  remaining: "client.orderList.visitRemaining",
} as const
const packageServiceSummaries = computed(() =>
  packageServiceLines(
    packageUsage.value.services,
    (map) => i18nText(map || undefined, ""),
    sharedVisitQuota.value?.visitNumber,
  ).map((line) => ({
    ...line,
    name:
      line.name ||
      (locale.value.startsWith('ar') ? "خدمة الباقة" : locale.value.startsWith("zh") ? "套餐服务" : "Package service"),
    timesText: packageTimesText(line, (key, count) =>
      t(packageVisitLabels[key], { count }),
    ),
  })),
)
const packageRemainingText = computed(() => {
  const remaining = Number(sharedVisitQuota.value?.remainingTimes ?? order.value?.remainingTimes)
  const total = Number(sharedVisitQuota.value?.visitNumber ?? order.value?.redeemTimes)
  if (Number.isFinite(remaining) && Number.isFinite(total)) {
    return t("client.home.packages.remaining", { remaining, total })
  }
  return t("client.home.packages.visitLater")
})
const packageValidText = computed(() => {
  const value = String(order.value?.validUntil || "").trim()
  return value
    ? t("client.home.packages.validUntil", { date: value.slice(0, 10) })
    : ""
})
const naturalSpecText = computed(() =>
  (Array.isArray(order.value?.specSelections) ? order.value.specSelections : [])
    .map((selection) => {
      const typeName = localizeOrderText(
        selection.specTypeNameI18n,
        selection.specTypeName,
        locale.value,
        "type",
      )
      const valueName = localizeOrderText(
        selection.specValueNameI18n,
        selection.specValueName,
        locale.value,
      )
      if (!valueName) return ""
      if (
        !locale.value.startsWith("zh") &&
        /unit types?/i.test(typeName || "") &&
        /^\d+\s+bedrooms?$/i.test(valueName)
      ) {
        return `${valueName} Apartment`
      }
      if (locale.value.startsWith("zh")) {
        return valueName.replace(/(\d+)\s*(?:人|位|名技师)/g, "$1 人")
      }
      return valueName
        .replace(/^(\d+)\s+hours?$/i, (_, count) => `${count} hour${Number(count) === 1 ? "" : "s"}`)
        .replace(/^(\d+)\s+(?:technicians?|people|persons?)$/i, (_, count) => `${count} person${Number(count) === 1 ? "" : "s"}`)
    })
    .filter(Boolean)
    .join(locale.value.startsWith('ar') ? "، " : locale.value.startsWith("zh") ? "，" : ", "),
)
const purchasedAttaches = computed(() =>
  readPurchasedAttachLines(order.value?.attachSelections, locale.value),
)
const addonChargeLines = computed(() =>
  (order.value?.attachSelections || []).flatMap((item, index) => {
    const addon = item.source === "ADDON" || item.addedAfterPay === true
    if (!addon) return []
    const withTax = Number(item.amountWithTax)
    const withoutTax = Number(item.amountWithoutTax)
    const amount = Number.isFinite(withTax) ? withTax : withoutTax
    if (!Number.isFinite(amount)) return []
    const name = i18nText(
      item.attachValueNameI18n,
      item.attachValueName || (locale.value.startsWith('ar') ? "خدمة إضافية" : locale.value.startsWith("zh") ? "附加服务" : "Extra service"),
    )
    const quantity = Number(item.quantity)
    const titled = Number.isFinite(quantity) && quantity > 1 ? `${name} × ${quantity}` : name
    return [{
      key: `${item.addonPaymentId || item.attachValueId || "addon"}-${index}`,
      label: locale.value.startsWith('ar') ? `إضافة ${titled}` : locale.value.startsWith("zh") ? `加购 ${titled}` : `Extra ${titled}`,
      amountText: formatAed(amount),
    }]
  }),
)
const attachQuantityText = (item: { quantity: number; unit: string }) => {
  if (item.quantity > 0 && item.unit) return `× ${item.quantity} ${item.unit}`
  if (item.quantity > 0) return `× ${item.quantity}`
  return ""
}
const orderTotal = computed(() => Math.max(0, Number(order.value?.orderAmount) || 0))
const orderCoupon = computed(() => order.value?.coupon || null)
const orderCampaign = computed(() => order.value?.campaign || null)
const couponAmount = (value: unknown) => {
  const amount = Number(value)
  return Number.isFinite(amount) ? amount : null
}
const campaignCatalog = computed(() => couponAmount(orderCampaign.value?.catalogAmountWithoutTax))
const campaignDiscount = computed(() => Math.max(0, couponAmount(orderCampaign.value?.discountAmountWithoutTax) || 0))
const campaignLabel = computed(() => {
  const campaign = orderCampaign.value
  const name = pickPromotionText(campaign?.nameI18n, locale.value, campaign?.name)
  const offer = pickPromotionText(campaign?.offerI18n, locale.value, campaign?.offerText)
  const prefix = orderCopy("Limited-time deal excl. VAT", "限时活动（不含税）", "عرض لفترة محدودة غير شامل الضريبة")
  return [prefix, name, offer].filter(Boolean).join(" · ")
})
const couponOriginal = computed(() => couponAmount(orderCoupon.value?.productOriginalAmount))
const couponBefore = computed(() => couponAmount(orderCoupon.value?.amountBeforeDiscount))
const couponDiscount = computed(() => Math.max(0, couponAmount(orderCoupon.value?.discountAmount) || 0))
const couponPriceLines = computed(() => {
  const rows = Array.isArray(orderCoupon.value?.lines) ? orderCoupon.value.lines : []
  return rows.map((line, index) => ({
    key: `${line.lineType || "line"}-${index}`,
    name: pickPromotionText({ en: line.nameEn }, locale.value, line.name) || orderCopy("Item", "项目", "البند"),
    original: couponAmount(line.originalWithTax),
    discounted: couponAmount(line.discountedWithTax),
    discount: couponAmount(line.discountAmount) || 0,
  })).filter((line) => line.original != null || line.discounted != null)
})
const voucherLabel = (summary?: { voucherCode: string; voucherOffer: string } | null) => {
  const coupon = orderCoupon.value
  const couponCode = String(coupon?.couponCode || "").trim()
  const code = summary?.voucherCode ?? couponCode
  const matching = !summary || (code && code === couponCode) ? coupon : null
  const offer = pickPromotionText(
    matching?.offerI18n, locale.value, summary?.voucherOffer, matching?.offerText,
  )
  return [orderCopy("Voucher", "优惠券", "قسيمة"), code, offer].filter(Boolean).join(" · ")
}
const couponLabel = computed(() => voucherLabel())
const serverPaymentSummary = computed(() => {
  const raw = order.value?.paymentSummary
  if (!raw || typeof raw !== "object") return null
  const rows = (Array.isArray(raw.rows) ? raw.rows : []).flatMap((row, index) => {
    if (!row || typeof row !== "object") return []
    const amount = couponAmount(row.amount)
    if (amount == null || amount < 0) return []
    const name = String(row.name || "").trim()
    const detail = String(row.detail || "").trim()
    const label = [name, detail].filter(Boolean).join(" · ")
    if (!label) return []
    return [{ key: `pay-${index}`, label, amount }]
  })
  if (!rows.length) return null
  return {
    rows,
    vat: couponAmount(raw.vat),
    total: couponAmount(raw.total),
    savedAmount: Math.max(0, couponAmount(raw.savedAmount) || 0),
    voucherCode: String(raw.voucherCode || "").trim(),
    voucherOffer: String(raw.voucherOffer || "").trim(),
  }
})
const paymentVoucherLabel = computed(() => voucherLabel(serverPaymentSummary.value))
const displayedVat = computed(() => serverPaymentSummary.value?.vat ?? orderTax.value)
const displayedOrderTotal = computed(() => serverPaymentSummary.value?.total ?? orderTotal.value)
const couponMatchesTotal = computed(() => {
  const payable = couponAmount(orderCoupon.value?.payableWithTax)
  return payable != null && Math.abs(orderTotal.value - payable) < 0.05
})
const orderSubtotal = computed(() => {
  if (couponMatchesTotal.value) {
    const payable = couponAmount(orderCoupon.value?.payableWithoutTax)
    if (payable != null) return payable
  }
  return orderTotal.value / 1.05
})
const orderTax = computed(() => {
  if (couponMatchesTotal.value) {
    const tax = couponAmount(orderCoupon.value?.payableTax)
    if (tax != null) return tax
  }
  return orderTotal.value - orderSubtotal.value
})
const nullableAmount = (value: unknown) => {
  if (value === null || value === undefined || String(value).trim() === "") return null
  const amount = Number(value)
  return Number.isFinite(amount) ? Math.max(0, amount) : null
}
const showRefundBreakdown = computed(() => rawStatus.value === 5)
const refundHandlingFeeAmount = computed(() =>
  nullableAmount(order.value?.refundHandlingFee)
    ?? refundSummaryFallback.handlingFee
    ?? 0,
)
const refundedAmount = computed(() =>
  nullableAmount(order.value?.refundedAmount)
    ?? refundSummaryFallback.refundedAmount
    ?? Math.max(0, orderTotal.value - refundHandlingFeeAmount.value),
)
const serviceAddressText = computed(() =>
  [
    order.value?.serviceAddress,
    order.value?.building,
    order.value?.roomNo,
    order.value?.community,
  ]
    .map((value) => String(value || "").trim())
    .filter(Boolean)
    .join(", "),
)

// 状态分类固定以英文文案/后端原始枚举为准，不跟随界面语言，
// 保证与订单列表页的判定结果一致。
const normalizedStatus = computed(() => {
  const map = order.value?.statusNameI18n || {}
  const canonical =
    map["en"] ||
    map["en-US"] ||
    map["en_US"] ||
    order.value?.statusName ||
    Object.values(map).find(Boolean) ||
    ""
  return `${order.value?.statusName || ""} ${canonical}`.toLowerCase()
})
const canonicalOrderStatus = computed(() => {
  const explicit = order.value?.orderStatus ?? order.value?.status
  const value = explicit == null || String(explicit).trim() === "" ? NaN : Number(explicit)
  if (Number.isFinite(value)) return value
  const text = normalizedStatus.value
  if (
    text.includes("refundrefuse") ||
    text.includes("refund failed") ||
    text.includes("退款失败")
  )
    return 6
  if (text.includes("refunded") || text.includes("已退款")) return 5
  if (text.includes("refunding") || text.includes("退款中")) return 4
  if (text.includes("complete") || text.includes("完成")) return 2
  if (text.includes("cancel") || text.includes("取消")) return 3
  if (
    text.includes("unpaid") ||
    text.includes("待支付") ||
    text.includes("未支付") ||
    text.includes("pending payment") ||
    text.includes("draft")
  )
    return 0
  if (
    text.includes("confirmed") ||
    text.includes("已确认") ||
    text.includes("paid") ||
    text.includes("已支付") ||
    text.includes("in progress") ||
    text.includes("进行中") ||
    text.includes("action needed") ||
    text.includes("待服务")
  ) return 1
  return null
})
const rawStatus = computed(() => canonicalOrderStatus.value ?? 1)
const progressStatus = computed(() => order.value
  ? customerOrderStatus(
      isPackageOrder.value ? { ...order.value, packageOrder: true } : order.value,
      canonicalOrderStatus.value,
      locale.value,
    )
  : null,
)
const regularService = computed(() => customerOrderServiceProgress(order.value))
const serviceProgressStage = computed(() => progressStatus.value?.stage)
const statusText = computed(() => progressStatus.value?.label ?? orderCopy("Unknown", "未知状态", "حالة غير معروفة"))
const statusTone = computed(() => {
  switch (progressStatus.value?.state) {
    case "completed":
    case "package_completed":
    case "refunded": return "success"
    case "refund_failed": return "danger"
    case "cancelled":
    case "package_expired":
    case "refund_not_issued": return "muted"
    case "unpaid":
    case "refunding":
    case "unable_to_fulfil": return "warning"
    default: return "primary"
  }
})
const progressIndex = computed(() => {
  switch (progressStatus.value?.state) {
    case "completed":
    case "package_completed":
    case "package_expired":
    case "cancelled":
    case "refund_not_issued":
    case "refunded": return 2
    case "confirmed":
    case "package_active":
    case "refunding":
    case "refund_failed":
    case "refund_unknown":
    case "unable_to_fulfil": return 1
    default: return 0
  }
})
const progressSteps = computed(() => {
  const state = progressStatus.value?.state
  const firstStep =
    state === "unpaid" || state == null
      ? orderCopy("Unpaid", "未支付", "غير مدفوع")
      : orderCopy("Payment received", "已收到付款", "تم استلام الدفعة")
  if (state === "refunding" || state === "refunded" || state === "refund_unknown" || state === "refund_failed") {
    const middle = state === "refund_failed"
      ? statusText.value
      : orderCopy("Refunding", "退款中", "جارٍ الاسترداد")
    return [firstStep, middle, orderCopy("Refunded", "已退款", "تم الاسترداد")]
  }
  if (state === "cancelled" || state === "refund_not_issued") {
    return [
      firstStep,
      orderCopy("Cancelled", "已取消", "ملغى"),
      orderCopy("Closed", "流程结束", "أُغلق"),
    ]
  }
  if (isPackageOrder.value) {
    return [
      firstStep,
      orderCopy("Package in progress", "套餐进行中", "الباقة قيد التنفيذ"),
      state === "package_expired" || state === "package_completed"
        ? statusText.value
        : orderCopy("Package complete", "套餐完成", "اكتمال الباقة"),
    ]
  }
  return [
    firstStep,
    state === "unable_to_fulfil"
      ? statusText.value
      : orderCopy("Booking confirmed", "预订已确认", "تم تأكيد الحجز"),
    orderCopy("Service completed", "服务已完成", "اكتملت الخدمة"),
  ]
})
const serviceProgressSteps = computed(() => {
  if (serviceProgressStage.value === undefined) return []
  const completedAtText = serviceCompletionTime(regularService.value)
  return serviceStages.map((stage) => ({
    label: customerServiceStageLabel(stage, locale.value),
    time: stage === 2 ? completedAtText : "",
  }))
})
const displayedProgressSteps = computed(() => serviceProgressSteps.value.length
  ? serviceProgressSteps.value
  : progressSteps.value.map((label) => ({ label, time: "" })),
)
const displayedProgressIndex = computed(() => serviceProgressStage.value === undefined
  ? progressIndex.value
  : serviceStages.indexOf(serviceProgressStage.value),
)
const statusBoxTitle = computed(
  () => `${orderCopy("Status", "状态", "الحالة")}: ${statusText.value}`,
)
const statusBoxMessage = computed(() => progressStatus.value?.state !== "completed"
  && [1, 2, 3].includes(serviceProgressStage.value ?? 0)
    ? ""
    : progressStatus.value?.message,
)
const canRescheduleRegularOrder = computed(() => Boolean(order.value) && !isPackageOrder.value
  && rawStatus.value === 1 && !serviceHasStarted(regularService.value),
)
const addonAction = () =>
  canAddPaidOrderAddons(order.value, rawStatus.value, order.value?.serviceDateTime)
    ? [
        {
          key: "add-addons",
          label: t("client.orderList.addExtra"),
          tone: "secondary",
        },
      ]
    : []
const actions = computed(() => {
  if (rawStatus.value === 0) return []
  if (rawStatus.value === 1) {
    if (isPackageOrder.value) return []
    return [
      ...addonAction(),
      {
        key: "manage-booking",
        label: locale.value.startsWith('ar') ? "إدارة الحجز" : locale.value.startsWith("zh") ? "管理预订" : "Manage Booking",
        tone: "primary",
      },
    ]
  }
  if (rawStatus.value === 2)
    return [
      ...addonAction(),
      ...(!order.value?.reviewed
        ? [
            {
              key: "review",
              label: locale.value.startsWith('ar') ? "تقييم العميل" : locale.value.startsWith("zh")
                ? "客户评价"
                : "Customer Review",
              tone: "secondary",
            },
          ]
        : []),
      {
        key: "rebook",
        label: locale.value.startsWith('ar') ? "احجز مرة أخرى" : locale.value.startsWith("zh") ? "再次预订" : "Book Again",
        tone: "primary",
      },
    ]
  if (rawStatus.value === 3)
    return [
      ...(!order.value?.reviewed
        ? [
            {
              key: "review",
              label: locale.value.startsWith('ar') ? "تقييم العميل" : locale.value.startsWith("zh")
                ? "客户评价"
                : "Customer Review",
              tone: "secondary",
            },
          ]
        : []),
      {
        key: "rebook",
        label: locale.value.startsWith('ar') ? "احجز مرة أخرى" : locale.value.startsWith("zh") ? "再次预订" : "Book Again",
        tone: "primary",
      },
    ]
  if (rawStatus.value === 4 || rawStatus.value === 5)
    return [
      {
        key: "rebook",
        label: locale.value.startsWith('ar') ? "احجز مرة أخرى" : locale.value.startsWith("zh") ? "再次预订" : "Book Again",
        tone: "primary",
      },
    ]
  if (rawStatus.value === 6) return addonAction()
  return []
})
const visibleActions = computed(() =>
  actions.value.filter((action) => {
    if (action.key === "add-addons") return false
    if (action.key === "manage-booking" && !props.mobile && !canRescheduleRegularOrder.value) return false
    if (!isPackageOrder.value) return true
    if (action.key === "rebook" && props.mobile) return false
    return true
  }),
)
const canAddExtra = computed(() => canAddPaidOrderAddons(order.value, rawStatus.value, order.value?.serviceDateTime))

const displayValue = (value?: string) =>
  String(value || "").trim() ||
  (locale.value.startsWith('ar') ? "غير متوفر" : locale.value.startsWith("zh") ? "暂无" : "Not provided")
const formatAed = (value?: number | string) =>
  `AED ${Number(value || 0).toFixed(2)}`
const orderEmail = computed(() => {
  const current = order.value
  return String(
    current?.contactEmail ||
      current?.customerEmail ||
      current?.userEmail ||
      current?.email ||
      profileEmail.value ||
      "",
  ).trim()
})
const receiptOpening = ref(false)
const receiptPreviewing = ref(false)
const receiptSending = ref(false)
const receiptDialogOpen = ref(false)
const receiptEmail = ref("")
const receiptCount = ref(1)
const receiptTarget = () => {
  const current = order.value
  const orderNo = String(current?.orderNo || "").trim()
  const orderId = current?.orderId
  if (!orderNo && (orderId == null || String(orderId).trim() === "")) return null
  return { orderNo, orderId }
}
const closeReceiptDialog = () => {
  if (receiptSending.value || receiptOpening.value) return
  receiptDialogOpen.value = false
}
const receiptEmailProblem = (value: string) => {
  const email = value.trim()
  if (!email) {
    return locale.value.startsWith("zh") ? "邮箱不能为空" : "Email is required"
  }
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return locale.value.startsWith("zh") ? "邮箱格式不正确" : "Enter a valid email address."
  }
  return ""
}
const startReceiptEmail = async () => {
  if (receiptPreviewing.value) return
  const target = receiptTarget()
  if (!target) return
  receiptPreviewing.value = true
  try {
    const preview = await previewOrderReceipt(target.orderNo, target.orderId)
    receiptEmail.value = preview.email
    receiptCount.value = preview.receiptCount
    receiptDialogOpen.value = true
  } catch (error: any) {
    ElMessage.error(error?.message || (locale.value.startsWith("zh") ? "暂时无法打开发送收据" : "The receipt email could not be opened."))
  } finally {
    receiptPreviewing.value = false
  }
}
const openStripeReceipt = async () => {
  if (receiptOpening.value) return
  const target = receiptTarget()
  if (!target) return
  receiptOpening.value = true
  try {
    const url = await refreshOrderReceipt(target.orderNo, target.orderId)
    if (!url) {
      ElMessage.warning(locale.value.startsWith("zh") ? "暂时无法打开收据" : locale.value.startsWith("ar") ? "يتعذر فتح الإيصال حاليًا." : "The receipt can't be opened right now.")
      return
    }
    window.open(url, "_blank", "noopener")
  } catch (error: any) {
    ElMessage.error(error?.message || (locale.value.startsWith("zh") ? "暂时无法打开收据" : "The receipt can't be opened right now."))
  } finally {
    receiptOpening.value = false
  }
}
const sendReceiptEmail = async () => {
  if (receiptSending.value) return
  const problem = receiptEmailProblem(receiptEmail.value)
  if (problem) {
    ElMessage.warning(problem)
    return
  }
  const target = receiptTarget()
  if (!target) return
  receiptSending.value = true
  try {
    const sent = await sendOrderReceipt({
      orderNo: target.orderNo,
      orderId: target.orderId,
      email: receiptEmail.value.trim(),
    })
    receiptDialogOpen.value = false
    ElMessage.success(
      locale.value.startsWith("zh")
        ? `付款收据已发送到 ${sent.email}`
        : `Payment receipt sent to ${sent.email}`,
    )
  } catch (error: any) {
    ElMessage.error(error?.message || (locale.value.startsWith("zh") ? "收据发送失败" : "The receipt could not be sent."))
  } finally {
    receiptSending.value = false
  }
}
const currentRegularSchedule = computed(() => {
  const pending = latestReschedule.value
  return displayAcknowledgedReschedule.value && pending && !pending.fulfillmentNo && rawStatus.value === 1
    ? rescheduledSlotText(pending)
    : order.value?.serviceDateTime
})
const formattedServiceSchedule = computed(() =>
  formatServiceSchedule(
    currentRegularSchedule.value,
    locale.value,
    displayValue(),
  ),
)
const formattedCreatedAt = computed(() =>
  formatCreatedAt(order.value?.createTime, locale.value, displayValue()),
)
const paymentSummaryLabel = computed(() =>
  locale.value.startsWith('ar') ? "طريقة الدفع" : locale.value.startsWith("zh") ? "支付信息" : "Payment Method",
)
const paymentSummaryText = computed(() => {
  const current = order.value as
    | (OrderListRecord & {
        paymentMethodDetail?: string
        cardBrand?: string
        cardLast4?: string
      })
    | null
  const detail = String(current?.paymentMethodDetail || "").trim()
  const method = String(current?.paymentMethod || "").trim()
  const normalized = method.toLowerCase().replace(/[\s-]+/g, "_")
  if (/zero[_\s-]?price/i.test(normalized) || /zero[_\s-]?price/i.test(detail)) {
    return locale.value.startsWith("ar") ? "لا يلزم الدفع" : locale.value.startsWith("zh") ? "无需支付" : "No payment required"
  }
  if (isHiddenTabbyMethod(current?.paymentMethod) || isHiddenTabbyMethod(detail)) return ""
  if (detail) {
    return locale.value.startsWith('ar') ? `دُفع عبر ${detail}` : locale.value.startsWith("zh") ? `通过 ${detail} 支付` : `Paid via ${detail}`
  }
  const brand = String(current?.cardBrand || "").trim()
  const last4 = String(current?.cardLast4 || "").trim()
  if (last4) {
    const card = `${brand ? `${brand.charAt(0).toUpperCase()}${brand.slice(1).toLowerCase()} ` : ""}•••• ${last4}`
    return locale.value.startsWith('ar') ? `دُفع عبر ${card}` : locale.value.startsWith("zh") ? `通过 ${card} 支付` : `Paid via ${card}`
  }

  if (!normalized || normalized === "stripe") {
    return locale.value.startsWith('ar') ? "تمت معالجة الدفع بأمان عبر Stripe" : locale.value.startsWith("zh")
      ? "支付由 Stripe 安全处理"
      : "Payment processed securely by Stripe"
  }
  const methodLabels: Record<string, string> = {
    apple_pay: "Apple Pay",
    google_pay: "Google Pay",
    paypal: "PayPal",
  }
  const methodLabel =
    methodLabels[normalized] ||
    method
      .split(/[\s_-]+/)
      .filter(Boolean)
      .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1).toLowerCase()}`)
      .join(" ")
  return locale.value.startsWith('ar') ? `دُفع عبر ${methodLabel}` : locale.value.startsWith("zh")
    ? `通过 ${methodLabel} 支付`
    : `Paid via ${methodLabel}`
})
const listRouteName = computed(() =>
  props.mobile ? "h5-orders" : "order-list",
)
const goBack = () => router.push({ name: listRouteName.value })
const closeReview = () => {
  if (!reviewSubmitting.value) reviewDialogVisible.value = false
}
const reviewRatingLabel = computed(() => {
  const labels = locale.value.startsWith("ar")
    ? ["", "ضعيف", "مقبول", "جيد", "جيد جداً", "ممتاز"]
    : locale.value.startsWith("zh")
      ? ["", "较差", "一般", "满意", "很好", "非常满意"]
      : ["", "Poor", "Fair", "Good", "Very good", "Excellent"]
  return labels[Math.round(reviewRating.value)] || ""
})
const reviewTagOptions = computed(() =>
  locale.value.startsWith("ar")
    ? ["في الموعد", "خدمة احترافية", "تواصل ممتاز", "اهتمام بالتفاصيل", "قيمة جيدة"]
    : locale.value.startsWith("zh")
      ? ["准时到达", "服务专业", "沟通顺畅", "细致认真", "物有所值"]
      : [
        "On time",
        "Professional",
        "Great communication",
        "Detail-oriented",
        "Good value",
      ],
)
const toggleReviewTag = (tag: string) => {
  const index = reviewTags.value.indexOf(tag)
  if (index >= 0) reviewTags.value.splice(index, 1)
  else reviewTags.value.push(tag)
}
const openFeedback = () => {
  reviewRating.value = 0
  reviewContent.value = ""
  reviewTags.value = []
  reviewError.value = ""
  reviewDialogVisible.value = true
}
const submitFeedback = async () => {
  if (reviewSubmitting.value || !order.value?.orderNo) return
  if (reviewRating.value < 1) {
    reviewError.value = locale.value.startsWith('ar') ? "يرجى اختيار تقييم من نجمة إلى 5 نجوم." : locale.value.startsWith("zh")
      ? "请选择 1–5 星评分。"
      : "Please select a 1–5 star rating."
    return
  }
  const note = reviewContent.value.trim()
  const content = [reviewTags.value.join(", "), note]
    .filter(Boolean)
    .join(" — ")
  if (!content) {
    reviewError.value = locale.value.startsWith('ar') ? "يرجى اختيار وسم أو كتابة تقييم قصير." : locale.value.startsWith("zh")
      ? "请选择评价标签或填写评价内容。"
      : "Please select a feedback tag or write a short review."
    return
  }
  reviewSubmitting.value = true
  reviewError.value = ""
  try {
    await review({
      orderNo: order.value.orderNo,
      rating: Math.round(reviewRating.value),
      content,
    })
    order.value.reviewed = true
    reviewDialogVisible.value = false
  } catch (error: any) {
    reviewError.value =
      error?.message ||
      (locale.value.startsWith('ar') ? "تعذر إرسال التقييم. يرجى المحاولة مرة أخرى." : locale.value.startsWith("zh")
        ? "评价提交失败，请稍后重试。"
        : "Unable to submit your review. Please try again.")
  } finally {
    reviewSubmitting.value = false
  }
}

// Reschedule computed & functions
const rescheduleDatePickerLocale = computed(() =>
  locale.value.startsWith("ar") ? elLocaleAr : locale.value.startsWith("zh") ? elLocaleZhCn : elLocaleEn,
)
const minRescheduleDate = computed(() => {
  const today = new Date()
  const y = today.getFullYear()
  const m = String(today.getMonth() + 1).padStart(2, "0")
  const d = String(today.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
})
const packageLastDate = computed(() => {
  const until = String(order.value?.validUntil || "").trim()
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(until)
  return match?.[1] || ""
})
const isRescheduleDateDisabled = (date: Date) => {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, "0")
  const d = String(date.getDate()).padStart(2, "0")
  const day = `${y}-${m}-${d}`
  if (day < minRescheduleDate.value) return true
  return Boolean(isPackageOrder.value && packageLastDate.value && day > packageLastDate.value)
}
const selectableRescheduleTimeOptions = computed(() =>
  (rescheduleAvailableTimeRecords.value as AvailableTimeRecord[])
    .map((item) => {
      const time = String(item.time || "").trim()
      const timeRange = Number(item.timeRange)
      if (!time || !Number.isFinite(timeRange)) return null
      return {
        time,
        timeRange,
        available: Boolean(item.avaiable ?? item.available ?? false)
          && (rescheduleLeadHours.value < 21 || packageSlotMeetsLead(rescheduleForm.serviceTime, timeRange, 21)),
        isCurrent:
          rescheduleForm.serviceTime === rescheduleForm.currentServiceDate &&
          normalizeTimeSlot(time) === normalizeTimeSlot(rescheduleForm.currentTimeText),
      }
    })
    .filter(
      (item): item is {
        time: string
        timeRange: number
        available: boolean
        isCurrent: boolean
      } =>
        Boolean(item),
    ),
)
const rescheduleTimePlaceholder = computed(() => {
  if (!rescheduleForm.serviceTime)
    return locale.value.startsWith('ar') ? "يرجى اختيار التاريخ أولاً" : locale.value.startsWith("zh")
      ? "请先选择日期"
      : "Please select a date first"
  if (isRescheduleTimeLoading.value)
    return locale.value.startsWith('ar') ? "جارٍ تحميل الأوقات…" : locale.value.startsWith("zh") ? "时间加载中…" : "Loading times…"
  if (!selectableRescheduleTimeOptions.value.length)
    return locale.value.startsWith('ar') ? "لا توجد أوقات متاحة" : locale.value.startsWith("zh") ? "暂无可选时间" : "No available times"
  return locale.value.startsWith('ar') ? "اختر فترة زمنية" : locale.value.startsWith("zh") ? "请选择时段" : "Select a time slot"
})
const fetchRescheduleAvailableTimes = async () => {
  const serviceTime = rescheduleForm.serviceTime.trim()
  const spuId = String(rescheduleForm.spuId || order.value?.spuId || "").trim()
  const fulfillmentNo = rescheduleForm.fulfillmentNo.trim()
  if (!serviceTime || !spuId) return
  const cacheKey = `${fulfillmentNo}:${spuId}:${serviceTime}`
  if (
    cacheKey === lastLoadedRescheduleKey.value &&
    rescheduleAvailableTimeRecords.value.length
  )
    return
  const request = ++rescheduleTimeRequest
  isRescheduleTimeLoading.value = true
  rescheduleTimeFailed.value = false
  try {
    const payload = await getAvailableSelectTime({
      spuId: Number.isFinite(Number(spuId)) ? Number(spuId) : spuId,
      serviceTime,
      ...(fulfillmentNo ? { fulfillmentNo } : {}),
      ...(String(order.value?.orderNo || "").trim() ? { orderNo: String(order.value?.orderNo).trim() } : {}),
      ...(String(order.value?.packageId || "").trim() ? { packageId: Number(order.value?.packageId) } : {}),
    })
    if (request !== rescheduleTimeRequest) return
    rescheduleAvailableTimeRecords.value = Array.isArray(payload) ? payload : []
    lastLoadedRescheduleKey.value = cacheKey
  } catch (error) {
    if (request !== rescheduleTimeRequest) return
    rescheduleTimeFailed.value = true
    console.error("load reschedule available time failed:", error)
    rescheduleAvailableTimeRecords.value = []
    lastLoadedRescheduleKey.value = ""
  } finally {
    if (request === rescheduleTimeRequest) isRescheduleTimeLoading.value = false
  }
}
const handleRescheduleDateChange = () => {
  rescheduleForm.timeRange = null
  rescheduleAvailableTimeRecords.value = []
  lastLoadedRescheduleKey.value = ""
  void fetchRescheduleAvailableTimes()
}
const changeMobileRescheduleDate = (date: string) => {
  if (date === rescheduleForm.serviceTime) return
  rescheduleForm.serviceTime = date
  handleRescheduleDateChange()
}
const handleRescheduleTimeOpen = () => {
  if (!rescheduleForm.serviceTime) {
    ElMessage.warning(
      locale.value.startsWith('ar') ? "اختر تاريخ الخدمة الجديد أولاً" : locale.value.startsWith("zh")
        ? "请先选择新的服务日期"
        : "Select a new service date first",
    )
    return
  }
  void fetchRescheduleAvailableTimes()
}
const openReschedule = () => {
  if (!canRescheduleRegularOrder.value || isRescheduleSubmitting.value) return
  manageBookingVisible.value = false
  const rawSchedule = String(currentRegularSchedule.value || "").trim()
  const dateMatch = /\d{4}-\d{2}-\d{2}/.exec(rawSchedule)
  const timeMatch = /\d{1,2}:\d{2}(?:\s*[-–]\s*\d{1,2}:\d{2})?/.exec(rawSchedule)
  rescheduleForm.fulfillmentNo = ""
  rescheduleForm.spuId = String(order.value?.spuId || "")
  rescheduleForm.visitLabel = ""
  rescheduleForm.summaryText = ""
  rescheduleForm.currentServiceDate = dateMatch?.[0] || ""
  rescheduleForm.currentTimeText = timeMatch?.[0] || ""
  rescheduleForm.sequence = 1
  rescheduleForm.serviceTime = rescheduleForm.currentServiceDate >= minRescheduleDate.value || !props.mobile
    ? rescheduleForm.currentServiceDate
    : minRescheduleDate.value
  rescheduleForm.timeRange = null
  rescheduleAvailableTimeRecords.value = []
  lastLoadedRescheduleKey.value = ""
  rescheduleDialogVisible.value = true
  void fetchRescheduleAvailableTimes()
}
const openVisitReschedule = ({ fulfillmentNo }: { fulfillmentNo: string }) => {
  rescheduleNow.value = Date.now()
  const visit = packageFulfillmentViews.value.find((row) => row.fulfillmentNo === fulfillmentNo)
  if (!visit?.canReschedule || isRescheduleSubmitting.value) return
  rescheduleForm.fulfillmentNo = visit.fulfillmentNo
  rescheduleForm.spuId = visit.spuId
  rescheduleForm.visitLabel = visit.visitLabel
  rescheduleForm.summaryText = visit.scheduleText
  rescheduleForm.currentServiceDate = visit.serviceDate
  rescheduleForm.currentTimeText = visit.currentTimeText
  rescheduleForm.sequence = visit.sequence
  rescheduleForm.serviceTime = visit.serviceDate >= minRescheduleDate.value || !props.mobile
    ? visit.serviceDate
    : minRescheduleDate.value
  rescheduleForm.timeRange = null
  rescheduleAvailableTimeRecords.value = []
  lastLoadedRescheduleKey.value = ""
  rescheduleDialogVisible.value = true
  void fetchRescheduleAvailableTimes()
}
const packageChangeGuidance = computed(() =>
  locale.value.startsWith("ar")
    ? "إذا لم يعد الوقت مناسباً، غيّر موعد هذه الزيارة. إلغاء هذه الزيارة يُسقطها: تُحتسب مستخدمة، ولا تُسترد، ولا يمكن حجزها مرة أخرى. الزيارات الأخرى لا تتأثر."
    : locale.value.startsWith("zh")
      ? "时间不合适，请直接改期。如果取消这次上门，次数作废，视为已使用，不退回，也不退款，取消后不能再预约这一次。其他剩余次数不受影响。"
      : "If the time no longer works, reschedule this visit. Cancelling it forfeits the visit: it counts as used, is not refunded, and cannot be booked again. Your other visits are not affected.",
)
const laterVisitLeadText = computed(() =>
  locale.value.startsWith("ar")
    ? "من الزيارة الثانية فصاعداً، سواء عند الحجز أو تغيير الموعد، يجب أن يكون الوقت الجديد بعد 21 ساعة على الأقل من تقديم الطلب. طلب الساعة 3 مساء الاثنين يمكن حجزه من الساعة 12 ظهراً الثلاثاء. طلب الساعة 8 مساء الاثنين يمكن حجزه من الساعة 5 مساء الثلاثاء."
    : locale.value.startsWith("zh")
      ? "第 2 次及之后的服务，无论是预约还是改期，新的时间都必须在提出申请至少 21 小时之后。例如，周一下午 3 点申请，最早可约周二中午 12 点；周一晚上 8 点申请，最早可约周二下午 5 点。"
      : "From visit 2 onward, whether you are booking or rescheduling, the new time must be at least 21 hours after you submit the request. A request at 3:00 PM on Monday can start from 12:00 PM on Tuesday. A request at 8:00 PM on Monday can start from 5:00 PM on Tuesday.",
)
const rescheduleLeadHours = computed(() => {
  if (!isPackageOrder.value) return 0
  const fulfillmentNo = rescheduleForm.fulfillmentNo
  const visit = fulfillmentNo
    ? packageFulfillmentViews.value.find((row) => row.fulfillmentNo === fulfillmentNo)
    : packageFulfillmentViews.value.find((row) => row.canReschedule && row.sequence > 1)
  const sequence = visit?.sequence || rescheduleForm.sequence || 1
  return sequence > 1 ? 21 : 0
})
const packageRescheduleGuidance = computed(() => {
  if (!isPackageOrder.value || !rescheduleForm.fulfillmentNo) return ""
  return orderCopy(
    "You can reschedule each visit once, at least 2 hours before its original start time.",
    "每次上门可改期一次，请至少提前 2 小时申请。",
    "يمكنك تغيير موعد كل زيارة مرة واحدة، قبل موعدها الأصلي بساعتين على الأقل.",
  )
})
// Returned credits can restart the displayed numbering, but the server still sees a repeat booking.
const bookLeadHours = computed(() =>
  (packageVisitPlan.value.next ?? 1) > 1 || packageVisits.value.some((visit) => Number(visit.seqNo) >= 1) ? 21 : 0,
)
const cancelVisitTarget = ref<{ fulfillmentNo: string; visitLabel: string; sequence: number } | null>(null)
const cancelVisitCopy = computed(() => {
  const label = cancelVisitTarget.value?.visitLabel ?? ""
  if (locale.value.startsWith("zh")) {
    return {
      title: `取消${label}上门？`,
      only: `只会取消${label}。`,
      remaining: "本次仍计为已使用，不退回次数，也不退款。其他剩余次数不受影响。",
      noReschedule: "取消后不能再预约这次上门。",
      yes: `确认取消${label}`,
      keep: "保留这次上门",
    }
  }
  if (locale.value.startsWith("ar")) {
    return {
      title: `إلغاء ${label}؟`,
      only: `ستُلغى ${label} فقط.`,
      remaining: "تُحتسب هذه الزيارة كمستخدمة ولا تُعاد إلى رصيدك ولا يُردّ مبلغها. لن تتأثر الزيارات المتبقية.",
      noReschedule: "لا يمكن إعادة جدولة الزيارة بعد إلغائها.",
      yes: `نعم، ألغِ ${label}`,
      keep: "الإبقاء على زيارتي",
    }
  }
  return {
    title: `Cancel ${label}?`,
    only: `Only ${label} will be cancelled.`,
    remaining: "This visit still counts as used and is non-refundable. Your other visits are unaffected.",
    noReschedule: "Cancelled visits cannot be rescheduled.",
    yes: `Yes, cancel ${label}`,
    keep: "Keep my visit",
  }
})
const cancelVisit = (visit: { fulfillmentNo: string; visitLabel: string; sequence: number }) => {
  if (!visit.fulfillmentNo || visitCancelling.value) return
  cancelVisitTarget.value = visit
}
const confirmCancelVisit = async () => {
  const visit = cancelVisitTarget.value
  if (!visit?.fulfillmentNo || visitCancelling.value) return
  visitCancelling.value = visit.fulfillmentNo
  try {
    await cancelPackageFulfillment({
      fulfillmentNo: visit.fulfillmentNo,
      cancelReason: locale.value.startsWith('ar') ? "ألغى العميل هذه الزيارة" : locale.value.startsWith("zh") ? "客户取消这次上门" : "Customer cancelled this visit",
    })
    ElMessage.success(
      locale.value.startsWith('ar') ? "تم إلغاء هذه الزيارة" : locale.value.startsWith("zh") ? "这次上门已取消" : "This visit has been cancelled",
    )
    const orderNo = String(route.params.orderNo || "").trim()
    order.value = await loadOrderRecord(orderNo)
    cancelVisitTarget.value = null
  } catch (error: any) {
    ElMessage.error(
      error?.message ||
        (locale.value.startsWith('ar') ? "تعذر إلغاء هذه الزيارة." : locale.value.startsWith("zh") ? "取消失败，请稍后重试" : "Unable to cancel this visit."),
    )
  } finally {
    visitCancelling.value = ""
  }
}
const closeReschedule = () => {
  if (isRescheduleSubmitting.value) return
  manageBookingVisible.value = false
  rescheduleDialogVisible.value = false
}
const openMobileRefund = () => {
  closeReschedule()
  void cancelFromManage()
}
const loadOrderRecord = async (orderNo: string): Promise<OrderListRecord | null> => {
  if (!orderNo) return null
  try {
    const detail = await getClientOrderDetail(orderNo)
    if (detail) return detail
  } catch (error) {
    console.warn("load order detail failed, falling back to order list:", error)
  }
  const results = await Promise.allSettled([
    getOrderList({ tab: "ACTIVE", keyWord: orderNo }),
    getOrderList({ tab: "HISTORY", keyWord: orderNo }),
  ])
  const records = results.flatMap((result) =>
    result.status === "fulfilled" && Array.isArray(result.value)
      ? result.value
      : [],
  )
  const matched = records.find(
    (item) => String(item.orderNo || "").trim() === orderNo,
  )
  if (matched) return matched
  try {
    return (await getOrderByOrderNo(orderNo)) || records[0] || null
  } catch (error) {
    console.warn("load order detail fallback failed:", error)
    return records[0] || null
  }
}
const submitReschedule = async () => {
  if (isRescheduleSubmitting.value || !rescheduleDialogVisible.value) return
  const orderNo = String(route.params.orderNo || "").trim()
  if (!orderNo || String(order.value?.orderNo || "").trim() !== orderNo) return
  const fulfillmentNo = rescheduleForm.fulfillmentNo
  rescheduleNow.value = Date.now()
  const visit = fulfillmentNo
    ? packageFulfillmentViews.value.find((item) => item.fulfillmentNo === fulfillmentNo)
    : null
  const canReschedule = fulfillmentNo ? visit?.canReschedule : canRescheduleRegularOrder.value
  if (!canReschedule) {
    closeReschedule()
    ElMessage.warning(visit?.rescheduleNotice || orderCopy(
      "This booking can no longer be rescheduled.",
      "这次预约当前已无法改期。",
      "لم يعد من الممكن إعادة جدولة هذا الحجز.",
    ))
    return
  }
  if (!rescheduleForm.serviceTime) {
    ElMessage.warning(
      locale.value.startsWith('ar') ? "اختر تاريخ خدمة جديد" : locale.value.startsWith("zh")
        ? "请选择新的服务日期"
        : "Select a new service date",
    )
    return
  }
  if (!rescheduleForm.timeRange) {
    ElMessage.warning(
      locale.value.startsWith('ar') ? "اختر فترة زمنية جديدة" : locale.value.startsWith("zh")
        ? "请选择新的服务时段"
        : "Select a new time slot",
    )
    return
  }
  const selectedSlot = selectableRescheduleTimeOptions.value.find(
    (slot) => slot.timeRange === rescheduleForm.timeRange,
  )
  if (selectedSlot?.isCurrent) {
    ElMessage.warning(
      locale.value.startsWith('ar') ? "اختر فترة مختلفة عن الموعد الحالي" : locale.value.startsWith("zh")
        ? "请选择不同于当前安排的新时段"
        : "Choose a time slot different from the current schedule",
    )
    return
  }
  if (fulfillmentNo && rescheduleLeadHours.value >= 21 &&
      !packageSlotMeetsLead(rescheduleForm.serviceTime, rescheduleForm.timeRange, 21)) {
    ElMessage.warning(orderCopy(
      "For visit 2 onward, the new visit must start at least 21 hours after you request the change.",
      "第 2 次及之后改期，新的上门时间须在提交申请至少 21 小时之后。",
      "من الزيارة الثانية فصاعدًا، يجب أن يبدأ الموعد الجديد بعد 21 ساعة على الأقل من طلب تغيير الموعد.",
    ))
    return
  }
  if (!selectedSlot?.available) {
    ElMessage.warning(orderCopy("Select an available time slot", "请选择有效时段", "اختر وقتًا متاحًا"))
    return
  }

  const appointment = {
    orderNo, fulfillmentNo, visitLabel: rescheduleForm.visitLabel,
    date: rescheduleForm.serviceTime, slot: selectedSlot.time,
  }
  const timeRange = rescheduleForm.timeRange
  const request = ++rescheduleSubmission
  const isCurrent = () => request === rescheduleSubmission && String(route.params.orderNo || "").trim() === orderNo
  isRescheduleSubmitting.value = true

  let confirmed: RescheduledAppointment = appointment
  try {
    if (fulfillmentNo) {
      const updated = await reschedulePackageFulfillment({ fulfillmentNo, serviceDate: appointment.date, timeRange })
      if (updated === false) throw new Error()
    } else {
      const saved = await rescheduleOrder({ orderNo, serviceTime: appointment.date, timeRange })
      confirmed = confirmedRescheduleAppointment(appointment, saved)
    }
  } catch (error: any) {
    if (isCurrent()) {
      isRescheduleSubmitting.value = false
      ElMessage.error(
        error?.message ||
          (locale.value.startsWith('ar') ? "تعذرت إعادة الجدولة. يرجى اختيار وقت آخر." : locale.value.startsWith("zh")
            ? "改期失败，请重新选择服务时间"
            : "Unable to reschedule. Please choose another time."),
      )
    }
    return
  }

  if (!isCurrent()) return
  // A delayed detail refresh must not offer another change for the same visit.
  if (fulfillmentNo) rescheduledVisits.add(fulfillmentNo)
  latestReschedule.value = confirmed
  rescheduleDialogVisible.value = false
  manageBookingVisible.value = false
  displayAcknowledgedReschedule.value = true
  rescheduleConfirmationOpen.value = true
  await refreshRescheduledBooking(confirmed, isCurrent)
  if (isCurrent()) isRescheduleSubmitting.value = false
}

const refreshRescheduledBooking = async (appointment: RescheduledAppointment, isCurrent: () => boolean) => {
  try {
    const updated = await getClientOrderDetail(appointment.orderNo)
    if (!isCurrent() || !updated || String(updated.orderNo || "").trim() !== appointment.orderNo) return
    const visit = appointment.fulfillmentNo
      ? customerPackageVisits(updated).find((item) => String(item.fulfillmentNo || "").trim() === appointment.fulfillmentNo)
      : null
    if (appointment.fulfillmentNo && !visit) return
    order.value = updated

    const schedule = visit ? visit.serviceDateTime || visit.serviceTimeDisplay : updated.serviceDateTime
    const date = visit?.serviceDate || schedule
    const matchingDate = String(date || "").includes(appointment.date)
    const matchingTime = normalizeTimeSlot(schedule || "").includes(normalizeTimeSlot(appointment.slot))
    if ((matchingDate && matchingTime) || rawStatus.value !== 1 || (visit && Number(visit.scheduleStatus) === 2)) {
      displayAcknowledgedReschedule.value = false
    }
  } catch (error) {
    if (isCurrent()) console.warn("refresh rescheduled booking failed:", error)
  }
}

const revealRescheduledSchedule = async (fulfillmentNo = "") => {
  const request = rescheduleSubmission
  highlightedVisit.value = fulfillmentNo
  await nextTick()
  if (request !== rescheduleSubmission || typeof document === "undefined") return
  const target = document.getElementById("booking-schedule")
  target?.scrollIntoView({ block: "center" })
  target?.focus({ preventScroll: true })
}

const viewRescheduledBooking = () => {
  const appointment = latestReschedule.value
  rescheduleConfirmationOpen.value = false
  if (appointment) void revealRescheduledSchedule(appointment.fulfillmentNo)
}

const clearRescheduleResult = () => {
  rescheduleSubmission += 1
  rescheduleTimeRequest += 1
  isRescheduleSubmitting.value = false
  isRescheduleTimeLoading.value = false
  rescheduleTimeFailed.value = false
  lastLoadedRescheduleKey.value = ""
  rescheduleAvailableTimeRecords.value = []
  rescheduleDialogVisible.value = false
  manageBookingVisible.value = false
  latestReschedule.value = null
  rescheduledVisits.clear()
  rescheduleConfirmationOpen.value = false
  displayAcknowledgedReschedule.value = false
  highlightedVisit.value = null
}

const ensureRefundReasons = async () => {
  if (refundReasonRecords.value.length) return
  try {
    const records = await getRefundReasons()
    if (records.length) refundReasonRecords.value = records
  } catch (error) {
    console.warn("load refund reasons failed, using fallback options:", error)
  }
}
const closeCancellation = () => {
  if (!isCancelSubmitting.value) cancelDialogVisible.value = false
}
const rescheduleFromCancellation = () => {
  if (isCancelSubmitting.value) return
  cancelDialogVisible.value = false
  openReschedule()
}
const reloadCurrentOrder = async () => {
  const orderNo = String(route.params.orderNo || "").trim()
  order.value = await loadOrderRecord(orderNo)
}
const cancelFromManage = async () => {
  const orderNo = String(order.value?.orderNo || "").trim()
  if (!orderNo || isCancelSubmitting.value) return
  const preview = ++cancellationPreview
  const current = () => preview === cancellationPreview && order.value?.orderNo === orderNo
  try {
    await ensureRefundReasons()
    const check = (await checkOrderRefund(
      orderNo,
    )) as OrderRefundCheckResult | null
    if (!current()) return
    if (!check?.canRefund && !check?.canCancelWithoutRefund) {
      ElMessage.warning(
        i18nText(check?.cannotRefundReason) ||
          (locale.value.startsWith('ar') ? "لا يمكن إلغاء هذا الحجز حالياً" : locale.value.startsWith("zh")
            ? "该订单当前不可取消"
            : "This booking cannot currently be cancelled"),
      )
      return
    }
    const refundAmount = check.canRefund ? await getOrderRefundAmount(orderNo) : null
    if (!current()) return
    if (check.canRefund) {
      if (!refundAmount) throw new Error(
        locale.value.startsWith('ar') ? "تعذر تحميل مبلغ الاسترداد" : locale.value.startsWith("zh") ? "无法获取退款金额" : "Unable to load refund amount",
      )
      cancelForm.amountText = formatAed(refundAmount.refundAmount)
      cancelForm.handlingFeeText = formatAed(refundAmount.handlingFee)
    } else {
      cancelForm.amountText = ""
      cancelForm.handlingFeeText = ""
    }
    cancelForm.reason = cancelReasonOptions.value[0]?.value || "PLANS_CHANGED"
    cancelForm.otherReason = ""
    cancelForm.mode = check.canRefund ? "refund" : "cancel"
    cancelConfirmed.value = false
    rescheduleDialogVisible.value = false
    cancelDialogVisible.value = true
  } catch (error: any) {
    if (!current()) return
    ElMessage.error(
      error?.message ||
        (locale.value.startsWith('ar') ? "تعذر التحقق من إمكانية الإلغاء" : locale.value.startsWith("zh")
          ? "无法检查取消资格"
          : "Unable to check cancellation eligibility"),
    )
  }
}

const submitCancellation = async () => {
  if (isCancelSubmitting.value) return
  const orderNo = String(order.value?.orderNo || "").trim()
  const selectedReason = selectedCancelReason.value
  const otherReason = cancelForm.otherReason.trim()
  if (!orderNo || !selectedReason) return
  if (selectedReason.remarkRequired && !otherReason) {
    ElMessage.warning(
      locale.value.startsWith('ar') ? "يرجى إخبارنا بسبب الإلغاء" : locale.value.startsWith("zh")
        ? "请填写取消原因"
        : "Please tell us why you are cancelling",
    )
    return
  }
  isCancelSubmitting.value = true
  try {
    if (cancelForm.mode === "refund") {
      await requestOrderRefund({
        orderNo,
        refundReason: selectedReason.value,
        ...(otherReason ? { refundReasonRemark: otherReason } : {}),
      })
    } else {
      await cancelOrder({
        orderNo,
        cancelReason: [selectedReason.label, otherReason]
          .filter(Boolean)
          .join(": "),
      })
    }
    cancelConfirmed.value = true
    await reloadCurrentOrder()
  } catch (error: any) {
    ElMessage.error(
      error?.message ||
        (locale.value.startsWith('ar') ? "تعذر الإلغاء. يرجى المحاولة مرة أخرى." : locale.value.startsWith("zh")
          ? "取消失败，请稍后重试"
          : "Unable to cancel. Please try again."),
    )
  } finally {
    isCancelSubmitting.value = false
  }
}

const bookVisitVisible = ref(false)
const bookVisitSubmitting = ref(false)
const packageVisitRefreshNeeded = ref(false)
const bookTimeLoading = ref(false)
const bookTimeError = ref("")
const bookTimeOptions = ref<
  Array<{ time: string; timeRange: number; available: boolean }>
>([])
const savedAddresses = ref<ClientAddressRecord[]>([])
const lastBookTimeKey = ref("")
let bookTimesRequestSequence = 0
let pendingBookTimeKey = ""
const bookForm = reactive({
  serviceDate: "",
  timeRange: null as number | null,
  firstName: "",
  lastName: "",
  phone: "",
  email: "",
  serviceAddress: "",
  building: "",
  roomNo: "",
  community: "",
  remark: "",
})
const needsBookAddress = computed(() => packageBookableServices.value.some((item) => !item.lockedAddress))
const bookServiceSpuIds = computed(() => [...new Set(packageBookableServices.value.map((item) => item.spuId))].sort())
const bookTimeContextKey = computed(() => {
  const orderNo = String(order.value?.orderNo || "").trim()
  const routeOrderNo = String(route.params.orderNo || "").trim()
  const date = bookForm.serviceDate.trim()
  if (!bookVisitVisible.value || !canBookPackageVisit.value || !orderNo || !date
    || (routeOrderNo && routeOrderNo !== orderNo)) return ""
  const services = packageBookableServices.value.map((item) => item.id).sort().join(",")
  return `${orderNo}:${services}:${bookServiceSpuIds.value.join(",")}:${date}`
})
const bookTimeReady = computed(() => {
  const slot = bookTimeOptions.value.find((item) => item.timeRange === bookForm.timeRange)
  return Boolean(bookTimeContextKey.value && lastBookTimeKey.value === bookTimeContextKey.value
    && !bookTimeLoading.value && !bookTimeError.value && slot?.available)
})
const bookTimePlaceholder = computed(() => {
  if (!bookForm.serviceDate)
    return locale.value.startsWith('ar') ? "يرجى اختيار التاريخ أولاً" : locale.value.startsWith("zh")
      ? "请先选择日期"
      : "Please select a date first"
  if (bookTimeLoading.value)
    return locale.value.startsWith('ar') ? "جارٍ تحميل الأوقات…" : locale.value.startsWith("zh") ? "时间加载中…" : "Loading times…"
  if (bookTimeError.value)
    return locale.value.startsWith('ar') ? "تعذر تحميل الأوقات. أعد المحاولة." : locale.value.startsWith("zh") ? "时间加载失败，请重试" : "Unable to load times. Retry."
  if (!bookTimeOptions.value.length)
    return locale.value.startsWith('ar') ? "لا توجد أوقات متاحة" : locale.value.startsWith("zh") ? "暂无可选时间" : "No available times"
  return locale.value.startsWith('ar') ? "اختر فترة زمنية" : locale.value.startsWith("zh") ? "请选择时段" : "Select a time slot"
})
const clearBookContact = () => {
  bookForm.firstName = ""
  bookForm.lastName = ""
  bookForm.phone = ""
  bookForm.email = ""
  bookForm.serviceAddress = ""
  bookForm.building = ""
  bookForm.roomNo = ""
  bookForm.community = ""
  bookForm.remark = ""
}
const clearBookAvailableTimes = () => {
  bookTimesRequestSequence += 1
  pendingBookTimeKey = ""
  bookForm.timeRange = null
  bookTimeOptions.value = []
  lastBookTimeKey.value = ""
  bookTimeError.value = ""
  bookTimeLoading.value = false
}
const fetchBookAvailableTimes = async () => {
  const cacheKey = bookTimeContextKey.value
  const serviceTime = bookForm.serviceDate.trim()
  if (!cacheKey) return
  if (cacheKey === lastBookTimeKey.value && bookTimeOptions.value.length) return
  if (bookTimeLoading.value && pendingBookTimeKey === cacheKey) return
  const sequence = ++bookTimesRequestSequence
  pendingBookTimeKey = cacheKey
  bookForm.timeRange = null
  bookTimeOptions.value = []
  lastBookTimeKey.value = ""
  bookTimeError.value = ""
  bookTimeLoading.value = true
  try {
    const slots = await loadPackageBookingTimes(
      bookServiceSpuIds.value,
      serviceTime,
      String(order.value?.orderNo || "").trim(),
      String(order.value?.packageId || "").trim(),
    )
    if (sequence !== bookTimesRequestSequence || cacheKey !== bookTimeContextKey.value) return
    bookTimeOptions.value = bookLeadHours.value < 21
      ? slots
      : slots.filter((slot) => packageSlotMeetsLead(serviceTime, slot.timeRange, 21))
    lastBookTimeKey.value = cacheKey
  } catch (error) {
    if (sequence !== bookTimesRequestSequence || cacheKey !== bookTimeContextKey.value) return
    console.error("load package visit times failed:", error)
    bookTimeOptions.value = []
    lastBookTimeKey.value = ""
    bookTimeError.value = locale.value.startsWith('ar') ? "تعذر تحميل الأوقات لكل الخدمات. يرجى إعادة المحاولة." : locale.value.startsWith("zh")
      ? "无法加载所有服务共同可约的时段，请重试。"
      : "Unable to load time slots for all services. Please retry."
  } finally {
    if (sequence === bookTimesRequestSequence && cacheKey === bookTimeContextKey.value) {
      bookTimeLoading.value = false
      pendingBookTimeKey = ""
    }
  }
}
watch(bookTimeContextKey, (key) => {
  clearBookAvailableTimes()
  if (key) void fetchBookAvailableTimes()
}, { flush: "sync" })
watch(() => route.params.orderNo, () => {
  clearRescheduleResult()
  cancellationPreview += 1
  cancelDialogVisible.value = false
  bookVisitVisible.value = false
  packageVisitRefreshNeeded.value = false
  clearBookAvailableTimes()
  clearBookContact()
}, { flush: "sync" })
onBeforeUnmount(() => {
  clearBookAvailableTimes()
  clearRescheduleResult()
})
const applySavedAddress = (event: Event) => {
  const id = Number((event.target as HTMLSelectElement | null)?.value)
  const item = savedAddresses.value.find((row) => row.id === id)
  if (!item) {
    clearBookContact()
    return
  }
  const nameParts = String(item.fullName || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  bookForm.firstName = nameParts[0] || ""
  bookForm.lastName = nameParts.slice(1).join(" ")
  const phone = String(item.phone || "").trim()
  const country = String(item.phoneCountryCode || "").trim()
  bookForm.phone = phone.startsWith("+") || !country ? phone : `${country}${phone}`
  bookForm.email = String(item.email || "").trim()
  bookForm.serviceAddress = String(item.address || "").trim()
  bookForm.building = String(item.building || "").trim()
  bookForm.roomNo = String(item.roomNo || "").trim()
  bookForm.community = String(item.community || "").trim()
  bookForm.remark = String(item.additionalNotes || "").trim()
}
const openBookVisit = async () => {
  if (!canBookPackageVisit.value || bookVisitSubmitting.value) return
  const routeOrderNo = String(route.params.orderNo || "").trim()
  if (routeOrderNo && routeOrderNo !== String(order.value?.orderNo || "").trim()) return
  bookForm.serviceDate = ""
  clearBookAvailableTimes()
  clearBookContact()
  bookVisitVisible.value = true
  if (needsBookAddress.value && !savedAddresses.value.length) {
    try {
      savedAddresses.value = await getClientAddressList()
    } catch (error) {
      console.warn("load saved addresses failed:", error)
      savedAddresses.value = []
    }
  }
}
const closeBookVisit = () => {
  if (!bookVisitSubmitting.value) {
    bookVisitVisible.value = false
    clearBookAvailableTimes()
  }
}
const refreshPackageVisits = async (orderNo: string) => {
  try {
    const detail = await getClientOrderDetail(orderNo)
    if (String(route.params.orderNo || "").trim() !== orderNo) return
    if (detail && String(detail.orderNo || "").trim() === orderNo &&
        (Array.isArray(detail.packageView?.fulfillmentList) || Array.isArray(detail.fulfillmentList))) {
      order.value = detail
      packageVisitRefreshNeeded.value = false
    }
  } catch (error) {
    console.warn("refresh booked package visits failed:", error)
  }
}
const retryPackageVisitRefresh = async () => {
  const orderNo = String(route.params.orderNo || "").trim()
  if (!orderNo || bookVisitSubmitting.value || !packageVisitRefreshNeeded.value) return
  bookVisitSubmitting.value = true
  try {
    await refreshPackageVisits(orderNo)
  } finally {
    bookVisitSubmitting.value = false
  }
}
const submitBookVisit = async () => {
  if (bookVisitSubmitting.value) return
  if (!bookVisitVisible.value || !canBookPackageVisit.value) {
    ElMessage.warning(
      locale.value.startsWith('ar') ? "لا توجد خدمات باقة متاحة للحجز" : locale.value.startsWith("zh") ? "当前没有可预约的套餐服务" : "No package services are available to book",
    )
    return
  }
  if (!bookForm.serviceDate) {
    ElMessage.warning(
      locale.value.startsWith('ar') ? "اختر تاريخ الزيارة" : locale.value.startsWith("zh") ? "请选择上门日期" : "Select a visit date",
    )
    return
  }
  if (!bookForm.timeRange) {
    ElMessage.warning(
      locale.value.startsWith('ar') ? "اختر فترة زمنية" : locale.value.startsWith("zh") ? "请选择上门时段" : "Select a time slot",
    )
    return
  }
  const selectedSlot = bookTimeOptions.value.find(
    (slot) => slot.timeRange === bookForm.timeRange,
  )
  if (bookTimeLoading.value || bookTimeError.value || !selectedSlot?.available
    || !bookTimeContextKey.value || lastBookTimeKey.value !== bookTimeContextKey.value) {
    ElMessage.warning(
      locale.value.startsWith('ar') ? "انتظر اكتمال تحميل أوقات كل الخدمات ثم اختر فترة متاحة" : locale.value.startsWith("zh")
        ? "请等待所有服务时段加载完成，并选择有效时段"
        : "Wait for all service times to load and select an available slot",
    )
    return
  }
  if (
    needsBookAddress.value &&
    (!bookForm.firstName || !bookForm.phone || !bookForm.serviceAddress)
  ) {
    ElMessage.warning(
      locale.value.startsWith('ar') ? "أدخل الاسم والهاتف وعنوان الزيارة" : locale.value.startsWith("zh")
        ? "请填写姓名、手机号和上门地址"
        : "Enter the name, phone and visit address",
    )
    return
  }
  const orderNo = String(order.value?.orderNo || route.params.orderNo || "").trim()
  if (!orderNo) return
  bookVisitSubmitting.value = true
  try {
    const fulfillmentNo = await fulfillPackageOrder({
      orderNo,
      serviceDate: bookForm.serviceDate,
      timeRange: bookForm.timeRange,
      ...(needsBookAddress.value ? {
        firstName: bookForm.firstName,
        lastName: bookForm.lastName,
        phone: bookForm.phone,
        email: bookForm.email,
        serviceAddress: bookForm.serviceAddress,
        building: bookForm.building,
        roomNo: bookForm.roomNo,
        community: bookForm.community,
        remark: bookForm.remark,
      } : {}),
    })
    if (String(route.params.orderNo || "").trim() !== orderNo) return
    ElMessage.success(
      locale.value.startsWith("ar")
        ? `تم حجز الزيارة${fulfillmentNo ? `: ${fulfillmentNo}` : ""}`
        : locale.value.startsWith("zh")
          ? `已预约上门${fulfillmentNo ? `：${fulfillmentNo}` : ""}`
          : `Visit booked${fulfillmentNo ? `: ${fulfillmentNo}` : ""}`,
    )
    packageVisitRefreshNeeded.value = true
    bookVisitVisible.value = false
    await refreshPackageVisits(orderNo)
  } catch (error: any) {
    ElMessage.error(
      error?.message ||
        (locale.value.startsWith('ar') ? "تعذر حجز هذه الزيارة. يرجى المحاولة مرة أخرى." : locale.value.startsWith("zh")
          ? "预约失败，请稍后重试"
          : "Unable to book this visit. Please try again."),
    )
  } finally {
    bookVisitSubmitting.value = false
  }
}

const runAction = (action: string) => {
  if (action === "add-addons") {
    const current = order.value
    void router.push({
      name: props.mobile ? "h5-order-addons" : "order-addons",
      query: {
        ...(current?.orderId ? { orderId: String(current.orderId) } : {}),
        ...(current?.orderNo || route.params.orderNo
          ? { orderNo: String(current?.orderNo || route.params.orderNo) }
          : {}),
      },
    })
    return
  }
  if (action === "review") {
    openFeedback()
    return
  }
  if (action === "rebook" && order.value?.packageId && !props.mobile) {
    void router.push({
      name: "package-detail",
      params: { id: String(order.value.packageId) },
    })
    return
  }
  if (action === "rebook" && order.value?.spuId) {
    void router.push({
      name: props.mobile ? "h5-product-detail" : "product-detail",
      params: { spuId: String(order.value.spuId) },
    })
    return
  }
  if (action === "manage-booking") {
    if (props.mobile) manageBookingVisible.value = true
    else openReschedule()
  }
}

watch([packageVisitTrack, () => packageVisitPlan.value.next], ([track]) => {
  const step = track?.querySelector<HTMLElement>('[aria-current="step"]')
  if (!track || !step) return
  const left = step.offsetLeft
  const right = left + step.offsetWidth
  if (left < track.scrollLeft) track.scrollLeft = left
  if (right > track.scrollLeft + track.clientWidth) {
    track.scrollLeft = right - track.clientWidth
  }
}, { flush: "post" })

onMounted(async () => {
  try {
    const orderNo = String(route.params.orderNo || "").trim()
    order.value = await loadOrderRecord(orderNo)
    if (
      order.value
      && rawStatus.value === 5
      && (
        nullableAmount(order.value.refundHandlingFee) === null
        || nullableAmount(order.value.refundedAmount) === null
      )
    ) {
      try {
        const summary = await getOrderRefundAmount(order.value.orderNo || orderNo)
        refundSummaryFallback.handlingFee = nullableAmount(summary?.handlingFee)
        refundSummaryFallback.refundedAmount = nullableAmount(summary?.refundAmount)
      } catch (error) {
        console.warn("load refunded order amount fallback failed:", error)
      }
    }
    if (order.value && !orderEmail.value) {
      try {
        profileEmail.value = String((await getClientProfile())?.email || "").trim()
      } catch (error) {
        console.warn("load account email fallback failed:", error)
      }
    }
    if (order.value && rawStatus.value === 0) {
      await router.replace({
        name: listRouteName.value,
        query: { action: "manage", orderNo: order.value.orderNo || orderNo },
      })
      return
    }
    if (order.value && rawStatus.value === 2 && order.value.reviewed !== true) {
      openFeedback()
    }
    if (
      order.value &&
      String(route.query.book || "") === "1" &&
      canBookPackageVisit.value
    ) {
      void openBookVisit()
    }
    void refreshCart()
  } finally {
    loading.value = false
    if (route.hash === "#booking-schedule" && order.value) void revealRescheduledSchedule()
  }
})
</script>

<style scoped lang="scss">
@use '../style/booking-schedule' as schedule;

.client-order-detail {
  min-height: 100vh;
  padding: 48px 24px 110px;
  background: var(--hourx-client-canvas);
  color: var(--hourx-client-text);
}
.is-rescheduled-time {
  outline: 2px solid var(--hourx-client-accent-ink);
  outline-offset: 2px;
  border-radius: 0.625rem;
}
.client-order-detail__container {
  width: min(1152px, 100%);
  margin: 0 auto;
}
.client-order-detail__navigation {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
}
.client-order-detail__back {
  min-width: 0;
  min-height: 44px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--hourx-client-text);
  font-size: var(--hourx-client-size-action);
  font-weight: 600;
  cursor: pointer;
}
.client-order-detail__back span {
  margin-right: 8px;
  font-size: 20px;
}
.client-order-detail__back:focus-visible {
  outline: 2px solid var(--hourx-client-text);
  outline-offset: 3px;
}
.client-order-detail__hero {
  margin-top: 20px;
  padding: 32px;
  border-radius: 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  flex-wrap: wrap;
  background-color: var(--hourx-client-text);
  background-image: linear-gradient(rgb(184 154 114 / 6%) 1px, transparent 1px),
    linear-gradient(90deg, rgb(184 154 114 / 6%) 1px, transparent 1px);
  background-size: 48px 48px;
  color: #fff;
}
.client-order-detail__eyebrow {
  color: var(--hourx-client-accent);
  font-size: var(--hourx-client-size-label);
  font-weight: 600;
  letter-spacing: 0.12em;
  line-height: 1;
  text-transform: uppercase;
}
.client-order-detail__hero h1 {
  margin: 10px 0 8px;
  font: 700 var(--hourx-client-size-page)/1.2 var(--hourx-client-heading-font);
  letter-spacing: -0.02em;
}
.client-order-detail__hero p {
  margin: 0;
  color: var(--hourx-client-on-dark);
  font-size: var(--hourx-client-size-action);
  overflow-wrap: anywhere;
}
.client-order-detail__hero-actions {
  display: grid;
  justify-items: end;
  gap: 14px;
  min-width: 0;
  max-width: 100%;
}
.client-order-detail__status {
  padding: 9px 14px;
  border-radius: 999px;
  font-size: var(--hourx-client-size-label);
  font-weight: 600;
  background: rgba(255, 255, 255, 0.12);
}
.client-order-detail__status.is-success {
  background: #dff7e8;
  color: #128340;
}
.client-order-detail__status.is-warning {
  background: #fff0c7;
  color: #a65b00;
}
.client-order-detail__status.is-muted {
  background: #e8edf3;
  color: #526174;
}
.client-order-detail__status.is-danger {
  background: #fee2e2;
  color: #b91c1c;
}
.client-order-detail__progress-panel {
  display: grid;
  gap: 18px;
  margin-top: 24px;
  padding: 24px;
  border: 1px solid var(--hourx-client-border);
  border-radius: 16px;
  background: #fff;
}
.client-order-detail__progress {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}
.client-order-detail__progress.has-service-stages {
  grid-template-columns: repeat(5, minmax(0, 1fr));
}
.client-order-detail__progress div {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  text-align: center;
}
.client-order-detail__progress div:not(:last-child)::after {
  position: absolute;
  top: 16px;
  inset-inline-start: calc(50% + 22px);
  inset-inline-end: calc(-50% + 22px);
  height: 2px;
  background: #e2e8f0;
  content: "";
  z-index: 0;
}
.client-order-detail__progress-icon {
  width: 32px;
  height: 32px;
  display: grid;
  place-items: center;
  position: relative;
  z-index: 1;
}
.client-order-detail__progress i {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: #edf1f5;
  font-style: normal;
  color: #94a3b8;
  font-size: 13px;
  font-weight: 800;
}
.client-order-detail__progress-label {
  color: var(--hourx-client-muted);
  font-size: var(--hourx-client-size-action);
  font-weight: 600;
}
.client-order-detail__progress-time {
  color: var(--hourx-client-muted);
  font-size: 0.75rem;
  line-height: 1.3;
  overflow-wrap: anywhere;
}
.client-order-detail__progress .is-active {
  color: #1769c2;
}
.client-order-detail__progress .is-active i {
  background: var(--hourx-client-text);
  color: #fff;
}
.client-order-detail__progress .is-active .client-order-detail__progress-label {
  color: var(--hourx-client-text);
}
.client-order-detail__progress .is-active:not([aria-current="step"]):not(:last-child)::after {
  background: var(--hourx-client-accent);
}
.client-order-detail__status-box {
  margin: 0;
  padding: 16px 18px;
  border: 1px solid #bdd9f8;
  border-radius: 16px;
  display: flex;
  align-items: flex-start;
  gap: 12px;
  background: #eff7ff;
  color: #12589f;
}
.client-order-detail__status-box > span {
  width: 26px;
  height: 26px;
  flex: 0 0 auto;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: #1769c2;
  color: #fff;
  font-size: 12px;
  font-weight: 900;
}
.client-order-detail__status-box strong {
  display: block;
  font-size: 14px;
}
.client-order-detail__status-box p {
  margin: 4px 0 0;
  color: #4d6d8d;
  font-size: 12px;
  line-height: 1.5;
}
.client-order-detail__status-box.is-success {
  border-color: #b8e7ca;
  background: #effbf4;
  color: #128340;
}
.client-order-detail__status-box.is-success > span {
  background: #128340;
}
.client-order-detail__status-box.is-success p {
  color: #41765a;
}
.client-order-detail__status-box.is-warning {
  border-color: #f2d793;
  background: #fff9e8;
  color: #995800;
}
.client-order-detail__status-box.is-warning > span {
  background: #c27800;
}
.client-order-detail__status-box.is-warning p {
  color: #795d2a;
}
.client-order-detail__status-box.is-muted {
  border-color: #dce3eb;
  background: #f5f7fa;
  color: #526174;
}
.client-order-detail__status-box.is-muted > span {
  background: #64748b;
}
.client-order-detail__status-box.is-muted p {
  color: #64748b;
}
.client-order-detail__status-box.is-danger {
  border-color: #fecaca;
  background: #fff4f4;
  color: #b91c1c;
}
.client-order-detail__status-box.is-danger > span {
  background: #dc2626;
}
.client-order-detail__status-box.is-danger p {
  color: #8f3a3a;
}
.client-order-detail__grid {
  display: grid;
  grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr);
  gap: 24px;
  margin-top: 24px;
  align-items: start;
}
.client-order-detail__column {
  display: grid;
  gap: 24px;
  min-width: 0;
}
.client-order-detail--mobile .client-order-detail__grid,
.client-order-detail--mobile .client-order-detail__column {
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
}
.client-order-detail__panel {
  min-width: 0;
  padding: 24px;
  border: 1px solid var(--hourx-client-border);
  border-radius: 16px;
  background: #fff;
}
.client-order-detail__section-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-bottom: 14px;
  border-bottom: 1px solid #edf1f5;
  color: var(--hourx-client-text);
  font-size: 1.0625rem;
  font-weight: 600;
}
.client-order-detail__section-title strong {
  color: #1769c2;
}
.client-order-detail__section-title.client-order-detail__visits-header {
  display: block;
  padding-bottom: 0;
  border-bottom: 0;
}
.client-order-detail__visits-header h2 {
  margin: 0 0 5px;
  font: 700 var(--hourx-client-size-card)/1.3 var(--hourx-client-heading-font);
}
.client-order-detail__included-validity {
  display: inline-flex;
  width: fit-content;
  max-width: 100%;
  margin: 12px 0 0;
  padding: 6px 10px;
  border: 1px solid #e4c48a;
  border-radius: 8px;
  background: #fff1d6;
  color: #8a4b12;
  font-size: 0.95rem;
  font-weight: 800;
  line-height: 1.3;
  overflow-wrap: anywhere;
}
.client-order-detail__included-services {
  display: grid;
  gap: 10px;
  margin: 12px 0 0;
  padding: 0;
  list-style: none;
}
.client-order-detail__included-services li {
  display: grid;
  gap: 2px;
  overflow-wrap: anywhere;
}
.client-order-detail__included-services span {
  color: var(--hourx-client-muted);
  font-size: 0.8125rem;
}
.client-order-detail__visit-count {
  margin: 0;
  color: var(--hourx-client-muted);
  font-size: 0.875rem;
  font-weight: 500;
  line-height: 1.45;
}
.client-order-detail__visit-progress {
  display: grid;
  gap: 18px;
  margin-top: 16px;
}
.client-order-detail__visit-track {
  position: relative;
  display: grid;
  grid-template-columns: repeat(var(--visit-count), minmax(4.625rem, 1fr));
  align-items: start;
  margin: 0;
  padding: 1px 0 6px;
  overflow-x: auto;
  list-style: none;
}
.client-order-detail__visit-step {
  position: relative;
  display: grid;
  justify-items: center;
  gap: 3px;
  min-width: 0;
  padding: 0 3px;
  text-align: center;
}
.client-order-detail__visit-step:not(:last-child)::before {
  position: absolute;
  top: calc(1rem - 1px);
  left: 50%;
  width: 100%;
  height: 2px;
  background: #dce2e8;
  content: "";
}
.client-order-detail__visit-step.is-completed:not(:last-child)::before {
  background: #18815d;
}
.client-order-detail__visit-step-marker {
  z-index: 1;
  display: grid;
  place-items: center;
  min-width: 2rem;
  height: 2rem;
  margin-bottom: 3px;
  padding: 0 4px;
  border: 1px solid #c7d0da;
  border-radius: 999px;
  background: #fff;
  color: var(--hourx-client-muted);
  font-size: 0.75rem;
  font-weight: 800;
}
.client-order-detail__visit-step.is-completed .client-order-detail__visit-step-marker {
  border-color: #18815d;
  background: #18815d;
  color: #fff;
}
.client-order-detail__visit-step.is-scheduled .client-order-detail__visit-step-marker {
  border-color: #80a8cc;
  background: #eef4fb;
  color: #245c86;
}
.client-order-detail__visit-step.is-cancelled .client-order-detail__visit-step-marker {
  border-color: #e4b4ae;
  background: #f8e8e6;
  color: #b42318;
}
.client-order-detail__visit-step.is-cancelled small {
  color: #b42318;
}
.client-order-detail__visit-step.is-next .client-order-detail__visit-step-marker {
  border: 2px solid var(--hourx-client-text);
  color: var(--hourx-client-text);
}
.client-order-detail__visit-step strong {
  color: var(--hourx-client-text);
  font-size: 0.8125rem;
}
.client-order-detail__visit-step small {
  color: var(--hourx-client-muted);
  font-size: 0.75rem;
  line-height: 1.35;
  overflow-wrap: anywhere;
}
.client-order-detail__visit-actions {
  display: grid;
  gap: 8px;
}
.client-order-detail__visit-actions:not(:empty) {
  margin-top: 12px;
}
.client-order-detail__book-visit {
  @include schedule.primary-action;
  width: 100%;
  border: 0;
  border-radius: 0.625rem;
  background: var(--hourx-client-text);
  color: #fff;
  font-size: 0.875rem;
  font-weight: 700;
  cursor: pointer;
}
.client-order-detail__book-visit:disabled {
  cursor: default;
  opacity: 0.6;
}
.client-order-detail__book-services {
  display: grid;
  gap: 10px;
  margin: 0 0 18px;
  padding: 0;
  list-style: none;
}
.client-order-detail__book-dialog {
  max-width: 520px;
}
.client-order-detail__book-services li {
  padding: 12px;
  border: 1px solid #e2eaf2;
  border-radius: 12px;
  background: #f8fbfe;
}
.client-order-detail__book-service-heading {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 6px 10px;
  color: #05152b;
  font-size: 13px;
}
.client-order-detail__book-service-heading span,
.client-order-detail__book-services small {
  color: #526176;
  font-size: 12px;
}
.client-order-detail__book-services small {
  display: block;
  margin-top: 5px;
  overflow-wrap: anywhere;
}
.client-order-detail__book-services .client-order-detail__book-lock {
  margin: 8px 0 0;
  padding: 0;
  background: transparent;
  font-size: 12px;
}
.client-order-detail__book-error {
  color: #b42318;
  font-size: 13px;
}
.client-order-detail__book-error button {
  margin-left: 8px;
  border: 0;
  background: transparent;
  color: #1769c2;
  font: inherit;
  cursor: pointer;
}
.client-order-detail__book-address-hint {
  color: #526176;
  font-size: 13px;
  line-height: 1.6;
}
.client-order-detail__book-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 14px;
}
.client-order-detail__book-field span {
  color: #334155;
  font-size: 12px;
  font-weight: 750;
}
.client-order-detail__book-field select,
.client-order-detail__book-field input,
.client-order-detail__reschedule-grid input,
.client-order-detail__reschedule-grid select {
  @include schedule.control;
}
.client-order-detail__book-field select,
.client-order-detail__reschedule-grid select {
  @include schedule.select-indicator;
}
.client-order-detail__native-date::-webkit-date-and-time-value {
  text-align: start;
  min-height: 1.25em;
}
.client-order-detail__book-lock {
  margin: 0 0 14px;
  padding: 10px 12px;
  border-radius: 12px;
  background: #f4f7fb;
  color: #526176;
  font-size: 13px;
  line-height: 1.5;
}
.client-order-detail__book-lock b {
  display: block;
  margin-bottom: 4px;
  color: #05152b;
}
.client-order-detail__service {
  grid-column: 1 / -1;
}
.client-order-detail__fulfillments {
  grid-column: 1 / -1;
}
.client-order-detail__fulfillment-list {
  padding-top: 16px;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.client-order-detail__fulfillment-empty {
  margin: 0;
  padding: 20px 0 2px;
  color: #7b8797;
  font-size: 13px;
}
.client-order-detail__fulfillment-card {
  min-width: 0;
  padding: 16px;
  border: 1px solid #e4eaf1;
  border-radius: 16px;
  background: linear-gradient(145deg, #ffffff, #fbfcfe);
}
.client-order-detail--mobile .client-order-detail__fulfillment-list {
  grid-template-columns: minmax(0, 1fr);
  padding-top: 12px;
}
.client-order-detail--mobile .client-order-detail__fulfillment-card {
  background: #fff;
}
.client-order-detail__fulfillment-card > header {
  display: grid;
  gap: 9px;
}
.client-order-detail__visit-times > div {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 4px 10px;
}
.client-order-detail__visit-times {
  display: grid;
  gap: 4px;
  margin: 8px 0 0;
  color: var(--hourx-client-muted);
  font-size: 0.75rem;
}
.client-order-detail__visit-times dd {
  margin: 0;
}
.client-order-detail__fulfillment-badges {
  min-width: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.client-order-detail__visit-number {
  min-width: 48px;
  min-height: 24px;
  padding: 4px 9px;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: #fbf1df;
  color: #9a6510;
  font-size: 0.6875rem;
  font-weight: 800;
  line-height: 1.35;
}
.client-order-detail__fulfillment-identity {
  min-width: 0;
}
.client-order-detail__visit-includes {
  margin: 4px 0 0;
  color: #1a1a1a;
  font-size: 13px;
  font-weight: 750;
  line-height: 1.4;
}
.client-order-detail__fulfillment-identity h3 {
  margin: 0;
  color: #17263b;
  font-size: 14px;
  line-height: 1.35;
  overflow-wrap: anywhere;
}
.client-order-detail__fulfillment-identity small {
  display: block;
  margin-top: 3px;
  color: var(--hourx-client-muted);
  font-size: 0.6875rem;
  overflow-wrap: anywhere;
}
.client-order-detail__fulfillment-status {
  min-height: 24px;
  max-width: 100%;
  padding: 4px 9px;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  background: #eaf3fd;
  color: #1769c2;
  font-size: 0.6875rem;
  font-weight: 800;
  line-height: 1.35;
  overflow-wrap: anywhere;
}
.client-order-detail__fulfillment-status.is-progress {
  background: #fff4d6;
  color: #a85b00;
}
.client-order-detail__fulfillment-status.is-completed {
  background: #e8f8ef;
  color: #128340;
}
.client-order-detail__fulfillment-status.is-cancelled {
  background: #f1f4f7;
  color: #758293;
}
.client-order-detail__fulfillment-status.is-pending {
  background: #f3f4f6;
  color: #667085;
}
.client-order-detail__fulfillment-facts {
  margin-top: 14px;
  display: grid;
  gap: 9px;
}
.client-order-detail__fulfillment-facts > div {
  min-width: 0;
  display: flex;
  align-items: flex-start;
  gap: 9px;
}
.client-order-detail__fulfillment-facts > div > span {
  width: 25px;
  height: 25px;
  flex: 0 0 auto;
  border-radius: 8px;
  display: grid;
  place-items: center;
  background: #edf5ff;
  color: #1769c2;
  font-size: 11px;
}
.client-order-detail__fulfillment-facts p {
  min-width: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.client-order-detail__fulfillment-facts small {
  color: var(--hourx-client-muted);
  font-size: 0.6875rem;
  font-weight: 700;
}
.client-order-detail__fulfillment-facts strong {
  color: #334155;
  font-size: 12px;
  line-height: 1.45;
  overflow-wrap: anywhere;
}
.client-order-detail__fulfillment-note {
  margin: 12px 0 0;
  padding: 9px 10px;
  border-radius: 9px;
  background: #f7f9fb;
  color: #64748b;
  font-size: 11px;
  line-height: 1.45;
  overflow-wrap: anywhere;
}
.client-order-detail__fulfillment-note b {
  margin-right: 6px;
  color: #475569;
}
.client-order-detail__fulfillment-note.is-cancelled {
  background: #f5f6f8;
  color: #6b7280;
}
.client-order-detail__reschedule-notice {
  margin: 12px 0 0;
  color: #475569;
  font-size: 0.8125rem;
  line-height: 1.5;
}
.client-order-detail__visit-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}
.client-order-detail__visit-actions button {
  min-width: 0;
  min-height: 44px;
  padding: 6px 14px;
  border: 1px solid #d5dee8;
  border-radius: 11px;
  background: #fff;
  color: #1e293b;
  font-weight: 800;
  cursor: pointer;
  overflow-wrap: anywhere;
}
.client-order-detail--mobile .client-order-detail__visit-actions > .client-order-detail__book-visit {
  min-height: 3rem;
  border: 0;
  border-radius: 0.625rem;
  background: var(--hourx-client-text);
  color: #fff;
}
.client-order-detail__visit-actions button.is-danger {
  border-color: #fecaca;
  color: #b91c1c;
}
.client-order-detail__visit-actions button:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}
.client-order-detail__service-main {
  padding-top: 16px;
  display: flex;
  align-items: center;
  gap: 13px;
}
.client-order-detail__service-main > div {
  min-width: 0;
}
.client-order-detail__service-main img {
  width: 110px;
  height: 88px;
  border-radius: 14px;
  object-fit: cover;
  flex: none;
}
.client-order-detail__service-main h2 {
  margin: 0;
  font-size: 20px;
  line-height: 1.3;
  overflow-wrap: anywhere;
}
.client-order-detail__service-main p {
  margin: 5px 0;
  color: #64748b;
  font-size: 13px;
  line-height: 1.55;
}
.client-order-detail__service-description {
  margin: 12px 0 0;
  max-width: 72ch;
  color: #64748b;
  font-size: 13px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}
.client-order-detail__service-description :deep(img) {
  max-width: 100%;
  height: auto;
}
.client-order-detail__service-description :deep(p) {
  margin: 0 0 6px;
}
.client-order-detail__service-description :deep(p:last-child) {
  margin-bottom: 0;
}
.client-order-detail__service-main .client-order-detail__service-variant {
  color: #1769c2;
  font-weight: 800;
}
.client-order-detail__package-items {
  display: grid;
  gap: 8px;
  margin: 12px 0 0;
  padding: 0;
  list-style: none;
  font-size: 13px;
}
.client-order-detail__package-items li {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 4px 12px;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--hourx-client-canvas);
  color: #475569;
  overflow-wrap: anywhere;
}
.client-order-detail__attaches {
  margin-top: 12px;
}
.client-order-detail__attaches b {
  display: block;
  margin: 0 0 8px;
}
.client-order-detail__attaches ul {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.client-order-detail__attaches li {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 12px;
  border-radius: 12px;
  background: #f7f9fc;
}
.client-order-detail__attaches strong {
  color: #05152b;
  font-size: 14px;
}
.client-order-detail__attaches small {
  margin-left: 8px;
  color: #64748b;
  font-size: 12px;
  font-weight: 700;
}
.client-order-detail__attaches small.is-addon {
  color: #8a5a12;
}
.client-order-detail__attaches em {
  display: block;
  margin-top: 2px;
  color: #64748b;
  font-size: 12px;
  font-style: normal;
}
.client-order-detail__attaches dl {
  display: grid;
  gap: 2px;
  margin: 0;
  text-align: end;
}
.client-order-detail__attaches dl div {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
.client-order-detail__attaches dt,
.client-order-detail__attaches dd {
  margin: 0;
  font-size: 12px;
  line-height: 1.45;
}
.client-order-detail__attaches dt {
  color: #8791a1;
  font-weight: 600;
}
.client-order-detail__attaches dd {
  color: #05152b;
  font-weight: 800;
}
.client-order-detail__facts,
.client-order-detail__info-list {
  margin: 0;
}
.client-order-detail__facts > div {
  padding: 13px 0;
  display: flex;
  gap: 12px;
}
.client-order-detail__facts dt {
  width: 30px;
  height: 30px;
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  border-radius: 9px;
  background: #edf5ff;
  color: #1769c2;
}
.client-order-detail__facts dd {
  min-width: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.client-order-detail__facts small,
.client-order-detail__info-list dt {
  color: var(--hourx-client-muted);
  font-size: 0.8125rem;
  font-weight: 400;
}
.client-order-detail__facts strong {
  color: #334155;
  font-size: 13px;
  overflow-wrap: anywhere;
}
.client-order-detail__info-list > div {
  padding: 12px 0;
  display: grid;
  grid-template-columns: 130px minmax(0, 1fr);
  gap: 14px;
  border-bottom: 1px solid #f0f3f6;
}
.client-order-detail__info-list dt {
  overflow-wrap: anywhere;
}
.client-order-detail__info-list > .is-payment-item,
.client-order-detail__info-list > .is-discount {
  grid-template-columns: minmax(0, 1fr) fit-content(48%);
}
.client-order-detail__info-list .is-discount dt {
  text-wrap: balance;
}
.client-order-detail__info-list dd {
  margin: 0;
  color: var(--hourx-client-text);
  font-size: var(--hourx-client-size-action);
  font-weight: 600;
  text-align: end;
  overflow-wrap: anywhere;
}
.client-order-detail__info-list .is-total {
  border-bottom: 0;
}
.client-order-detail__info-list .is-total.has-refund-breakdown {
  border-bottom: 1px solid #f0f3f6;
}
.client-order-detail__info-list > .client-order-detail__price-lines {
  display: block;
  grid-column: 1 / -1;
  padding-bottom: 4px;
}
.client-order-detail__price-lines table,
.client-order-detail__price-lines tbody,
.client-order-detail__price-lines tr,
.client-order-detail__price-lines td {
  display: block;
  width: 100%;
}
.client-order-detail__price-lines thead {
  display: none;
}
.client-order-detail__price-lines table {
  border-collapse: collapse;
  font-size: 13px;
}
.client-order-detail__price-lines tr {
  padding: 8px 0;
  border-bottom: 1px solid #e7edf3;
}
.client-order-detail__price-lines td {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 2px 0;
  border: 0;
  text-align: end;
}
.client-order-detail__price-lines td::before {
  content: attr(data-label);
  color: #6b7a90;
  font-weight: 600;
  text-align: start;
}
.client-order-detail__price-lines td:first-child {
  font-weight: 700;
  text-align: start;
}
.client-order-detail__price-lines td:first-child::before {
  content: none;
}
.client-order-detail__price-lines th {
  color: #6b7a90;
  font-weight: 600;
}
.client-order-detail__price-lines td:last-child {
  color: #0f7a4a;
}
.client-order-detail__info-list .is-discount dd {
  color: #0f7a4a;
}
.client-order-detail__info-list .is-total dt,
.client-order-detail__info-list .is-total dd {
  color: var(--hourx-client-text);
  font-size: var(--hourx-client-size-card);
  font-weight: 700;
}
.client-order-detail__info-list .is-refund-deduction dd {
  color: #a65b00;
  font-weight: 800;
}
.client-order-detail__info-list .is-refund-amount {
  border-bottom: 0;
}
.client-order-detail__info-list .is-refund-amount dt,
.client-order-detail__info-list .is-refund-amount dd {
  color: #087a51;
  font-size: 15px;
  font-weight: 900;
}
.client-order-detail__extras { margin: 18px 0; }
.client-order-detail__actions {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 10px;
}
.client-order-detail__actions button,
.client-order-detail__cart-bar button,
.client-order-detail__state button {
  min-height: 44px;
  padding: 0 18px;
  border-radius: 12px;
  font-size: var(--hourx-client-size-action);
  font-weight: 600;
  cursor: pointer;
}
.client-order-detail__actions .primary {
  border: 0;
  background: var(--hourx-client-accent);
  color: var(--hourx-client-text);
}
.client-order-detail__cart-bar button,
.client-order-detail__state button {
  border: 0;
  background: #05152b;
  color: #fff;
}
.client-order-detail__actions .secondary {
  border: 1px solid rgb(255 255 255 / 24%);
  background: transparent;
  color: #fff;
}
.client-order-detail__actions .danger {
  border: 1px solid #fee2e2;
  background: #fff;
  color: #b42318;
}
.client-order-detail__receipt-link {
  margin-top: 12px;
  padding: 0;
  border: 0;
  background: transparent;
  color: #1769c2;
  font: inherit;
  font-weight: 700;
  text-decoration: underline;
  cursor: pointer;
}
.client-order-detail__receipt-link:disabled {
  cursor: default;
  opacity: 0.6;
}
.client-order-detail__receipt-email {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 12px;
}
.client-order-detail__receipt-email input {
  min-height: 44px;
  padding: 0 12px;
  border: 1px solid var(--hourx-client-border, #d7dee7);
  border-radius: 12px;
  font: inherit;
}
.client-order-detail__receipt-dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 16px;
}
.client-order-detail__receipt-dialog-actions button {
  min-height: 44px;
  padding: 0 18px;
  border-radius: 12px;
  border: 1px solid var(--hourx-client-border, #d7dee7);
  background: #fff;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}
.client-order-detail__receipt-dialog-actions .primary {
  border-color: transparent;
  background: var(--hourx-client-text, #123);
  color: #fff;
}
.client-order-detail__receipt-actions {
  justify-content: stretch;
}
.client-order-detail__receipt-actions button {
  flex: 1 1 8.5rem;
  min-width: 0;
  overflow-wrap: anywhere;
}
.client-order-detail__receipt-actions .primary {
  background: var(--hourx-client-text);
  color: #fff;
}
.client-order-detail__receipt-actions .secondary {
  border: 1px solid var(--hourx-client-border);
  background: #fff;
  color: var(--hourx-client-text);
}
.client-order-detail__cart-bar {
  position: fixed;
  left: 50%;
  bottom: 20px;
  z-index: 20;
  width: min(720px, calc(100% - 32px));
  transform: translateX(-50%);
  padding: 13px 14px;
  border: 1px solid rgba(255, 255, 255, 0.8);
  border-radius: 18px;
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: 12px;
  background: rgba(255, 255, 255, 0.94);
  box-shadow: 0 18px 50px rgba(5, 21, 43, 0.2);
  backdrop-filter: blur(16px);
}
.client-order-detail__cart-bar > span {
  width: 42px;
  height: 42px;
  display: grid;
  place-items: center;
  border-radius: 12px;
  background: #edf5ff;
}
.client-order-detail__cart-bar div {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.client-order-detail__cart-bar strong {
  font-size: 13px;
  overflow-wrap: anywhere;
}
.client-order-detail__cart-bar small {
  color: #7b8797;
  font-size: 11px;
}
.client-order-detail__state {
  min-height: 380px;
  margin-top: 26px;
  border: 1px solid #e1e8f0;
  border-radius: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  background: #fff;
  color: #64748b;
}
.client-order-detail__state--empty {
  flex-direction: column;
  text-align: center;
  padding: 26px;
}
.client-order-detail__state--empty strong {
  color: #05152b;
  font-size: 22px;
}
.client-order-detail__state--empty p {
  margin: 0 0 10px;
  max-width: 480px;
  line-height: 1.65;
}
.client-order-detail__spinner {
  width: 24px;
  height: 24px;
  border: 3px solid #dbe5ef;
  border-top-color: #1769c2;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
.client-order-detail__review-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1000;
  padding: max(1rem, env(safe-area-inset-top)) 1rem max(1rem, env(safe-area-inset-bottom));
  display: grid;
  place-items: center;
  background: rgba(5, 21, 43, 0.62);
  backdrop-filter: blur(4px);
}
.client-order-detail__cancel-visit {
  width: min(360px, 100%);
  padding: 22px 22px 18px;
  border-radius: 22px;
  background: #fff;
  text-align: center;
  box-shadow: 0 28px 80px rgba(5, 21, 43, 0.32);
}
.client-order-detail__cancel-visit > span {
  width: 42px;
  height: 42px;
  margin: 0 auto 14px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: #f8e8e6;
  color: #b42318;
  font-size: 22px;
  font-weight: 750;
}
.client-order-detail__cancel-visit h2 {
  margin: 0 0 10px;
  color: #1a1a1a;
  font-size: 22px;
}
.client-order-detail__cancel-visit p {
  margin: 0;
  color: #6b6b66;
  font-size: 15px;
  line-height: 1.45;
}
.client-order-detail__cancel-visit button {
  width: 100%;
  height: 48px;
  margin-top: 18px;
  border: 0;
  border-radius: 12px;
  background: #b42318;
  color: #fff;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}
.client-order-detail__cancel-visit button.is-quiet {
  margin-top: 10px;
  border: 1px solid #d7d7d2;
  background: #fff;
  color: #1a1a1a;
}
.client-order-detail__review-dialog {
  position: relative;
  width: min(460px, 100%);
  max-height: 100%;
  box-sizing: border-box;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 30px;
  border-radius: 22px;
  background: #fff;
  box-shadow: 0 28px 80px rgba(5, 21, 43, 0.32);
  text-align: center;
}
.client-order-detail__review-close {
  position: absolute;
  inset: 10px 12px auto auto;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: #f1f5f9;
  color: #475569;
  font-size: 24px;
  line-height: 1;
  cursor: pointer;
}
.client-order-detail__review-kicker {
  color: #1769c2;
  font-size: 10px;
  font-weight: 900;
  letter-spacing: 0.2em;
}
.client-order-detail__review-dialog h2 {
  margin: 8px 0 5px;
  color: #05152b;
  font-size: 26px;
}
.client-order-detail__review-dialog > p {
  margin: 0 0 18px;
  color: #64748b;
  font-size: 13px;
}
.client-order-detail__review-stars {
  margin: 5px 0 0;
  display: flex;
  justify-content: center;
  gap: 6px;
}
.client-order-detail__review-stars button {
  padding: 0;
  border: 0;
  background: transparent;
  color: #cbd5e1;
  font-size: 34px;
  cursor: pointer;
}
.client-order-detail__review-stars button.is-active {
  color: #f6b91c;
}
.client-order-detail__review-field-label {
  display: block;
  margin-top: 15px;
  color: #334155;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.04em;
  text-align: start;
  text-transform: uppercase;
}
.client-order-detail__review-rating-label {
  display: block;
  margin-top: 2px;
  color: #64748b;
  font-size: 11px;
  text-align: center;
}
.client-order-detail__review-tag-field {
  text-align: start;
}
.client-order-detail__review-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  margin-top: 8px;
}
.client-order-detail__review-tags button {
  min-height: 30px;
  padding: 5px 10px;
  border: 1px solid #d7e0ea;
  border-radius: 999px;
  background: #fff;
  color: #526176;
  font: inherit;
  font-size: 11px;
  cursor: pointer;
}
.client-order-detail__review-tags button.is-selected {
  border-color: #1769c2;
  background: #eaf3fd;
  color: #1769c2;
  font-weight: 800;
}
.client-order-detail__review-dialog textarea {
  margin-top: 8px;
  width: 100%;
  min-height: 112px;
  padding: 13px;
  border: 1px solid #d7e0ea;
  border-radius: 12px;
  box-sizing: border-box;
  resize: vertical;
  font: inherit;
}
.client-order-detail__review-counter {
  display: block;
  margin-top: 5px;
  color: #94a3b8;
  text-align: end;
}
.client-order-detail__review-dialog .client-order-detail__review-error {
  margin: 8px 0 0;
  color: #dc2626;
  font-size: 12px;
}
.client-order-detail__review-submit {
  width: 100%;
  min-height: 46px;
  margin-top: 16px;
  border: 0;
  border-radius: 12px;
  background: #05152b;
  color: #fff;
  font-weight: 900;
  cursor: pointer;
}
.client-order-detail__review-submit:disabled {
  opacity: 0.6;
  cursor: wait;
}
.client-order-detail__cancel-dialog {
  width: min(620px, 100%);
  max-height: calc(100dvh - 36px);
  overflow-y: auto;
  text-align: start;
}
.client-order-detail__cancel-dialog > h2,
.client-order-detail__cancel-dialog > p,
.client-order-detail__cancel-dialog > .client-order-detail__review-kicker {
  display: block;
  text-align: center;
}
.client-order-detail__cancel-reasons {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 9px;
  margin-bottom: 12px;
}
.client-order-detail__cancel-reasons label {
  min-height: 42px;
  padding: 10px 12px;
  border: 1px solid #e0e7ef;
  border-radius: 12px;
  display: flex;
  align-items: flex-start;
  gap: 8px;
  color: #334155;
  font-size: 13px;
  line-height: 1.4;
  cursor: pointer;
}
.client-order-detail__cancel-reasons input {
  width: auto;
  margin: 2px 0 0;
  accent-color: #1769c2;
}
.client-order-detail__cancel-summary {
  margin-top: 14px;
  padding: 13px 14px;
  border-radius: 12px;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 4px 12px;
  background: #f4f7fb;
}
.client-order-detail__cancel-summary span,
.client-order-detail__cancel-summary strong {
  color: #05152b;
  font-size: 14px;
  font-weight: 900;
}
.client-order-detail__cancel-summary small {
  grid-column: 1 / -1;
  color: #64748b;
  font-size: 11px;
}
.client-order-detail__cancel-policy {
  margin-top: 12px;
  padding: 14px;
  border: 1px solid #dbe5ef;
  border-radius: 12px;
  background: #fbfdff;
  color: #475569;
  font-size: 12px;
  line-height: 1.55;
}
.client-order-detail__cancel-policy > p {
  margin: 0 0 8px;
}
.client-order-detail__cancel-policy-links {
  display: flex;
  align-items: center;
  gap: 7px;
}
.client-order-detail__cancel-policy-links button {
  padding: 0;
  border: 0;
  background: transparent;
  color: #1769c2;
  font: inherit;
  font-weight: 800;
  cursor: pointer;
}
.client-order-detail__cancel-policy > label {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  color: #334155;
}
.client-order-detail__cancel-policy > label input {
  margin-top: 2px;
  accent-color: #1769c2;
}
.client-order-detail__cancel-actions {
  margin-top: 14px;
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}
.client-order-detail__cancel-actions button {
  min-height: 44px;
  padding: 0 17px;
  border: 1px solid #d5dee8;
  border-radius: 11px;
  background: #fff;
  color: #334155;
  font-weight: 900;
  cursor: pointer;
}
.client-order-detail__cancel-actions button.is-danger {
  border-color: #dc2626;
  background: #dc2626;
  color: #fff;
}
.client-order-detail__cancel-actions button:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}
@media (max-width: 720px) {
  .client-order-detail {
    padding: 14px 14px max(24px, env(safe-area-inset-bottom));
  }
  .client-order-detail__hero {
    margin-top: 10px;
    padding: 15px 16px;
    border-radius: 17px;
  }
  .client-order-detail__hero-actions {
    justify-items: start;
  }
  .client-order-detail__progress-panel {
    padding: 14px;
  }
  .client-order-detail__progress div {
    flex-direction: column;
    gap: 6px;
    font-size: 10px;
  }
  .client-order-detail__progress-label {
    font-size: var(--hourx-client-size-label);
  }
  .client-order-detail__progress div:not(:last-child)::after {
    top: 16px;
    inset-inline-start: 58%;
    inset-inline-end: -42%;
  }
  .client-order-detail__grid,
  .client-order-detail__column {
    grid-template-columns: 1fr;
    gap: 12px;
  }
  .client-order-detail__panel {
    padding: 15px;
    border-radius: 17px;
  }
  .client-order-detail__service {
    grid-column: auto;
  }
  .client-order-detail__fulfillments {
    grid-column: auto;
  }
  .client-order-detail__fulfillment-list {
    grid-template-columns: 1fr;
  }
  .client-order-detail__fulfillment-card {
    padding: 13px;
  }
  .client-order-detail__service-main img {
    width: 70px;
    height: 70px;
  }
  .client-order-detail__service-main h2 {
    font-size: 17px;
  }
  .client-order-detail__attaches li {
    flex-direction: column;
    gap: 8px;
  }
  .client-order-detail__attaches dl,
  .client-order-detail__attaches dl div {
    justify-content: flex-start;
    text-align: start;
  }
  .client-order-detail__info-list > div {
    grid-template-columns: 92px minmax(0, 1fr);
    gap: 10px;
  }
  .client-order-detail__actions {
    justify-content: flex-start;
  }
  .client-order-detail__actions button {
    padding: 0 10px;
  }
  .client-order-detail__review-dialog {
    padding: 22px 16px 18px;
  }
  .client-order-detail__cancel-reasons {
    grid-template-columns: 1fr;
  }
  .client-order-detail__cancel-actions {
    display: grid;
    grid-template-columns: 1fr 1fr;
  }
  .client-order-detail__cart-bar {
    position: static;
    width: min(720px, 100%);
    transform: none;
    margin: 16px auto 0;
    grid-template-columns: auto minmax(0, 1fr) auto;
    gap: 8px;
    box-sizing: border-box;
    border: 1px solid var(--hourx-client-border);
    box-shadow: none;
  }
  .client-order-detail__cart-bar small {
    display: none;
  }
  .client-order-detail__cart-bar button {
    min-height: 44px;
    padding: 4px 10px;
    font-size: 11px;
  }
}

/* Reschedule dialog styles */
.client-order-detail__reschedule-dialog {
  width: min(520px, 100%);
  max-height: calc(100dvh - 2rem - env(safe-area-inset-top) - env(safe-area-inset-bottom));
  text-align: start;
}
.client-order-detail__reschedule-dialog > .client-order-detail__review-kicker,
.client-order-detail__reschedule-dialog > h2 {
  display: block;
  padding-inline-end: 46px;
  overflow-wrap: anywhere;
}
.client-order-detail__reschedule-dialog > h2 {
  margin: 8px 0 16px;
  font-size: clamp(1.25rem, 5vw, 1.625rem);
  line-height: 1.2;
}
.client-order-detail__reschedule-summary {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 14px 16px;
  border: 1px solid #dbe8f5;
  border-radius: 14px;
  background: linear-gradient(135deg, #edf5ff 0%, #f9fbfe 100%);
  margin-bottom: 16px;
  overflow-wrap: anywhere;
}
.client-order-detail__reschedule-summary span {
  color: #05152b;
  font-size: 15px;
  font-weight: 800;
}
.client-order-detail__reschedule-summary small {
  color: #64748b;
  font-size: 11px;
}
.client-order-detail__reschedule-summary strong {
  color: #1769c2;
  font-size: 13px;
}
.client-order-detail__reschedule-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: end;
  gap: 12px;
  margin-bottom: 14px;

  @media (max-width: 36rem) {
    grid-template-columns: minmax(0, 1fr);
  }
}
.client-order-detail__reschedule-grid label {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
.client-order-detail__reschedule-grid span {
  color: #334155;
  font-size: 0.8125rem;
  font-weight: 750;
}
.client-order-detail__reschedule-date {
  width: 100% !important;
}
.client-order-detail__reschedule-date :deep(.el-input__wrapper) {
  min-height: 3rem;
  box-sizing: border-box;
  border-radius: 10px;
  box-shadow: 0 0 0 1px #d6e0ea inset;
}
.client-order-detail__reschedule-date :deep(.el-input__wrapper.is-focus) {
  box-shadow:
    0 0 0 1px #1769c2 inset,
    0 0 0 3px rgba(23, 105, 194, 0.1);
}
.client-order-detail__reschedule-note {
  margin: 0 0 16px;
  color: #64748b;
  font-size: 0.75rem;
  line-height: 1.5;
}
.client-order-detail__reschedule-actions {
  display: grid;
  gap: 4px;
  margin-top: 16px;
}
.client-order-detail__reschedule-actions .client-order-detail__review-submit {
  @include schedule.primary-action;
  margin-top: 0;
}
.client-order-detail__reschedule-cancel {
  justify-self: center;
  min-height: 44px;
  padding: 4px 12px;
  border: 0;
  background: transparent;
  color: #526176;
  font-size: 0.8125rem;
  font-weight: 600;
  cursor: pointer;
  text-underline-offset: 3px;
}
.client-order-detail__reschedule-cancel:hover {
  text-decoration: underline;
}
.client-order-detail__reschedule-cancel:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}
</style>
