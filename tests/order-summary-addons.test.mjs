import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { runInNewContext } from "node:vm"
import ts from "typescript"

const load = (path, dependencies = {}) => {
  const source = readFileSync(new URL(`../src/modules/client/${path}.ts`, import.meta.url), "utf8")
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  const exports = {}
  runInNewContext(code, { exports, require: (name) => {
    assert.ok(dependencies[name], `Unexpected dependency ${name}`)
    return dependencies[name]
  } })
  return exports
}
const fulfillment = load("utils/customer-fulfillment")
const exports = load("utils/order-localization", {
  "@/modules/client/locales/supported": load("locales/supported"),
  "@/modules/client/utils/customer-fulfillment": fulfillment,
})

test("list status copy uses service stages and keeps payment and package statuses", () => {
  const booking = { supplierServiceStatus: 1, supplierServiceStatusI18n: { en: "Example Dispatch arrived" } }
  assert.equal(exports.customerOrderStatus(booking, 1, "en").label, "Arrived")
  assert.equal(exports.customerOrderStatus(booking, 2, "en").label, "Service completed")
  assert.equal(exports.customerOrderStatus({ ...booking, paymentStatus: 0 }, 1, "en").label, "Unpaid")
  assert.equal(exports.customerOrderStatus({ ...booking, packageOrder: true }, 1, "en").label, "Package in progress")
  assert.equal(exports.customerOrderStatus({ ...booking, refundInfo: {status: "pending"} }, 1, "en").label, "Refund processing")
  assert.equal(exports.customerOrderStatus(booking, 3, "en").label, "Cancelled")
})

test("package remains in progress until every purchased visit is finished", () => {
  const view = (completed, scheduled = 0) => ({
    packageOrder: true, validUntil: "2099-12-31", redeemTimes: 3,
    packageItems: [{ totalTimes: 3, completedTimes: completed, inProgressTimes: scheduled, remainingTimes: 3 - completed - scheduled }],
  })
  for (const record of [view(1), view(2), view(2, 1)]) {
    assert.equal(exports.customerOrderStatus(record, 1, "en").label, "Package in progress")
    assert.equal(exports.customerOrderStatus({ packageView: record }, 2, "zh-CN").label, "套餐进行中")
  }
  const twoServices = { ...view(3), packageItems: [...view(3).packageItems, { totalTimes: 1, completedTimes: 0, inProgressTimes: 1 }] }
  assert.equal(exports.customerOrderStatus(twoServices, 2, "en").state, "package_active")
  assert.equal(exports.customerOrderStatus(view(3), 1, "zh").label, "套餐已完成")
  assert.equal(exports.customerOrderStatus({ packageOrder: true }, 2, "en").label, "Package completed")
})

test("consumed cancellations close a finished order, while pending services and unused balances stay open", () => {
  const view = {
    packageOrder: true, visitNumber: 3, remainingTimes: 0, canFulfill: false,
    packageItems: [{ completedTimes: 2, totalTimes: 3, remainingTimes: 0, inProgressTimes: 0 }],
    fulfillmentList: [{ scheduleStatus: 2, serviceStatus: 0 }, ...[1, 2].map(() => ({ scheduleStatus: 1, serviceStatus: 2 }))],
  }
  const status = (record, code = 2) => exports.customerOrderStatus({ packageView: record }, code, "en").state
  assert.equal(status(view), "package_completed")
  assert.equal(status({ ...view, validUntil: '2020-12-31' }), "package_completed")
  assert.equal(status({ ...view, fulfillmentList: [] }), "package_completed")
  assert.equal(status({ ...view, remainingTimes: 1 }), "package_active")
  assert.equal(status({ ...view, fulfillmentList: [{ scheduleStatus: 1, serviceStatus: 4 }] }), "package_active")
  assert.equal(status({ ...view, packageItems: [{ inProgressTimes: 1 }] }), "package_active")
  assert.equal(status(view, 1), "package_active")
  assert.equal(status(view, 3), "cancelled")
  assert.equal(status({ ...view, visitNumber: undefined, remainingTimes: undefined }), "package_completed")
})

test("shared balances use the purchase snapshot and the most occupied service without adding services", () => {
  const record = { visitNumber: 6, packageSnapshot: { visitNumber: "3" }, packageItems: [{ occupiedTimes: 1 }, { occupiedTimes: 2 }] }
  const quota = fulfillment.customerPackageQuota(record)
  assert.equal(quota.visitNumber, 3)
  assert.equal(quota.remainingTimes, 1)
  assert.equal(fulfillment.packageHasRemainingVisit(record), true)
  assert.equal(fulfillment.packageHasRemainingVisit({ ...record, remainingTimes: 0 }), false)
  assert.equal(fulfillment.packageHasRemainingVisit({ ...record, occupiedTimes: 3 }), false)
  assert.equal(fulfillment.packageHasRemainingVisit({ packageItems: [{ remainingTimes: 0 }, { remainingTimes: 1 }] }), true)
  assert.match(fulfillment.packageNextVisitHint('zh-CN'), /完成或取消.*扣除一次/)
  assert.match(fulfillment.packageNextVisitHint('en'), /completed or cancelled.*count towards/)
  assert.match(fulfillment.packageNextVisitHint('ar'), /إلغائها.*تُخصم/)
})

test("list summaries keep cancelled counts separate and settle sparse completed or fully cancelled packages", () => {
  const row = { totalTimes: "3", completedTimes: "2", cancelledTimes: "1", inProgressTimes: 0 }
  const pkg = { packageOrder: true, visitNumber: 3, packageItems: [row, row], fulfillmentList: [] }
  const status = (item) => exports.customerOrderStatus({ packageView: item }, 2, "en").state
  const summary = fulfillment.customerPackageUsage(pkg)
  assert.equal(summary.cancelledTimes, 1)
  assert.equal(summary.completedTimes, 2)
  assert.equal(summary.services[0].remainingTimes, 0)
  assert.equal(status(pkg), "package_completed")
  assert.equal(fulfillment.packageHasRemainingVisit(pkg), false)
  const legacy = { ...pkg, visitNumber: null, redeemTimes: 6 }
  assert.equal(fulfillment.customerPackageUsage(legacy).cancelledTimes, 2)
  assert.equal(status(legacy), "package_completed")
  assert.equal(status({ ...pkg, packageItems: [{ ...row, completedTimes: 0, cancelledTimes: 3 }] }), "package_completed")
  assert.equal(status({ ...pkg, packageItems: [], cancelledTimes: 3, validUntil: "2020-12-31" }), "package_completed")
  const incomplete = { ...pkg, packageItems: [{ ...row, completedTimes: 1 }] }
  assert.equal(status(incomplete), "package_active")
  assert.equal(fulfillment.packageHasRemainingVisit(incomplete), true)
  assert.equal(status({ ...incomplete, validUntil: "2020-12-31" }), "package_expired")
  assert.equal(status({ ...pkg, packageItems: [{ ...row, completedTimes: 1, inProgressTimes: 1 }] }), "package_active")
  const returned = { ...pkg, remainingTimes: 1, cancelledTimes: 2 }
  assert.equal(fulfillment.customerPackageUsage(returned).cancelledTimes, 2)
  assert.equal(fulfillment.customerPackageUsage(returned).services[0].remainingTimes, 1)
  assert.equal(fulfillment.packageHasRemainingVisit(returned), true)
})

test("package expiry distinguishes unused visits from booked or finished visits", () => {
  const order = {
    packageOrder: true, validUntil: "2020-12-31", redeemTimes: 3,
    packageItems: [{ totalTimes: 3, completedTimes: 2, inProgressTimes: 0, remainingTimes: 1 }],
  }
  assert.equal(exports.customerOrderStatus(order, 2, "en").label, "Package expired")
  const scheduled = { ...order, fulfillmentList: [{ scheduleStatus: 1, serviceStatus: 0 }] }
  assert.equal(exports.customerOrderStatus(scheduled, 2, "en").label, "Package in progress")
  const cancelledVisit = { ...order, fulfillmentList: [{ scheduleStatus: 2, serviceStatus: 0 }] }
  assert.equal(exports.customerOrderStatus(cancelledVisit, 2, "en").label, "Package expired")
  const provisional = { ...order, fulfillmentList: [{ scheduleStatus: 0, serviceStatus: 0 }],
    packageItems: [{ totalTimes: 3, completedTimes: 2, inProgressTimes: 1, remainingTimes: 0 }] }
  assert.equal(exports.customerOrderStatus(provisional, 1, "en").label, "Package expired")
  assert.equal(exports.customerOrderStatus({ packageOrder: true, validUntil: order.validUntil }, 2, "en").label, "Package expired")
  const completed = { ...order, packageItems: [{ totalTimes: 3, completedTimes: 3, remainingTimes: 0 }] }
  assert.equal(exports.customerOrderStatus(completed, 2, "en").label, "Package completed")
  assert.equal(exports.customerOrderStatus(order, 3, "en").label, "Cancelled")
  assert.equal(exports.customerOrderStatus({ ...order, refundInfo: { status: "succeeded" } }, 2, "en").label, "Refund sent")
  const dubaiMidnight = Date.parse("2026-12-08T00:00:00+04:00")
  assert.equal(fulfillment.customerPackageExpired("2026-12-07", dubaiMidnight - 1), false)
  assert.equal(fulfillment.customerPackageExpired("2026-12-07", dubaiMidnight), true)
})

test("the legacy cancellation code keeps its value and hides supplier wording for all locales", () => {
  const legacy = {
    code: "SERVICE_PROVIDER_CONCERN",
    nameI18n: { en: "Found another provider", zh: "已选择其他服务商", ar: "مقدم خدمة آخر" },
    remarkRequired: false,
  }
  for (const [locale, label] of [
    ["zh-CN", "已另行安排"], ["en", "Made other arrangements"], ["ar-AE", "تم ترتيب الخدمة بطريقة أخرى"],
  ]) {
    const [remote] = exports.customerCancellationReasonOptions([legacy], locale)
    const fallback = exports.customerCancellationReasonOptions([], locale).find(({ value }) => value === legacy.code)
    assert.equal(remote.value, legacy.code)
    assert.equal(remote.label, label)
    assert.equal(fallback.label, label)
  }
})

test("order summary reads priced add-on lines and localized names", () => {
  const lines = exports.readOrderSummaryAttachLines([
    {
      id: "9",
      label: "Fridge cleaning",
      labelI18n: { en: "Fridge cleaning", zh: "冰箱清洁" },
      unitI18n: { en: "visit", zh: "次" },
      quantity: 2,
      amount: 60,
    },
    { label: "", quantity: 1 },
    { attachValueName: "Oven", quantity: 0 },
  ], "zh")

  assert.deepEqual(JSON.parse(JSON.stringify(lines)), [{
    id: "9",
    label: "冰箱清洁 / 次",
    quantity: 2,
    amount: 60,
  }])
})

test("order summary keeps saved order add-ons that have no price", () => {
  const lines = exports.readOrderSummaryAttachLines([
    {
      attachValueId: 4,
      attachValueNameI18n: { en: "Inside cabinets", zh: "柜内清洁" },
      quantity: 1,
    },
  ], "en")

  assert.deepEqual(JSON.parse(JSON.stringify(lines)), [{
    id: "4",
    label: "Inside cabinets",
    quantity: 1,
  }])
  assert.equal("amount" in lines[0], false)
})

test("order add-ons show whether they were bought with the order or after payment", () => {
  const text = exports.formatOrderAddOns([
    {
      attachValueName: "Towels",
      quantity: 1,
      source: "INITIAL",
      sourceI18n: { zh: "首次下单", en: "Initial order" },
    },
    {
      attachValueNameI18n: { zh: "精油", en: "Oil" },
      quantity: 2,
      source: "ADDON",
      sourceI18n: { zh: "支付后追加", en: "Added after payment" },
    },
  ], "zh")

  assert.equal(text, "Towels（首次下单） · 精油 × 2（支付后追加）")
  assert.equal(exports.orderLineSourceLabel({ addedAfterPay: true }, "en"), "Added after payment")
  assert.equal(exports.formatOrderAddOns([{
    attachValueNameI18n: { zh: "额外毛巾", en: "Extra towels" },
    unitI18n: { zh: "套", en: "set" },
    quantity: 2,
    source: "ADDON",
    sourceI18n: { en: "Added after payment" },
    unitPriceWithoutTax: "20.00",
    unitPriceWithTax: "21.00",
    amountWithoutTax: "40.00",
    amountWithTax: "42.00",
    taxAmount: "2.00",
  }], "en"), "Extra towels / set × 2 (Added after payment) · AED 42.00")
  assert.equal(exports.readPurchasedAttachLines([{
    attachValueName: "Extra towels",
    quantity: 2,
    unitPriceWithTax: 21,
    amountWithoutTax: 40,
    amountWithTax: 42,
    taxAmount: 2,
  }], "en")[0].taxAmount, 2)
})
