import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { runInNewContext } from "node:vm"
import {
  parse,
  compileScript,
  compileStyle,
  compileTemplate,
} from "@vue/compiler-sfc"
import ts from "typescript"
import * as Vue from "vue"
import { baseParse } from "@vue/compiler-dom"
import * as supplierMine from "../src/modules/admin/utils/supplier-mine.ts"
import * as completionEvidence from "../src/modules/admin/utils/completion-evidence.ts"
import * as orderListAccept from "../src/modules/admin/utils/order-list-accept.ts"

// 编译实际订单组件与翻译，只模拟接口边界，不访问真实订单或供应商。
const root = new URL("../", import.meta.url)
const read = (path) => readFileSync(new URL(path, root), "utf8")
const source = read("src/modules/admin/pages/orders/index.vue")
const { descriptor } = parse(source)
const script = compileScript(descriptor, { id: "admin-orders-status-test" })
const transpile = (content) =>
  ts.transpileModule(content, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  }).outputText
const code = transpile(script.content)
const messages = {}
for (const language of ["en", "zh"]) {
  const exports = {}
  runInNewContext(transpile(read(`src/modules/admin/locales/${language}.ts`)), {
    exports,
  })
  messages[language] = exports.default
}
const adminI18n = {}
runInNewContext(transpile(read("src/modules/admin/utils/i18n.ts")), {
  exports: adminI18n,
})
const clone = (value) => JSON.parse(JSON.stringify(value))
const flush = async () => {
  for (let i = 0; i < 12; i++) await Promise.resolve()
  await Vue.nextTick()
}
const renderer = Vue.createRenderer({
  createElement: () => ({}),
  createText: () => ({}),
  createComment: () => ({}),
  insert() {},
  remove() {},
  setText() {},
  setElementText() {},
  patchProp() {},
  parentNode: () => null,
  nextSibling: () => null,
})
const deferred = () => {
  let resolve
  let reject
  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

async function harness(t, options = {}) {
  const calls = {
    pages: [],
    assigns: [],
    queries: [],
    updates: [],
    dispatches: [],
    orderDetails: [],
    details: [],
    statuses: [],
    fulfilmentAvailability: [],
    messages: [],
    windowEvents: [],
  }
  const locale = Vue.ref("en")
  const route = Vue.reactive({ name: options.routeName || "admin-orders", query: options.routeQuery || {} })
  const translate = (key, params = {}) => {
    const value = key
      .split(".")
      .reduce((node, part) => node?.[part], messages[locale.value])
    assert.equal(typeof value, "string", `缺少翻译：${key}`)
    return value.replace(/\{(\w+)\}/g, (_, name) => String(params[name] ?? ""))
  }
  const controls = {
    page: options.page,
    detail: async (id) => ({
      data: {
        supplier: {
          id,
          supplierName: `Supplier ${id}`,
          contactInfo: "Test contact",
        },
      },
    }),
    update: async () => true,
    query: async () => [{ id: 10, supplierName: "Supplier 10" }],
    orderDetail: async (orderId) => ({ data: { orderId, fulfillmentList: [] } }),
    confirm: async () => { throw new Error("未预期的确认框") },
    fulfilmentAvailability: async () => true,
  }
  const api = {
    page: async (payload) => {
      calls.pages.push(clone(payload))
      return controls.page ? controls.page(payload) : { data: { list: [], total: 0 } }
    },
    assignFulfillableSupplier: async (payload) => {
      calls.assigns.push(clone(payload))
      return controls.update(payload)
    },
    fulfillableSuppliers: async () => ({ data: [] }),
    querySuppliers: async (params) => {
      calls.queries.push(clone(params))
      return controls.query(params)
    },
    updateSupplier: async (payload) => {
      calls.updates.push(clone(payload))
      return controls.update(payload)
    },
    dispatchSupplier: async (payload) => { calls.dispatches.push(clone(payload)); return true },
    detail: async (orderId) => { calls.orderDetails.push(orderId); return controls.orderDetail(orderId) },
    updateOrderStatus: async (payload) => {
      calls.statuses.push(clone(payload))
      return true
    },
    updateFulfilmentAvailability: async (payload) => {
      calls.fulfilmentAvailability.push(clone(payload))
      return controls.fulfilmentAvailability(payload)
    },
  }
  const exports = {}
  const window = {
    addEventListener: (type) => calls.windowEvents.push({ type, action: "add" }),
    removeEventListener: (type) =>
      calls.windowEvents.push({ type, action: "remove" }),
  }
  const document = {
    body: { classList: { remove() {} } },
  }
  runInNewContext(code, {
    exports,
    document,
    window,
    require: (name) => {
      if (name === "vue") return Vue
      if (name === "vue-i18n")
        return { useI18n: () => ({ t: translate, locale }) }
      if (name === "vue-router")
        return { useRoute: () => route, useRouter: () => ({
          replace: ({ query }) => { route.query = query },
        }) }
      if (name === "element-plus")
        return {
          ElMessage: Object.fromEntries(
            ["warning", "success", "error", "info"].map((type) => [
              type,
              (message) => calls.messages.push({ type, message }),
            ]),
          ),
          ElMessageBox: {
            confirm: (...args) => controls.confirm(...args),
            alert: async (message) => calls.messages.push({ type: "alert", message }),
          },
        }
      if (name === "@/modules/admin/api/order") return api
      if (name === "@/modules/admin/utils/menuPermission") return {
        canAction: options.canAction ?? (() => true),
        hasAdminMenuAccess: options.hasAdminMenuAccess ?? ((path) => path === "/admin/orders"),
      }
      if (name === "@/modules/admin/api/spu")
        return { page: async () => ({ list: [] }) }
      if (name === "@/modules/admin/api/supplier")
        return {
          detail: async (id) => {
            calls.details.push(id)
            return controls.detail(id)
          },
        }
      if (name === "@/modules/admin/utils/i18n") return adminI18n
      if (name === "@/modules/admin/utils/supplier-mine") return supplierMine
      if (name === "@/modules/admin/utils/completion-evidence") return completionEvidence
      if (name === "@/modules/admin/utils/order-list-accept") return orderListAccept
      if (name === "@/modules/admin/components/CompletionEvidenceGallery.vue") return { default: {} }
      if (name === "@/modules/admin/components/PackageVisitCounts.vue") return { default: {} }
      throw new Error(`未允许的依赖：${name}`)
    },
  })
  const app = renderer.createApp({ ...exports.default, render: () => null })
  const instance = app.mount({})
  t.after(() => app.unmount())
  await flush()
  assert.deepEqual(calls.messages, [])
  const state = instance.$.setupState
  const row = (status, extras = {}) =>
    state.parseOrderRow({
      orderId: 100,
      orderNo: "TEST-100",
      orderStatus: status,
      supplierId: null,
      supplierName: "",
      ...extras,
    })
  return { state, calls, controls, row, locale, translate, route }
}

test("运营可标记及撤销无法安排服务，列表和详情同步显示", async (t) => {
  const { state, calls, controls, row, locale } = await harness(t)
  let status = "arranging"
  controls.orderDetail = async (orderId) => ({
    data: { orderId, orderStatus: 1, bookingFulfilmentStatus: status, canMarkFulfilmentUnavailable: true },
  })
  controls.fulfilmentAvailability = async ({ unavailable }) => {
    status = unavailable ? "unable_to_fulfil" : "arranging"
    return true
  }
  controls.confirm = async (message) => assert.match(message, /TEST-100/)
  state.orders = [row(1)]
  await state.openOrderDetail(state.orders[0])

  await state.handleFulfilmentAvailabilityChange(state.detailRow)
  assert.deepEqual(calls.fulfilmentAvailability, [{ orderId: 100, unavailable: true }])
  assert.equal(state.isFulfilmentUnavailable(state.detailRow), true)
  assert.equal(state.isFulfilmentUnavailable(state.orders[0]), true)

  locale.value = "zh"
  await state.handleFulfilmentAvailabilityChange(state.detailRow)
  assert.deepEqual(calls.fulfilmentAvailability.at(-1), { orderId: 100, unavailable: false })
  assert.equal(state.isFulfilmentUnavailable(state.detailRow), false)
  assert.equal(state.isFulfilmentUnavailable(state.orders[0]), false)
  assert.equal(state.detailRow.orderStatusCode, 1)
  assert.equal(state.fulfilmentAvailabilityOrderId, null)
  assert.deepEqual(calls.statuses, [])
  assert.equal(calls.messages.at(-1).message, "已撤销无法安排标记")
})

test("无法安排服务标记要求权限、订单资格及运营确认", async (t) => {
  let canUpdateStatus = false
  const { state, calls, row } = await harness(t, {
    canAction: (permission) => permission === "btn:/admin/orders:status" && canUpdateStatus,
  })
  const eligible = row(1, { canMarkFulfilmentUnavailable: true })
  assert.equal(state.canChangeFulfilmentAvailability(eligible), false)
  await state.handleFulfilmentAvailabilityChange(eligible)
  canUpdateStatus = true
  const completed = row(2, { canMarkFulfilmentUnavailable: true, bookingFulfilmentStatus: "unable_to_fulfil" })
  assert.equal(state.canChangeFulfilmentAvailability(completed), false)
  assert.equal(state.isFulfilmentUnavailable(completed), false)
  assert.equal(state.canChangeFulfilmentAvailability(eligible), true)
  await state.handleFulfilmentAvailabilityChange(completed)
  await state.handleFulfilmentAvailabilityChange(eligible)
  assert.deepEqual(calls.fulfilmentAvailability, [])
  assert.equal(state.fulfilmentAvailabilityOrderId, null)
})

test("覆盖看板链接在 PC 和 H5 上按迪拜服务日筛选已支付普通订单", async (t) => {
  for (const routeName of ["admin-orders", "admin-orders-h5"]) {
    const { calls, route } = await harness(t, {
      routeName,
      routeQuery: { coverageDispatchDate: "2026-11-15", orderNo: "HX-101" },
    })
    assert.deepEqual(calls.pages, [{
      pageNum: 1, pageSize: 10, orderNo: "HX-101", serviceTimeStart: "2026-11-15", serviceTimeEnd: "2026-11-15",
      orderStatuses: [1], paymentStatuses: [1], rescheduleFilter: "ALL", packageOrder: false,
      sortField: "serviceTime", sortOrder: "ASC",
    }])
    route.query = { coverageDispatchDate: "2026-11-16" }
    await flush()
    assert.equal(calls.pages.at(-1).serviceTimeStart, "2026-11-16")
    assert.equal(calls.pages.at(-1).orderNo, undefined)
  }
})

test("无效的覆盖日期不会改变订单列表的默认筛选", async (t) => {
  const { calls } = await harness(t, { routeQuery: { coverageDispatchDate: "2026-02-31", orderNo: "HX-101" } })
  assert.deepEqual(calls.pages, [{ pageNum: 1, pageSize: 10, rescheduleFilter: "ALL" }])
})

test("客户历史链接在 PC 和 H5 上不限制订单状态，仅打开订单号完全一致的详情", async (t) => {
  for (const routeName of ["admin-orders", "admin-orders-h5"]) {
    const { state, calls } = await harness(t, {
      routeName,
      routeQuery: { customerOrderNo: " 101 " },
      page: async () => ({ data: { list: [
        { orderId: 101, orderNo: "HX-1010" },
        { orderId: 42, orderNo: "101", orderStatus: 0, paymentStatus: 0, packageOrder: true },
      ] } }),
    })
    assert.deepEqual(calls.pages, [{ pageNum: 1, pageSize: 10, orderNo: "101", rescheduleFilter: "ALL" }])
    assert.deepEqual(calls.orderDetails, [42])
    assert.equal(state.detailDrawerVisible, true)
    assert.equal(state.detailRow.orderNo, "101")
    state.detailDrawerVisible = false
    state.closeOrderDetail()
    await state.fetchOrders()
    assert.deepEqual(calls.orderDetails, [42])
  }
})

test("客户历史链接可定位后续页，未命中或缺少订单 ID 时不打开相似订单", async (t) => {
  const { state, calls, route } = await harness(t, {
    routeQuery: { customerOrderNo: "HX_1" },
    page: async ({ pageNum }) => ({ data: {
      total: 11,
      list: pageNum === 1
        ? Array.from({ length: 10 }, (_, i) => ({ orderId: 100 + i, orderNo: "HX_1" + i }))
        : [{ orderId: 91, orderNo: "HX_1" }, { orderNo: "HX_2" }],
    } }),
  })
  assert.deepEqual(calls.pages.map(p => p.pageNum), [1, 2])
  assert.equal(state.query.pageNum, 2)
  assert.deepEqual(calls.orderDetails, [91])
  route.query = { customerOrderNo: "HX_2" }
  await flush()
  assert.equal(state.detailDrawerVisible, false)
  assert.equal(state.query.pageNum, 1)
  assert.deepEqual(calls.orderDetails, [91])
})

test("无订单权限或查询期间权限失效时不打开客户订单", async (t) => {
  let allowed = false
  const pending = deferred()
  const { calls, route } = await harness(t, {
    routeQuery: { customerOrderNo: "HX-1" },
    hasAdminMenuAccess: path => allowed && path === "/admin/orders",
    page: () => pending.promise,
  })
  assert.deepEqual(calls.pages, [])
  allowed = true
  route.query = { customerOrderNo: "HX-2" }
  await flush()
  assert.equal(calls.pages.length, 1)
  allowed = false
  pending.resolve({ list: [{ orderId: 42, orderNo: "HX-2" }] })
  await flush()
  assert.deepEqual(calls.orderDetails, [])
})

test("客户历史的旧请求不会覆盖新订单或手动搜索", async (t) => {
  const old = deferred()
  const { state, calls, route } = await harness(t, {
    routeQuery: { customerOrderNo: "HX-1" },
    page: ({ orderNo }) => orderNo === "HX-1"
      ? old.promise
      : { list: [{ orderId: 42, orderNo: "HX-2" }] },
  })
  route.query = { customerOrderNo: "HX-2" }
  await flush()
  old.resolve({ list: [{ orderId: 41, orderNo: "HX-1" }] })
  await flush()
  assert.equal(state.orders[0].orderNo, "HX-2")
  assert.deepEqual(calls.orderDetails, [42])
  route.query = { customerOrderNo: "HX-1" }
  await Vue.nextTick()
  state.query.orderNo = "HX-2"
  state.handleSearch()
  await flush()
  assert.equal(state.orders[0].orderNo, "HX-2")
  assert.deepEqual(calls.orderDetails, [42])
})

test("业务状态 0—6、字符串与枚举名称均映射正确，仅未付款已取消保持中性", async (t) => {
  const { state, row } = await harness(t)
  const tones = [
    "neutral",
    "action-needed",
    "completed",
    "closed",
    "neutral",
    "closed",
    "neutral",
  ]
  for (const [index, name] of [
    "UNPAID",
    "CONFIRMED",
    "COMPLETED",
    "CANCELLED",
    "REFUNDING",
    "REFUNDED",
    "REFUND_FAILED",
  ].entries()) {
    for (const status of [index, String(index), name]) {
      for (const paymentStatus of index === 3 ? [1, 5] : [0, 1, 5]) {
        assert.equal(
          state.orderRowClassName({ row: row(status, { paymentStatus }) }),
          `order-status--${tones[index]}`,
        )
      }
    }
  }
  for (const status of [3, "3", "CANCELLED"]) {
    assert.equal(
      state.orderRowClassName({ row: row(status, { paymentStatus: 0 }) }),
      "order-status--neutral",
    )
    assert.equal(
      state.orderRowClassName({ row: row(status, { paymentStatus: 1 }) }),
      "order-status--closed",
    )
  }
  assert.equal(state.orderStatusTone(null), "neutral")
  assert.equal(state.orderStatusTone(99), "neutral")
})

test("日期与改期提示不会覆盖订单状态底色", async (t) => {
  const { state, row } = await harness(t)
  const today = new Date()
  const tomorrow = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() + 1,
  )
  const dateText = (date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")} 09:00-11:00`
  for (const date of [today, tomorrow]) {
    for (const status of [0, 1, 2, 3, 5]) {
      const order = row(status, {
        serviceTime: dateText(date),
        rescheduled: true,
        rescheduleRead: false,
      })
      assert.equal(
        state.orderRowClassName({ row: order }),
        `order-status--${state.orderStatusTone(status)} order-row--rescheduled-unread`,
      )
      assert.ok(
        state.formatServiceDayLabel(order.serviceTime).match(/Today|Tomorrow/),
      )
    }
  }
})

test("紧急订单保留状态底色，并带上紧急标记", async (t) => {
  const { state, row } = await harness(t)
  const urgent = row(1, { urgent: true, paymentStatus: 1 })
  assert.equal(urgent.urgent, true)
  assert.equal(
    state.orderRowClassName({ row: urgent }),
    "order-status--action-needed order-row--urgent",
  )
  const plain = row(1, { urgent: false, paymentStatus: 1 })
  assert.equal(plain.urgent, false)
  assert.equal(state.orderRowClassName({ row: plain }), "order-status--action-needed")
  const both = row(1, {
    urgent: true,
    rescheduled: true,
    rescheduleRead: false,
    paymentStatus: 1,
  })
  assert.equal(
    state.orderRowClassName({ row: both }),
    "order-status--action-needed order-row--rescheduled-unread order-row--urgent",
  )
  assert.equal(row(2, { urgent: "true" }).urgent, true)
  assert.equal(row(2, {}).urgent, false)
})

test("图例包含五种状态，中英文随语言切换", async (t) => {
  const { state, locale } = await harness(t)
  assert.deepEqual(
    clone(state.orderStatusLegend.map((item) => item.value)),
    [0, 1, 2, 3, 5],
  )
  assert.deepEqual(clone(state.orderStatusLegend.map((item) => item.label)), [
    "Unpaid",
    "Action Needed",
    "Completed",
    "Cancelled",
    "Refunded",
  ])
  locale.value = "zh"
  assert.deepEqual(clone(state.orderStatusLegend.map((item) => item.label)), [
    "未付款",
    "需处理",
    "已完成",
    "已取消",
    "已退款",
  ])
})

for (const status of [2, 3, 5]) {
  test(`状态 ${status} 无论是否分配供应商均为查看入口，且不调用写接口`, async (t) => {
    const { state, calls, row } = await harness(t)
    for (const supplierId of [null, 10]) {
      const order = row(status, {
        supplierId,
        supplierName: supplierId ? "Stored name" : "",
      })
      assert.equal(
        state.supplierActionKey(order),
        "admin.orders.actions.viewSupplier",
      )
      await state.openAssignDialog(order)
      assert.equal(state.supplierViewVisible, true)
      assert.equal(state.assignDialogVisible, false)
      assert.equal(
        state.supplierViewInfo.supplierName,
        supplierId ? "Supplier 10" : "",
      )
      await state.submitSupplierAssignment()
    }
    assert.deepEqual(calls.details, [10])
    assert.deepEqual(calls.queries, [])
    assert.deepEqual(calls.updates, [])
    assert.deepEqual(calls.assigns, [])
  })
}

test("仅有供应商名称或完全未分配时，无需查询候选供应商", async (t) => {
  const { state, calls, row } = await harness(t)
  await state.openSupplierView(row(2, { supplierName: "Historical supplier" }))
  assert.equal(state.supplierViewInfo.supplierName, "Historical supplier")
  await state.openSupplierView(row(3))
  assert.equal(state.supplierViewInfo.supplierName, "")
  assert.equal(state.supplierViewLoading, false)
  assert.deepEqual(calls.details, [])
})

test("供应商详情失败保留名称并显示错误，重新打开可以恢复", async (t) => {
  const { state, controls, calls, row } = await harness(t)
  controls.detail = async () => {
    throw new Error("模拟详情失败")
  }
  const order = row(5, { supplierId: 10, supplierName: "Stored name" })
  await state.openSupplierView(order)
  assert.equal(state.supplierViewError, "模拟详情失败")
  assert.equal(state.supplierViewInfo.supplierName, "Stored name")
  assert.equal(state.supplierViewLoading, false)
  controls.detail = async () => ({
    supplierName: "Recovered",
    contactInfo: "Recovered contact",
  })
  await state.openSupplierView(order)
  assert.equal(state.supplierViewError, "")
  assert.equal(state.supplierViewInfo.contactInfo, "Recovered contact")
  assert.deepEqual(calls.updates, [])
  assert.deepEqual(calls.assigns, [])
})

test("快速切换供应商时，较旧响应不能覆盖当前查看内容", async (t) => {
  const { state, controls, row } = await harness(t)
  const old = deferred()
  controls.detail = (id) =>
    id === 10 ? old.promise : Promise.resolve({ supplierName: "Current" })
  const loading = state.openSupplierView(row(2, { supplierId: 10 }))
  await state.openSupplierView(row(3, { orderNo: "CURRENT", supplierId: 20 }))
  old.resolve({ supplierName: "Stale" })
  await loading
  assert.equal(state.supplierViewInfo.supplierName, "Current")
  assert.equal(state.supplierViewOrderNo, "CURRENT")
  assert.equal(state.supplierViewLoading, false)
})

test("关闭后返回的详情请求不会写入已关闭的查看状态", async (t) => {
  const { state, controls, row } = await harness(t)
  const pending = deferred()
  controls.detail = () => pending.promise
  const loading = state.openSupplierView(
    row(2, { supplierId: 10, supplierName: "Stored" }),
  )
  state.closeSupplierView()
  pending.reject(new Error("已过期的失败"))
  await loading
  assert.equal(state.supplierViewError, "")
  assert.equal(state.supplierViewLoading, false)
})

test("其他状态保留分配及管理入口，支持分配与解除分配", async (t) => {
  const { state, calls, row } = await harness(t)
  for (const status of [0, 1, 4, 6]) {
    assert.equal(
      state.supplierActionKey(row(status)),
      "admin.orders.actions.assignSupplier",
    )
    assert.equal(
      state.supplierActionKey(row(status, { supplierId: 10 })),
      "admin.orders.actions.assigned",
    )
  }
  await state.openAssignDialog(row(1))
  state.assignForm.supplierId = 10
  await state.submitSupplierAssignment()
  await state.openAssignDialog(row(1, { supplierId: 10 }))
  state.assignForm.supplierId = null
  await state.submitSupplierAssignment()
  assert.deepEqual(calls.assigns, [{ orderId: 100, supplierId: 10, supplierIds: [10] }])
  assert.deepEqual(calls.updates, [{ orderId: 100, supplierIds: [] }])
})

test("批量选择包含只读订单时整体阻止分配，不偷偷跳过订单", async (t) => {
  const { state, calls, row } = await harness(t)
  for (const status of [2, 3, 5]) {
    state.selectedRows = [row(1), row(status, { orderId: 200 })]
    await state.openBulkAssignDialog()
    assert.equal(state.assignDialogVisible, false)
  }
  assert.equal(calls.messages.length, 3)
  assert.deepEqual(calls.queries, [])
  assert.deepEqual(calls.updates, [])
  assert.deepEqual(calls.assigns, [])
})

test("可编辑订单的批量分配保持原有行为", async (t) => {
  const { state, calls, row } = await harness(t)
  state.selectedRows = [row(0), row(1, { orderId: 200 })]
  await state.openBulkAssignDialog()
  state.assignForm.supplierId = 10
  await state.submitSupplierAssignment()
  assert.deepEqual(calls.updates, [])
  assert.deepEqual(calls.assigns, [
    { orderId: 100, supplierId: 10, supplierIds: [10] },
    { orderId: 200, supplierId: 10, supplierIds: [10] },
  ])
})

test("分配弹窗打开后状态改变，单个和批量提交均重新检查", async (t) => {
  const { state, calls, row } = await harness(t)
  const order = row(1)
  state.orders = [order]
  await state.openAssignDialog(order)
  state.orders[0].orderStatusCode = 2
  await state.submitSupplierAssignment()
  assert.deepEqual(calls.updates, [])
  assert.deepEqual(calls.assigns, [])
  state.orders = [row(1)]
  state.selectedRows = state.orders
  await state.openBulkAssignDialog()
  state.orders = [row(5)]
  await state.submitSupplierAssignment()
  assert.deepEqual(calls.updates, [])
  assert.deepEqual(calls.assigns, [])
})

test("接口成功后颜色与供应商入口同步响应订单状态变化", async (t) => {
  const { state, row } = await harness(t)
  const order = row(1, { supplierId: 10 })
  await state.handleOrderStatusChange(order, 2)
  assert.equal(
    state.orderRowClassName({ row: order }),
    "order-status--completed",
  )
  assert.equal(
    state.supplierActionKey(order),
    "admin.orders.actions.viewSupplier",
  )
  await state.handleOrderStatusChange(order, 0)
  assert.equal(state.orderRowClassName({ row: order }), "order-status--neutral")
  assert.equal(state.supplierActionKey(order), "admin.orders.actions.assigned")
})

test("提交期间不能重复分配，失败后仍可重试", async (t) => {
  const { state, calls, controls, row } = await harness(t)
  const pending = deferred()
  controls.update = () => pending.promise
  await state.openAssignDialog(row(1))
  state.assignForm.supplierId = 10
  const submit = state.submitSupplierAssignment()
  await state.submitSupplierAssignment()
  assert.equal(calls.assigns.length, 1)
  pending.reject(new Error("模拟提交失败"))
  await submit
  assert.deepEqual(calls.messages.at(-1), { type: "alert", message: "模拟提交失败" })
  assert.equal(state.assignDialogVisible, true)
  assert.equal(state.assignSubmitting, false)
  controls.update = async () => true
  await state.submitSupplierAssignment()
  assert.equal(calls.assigns.length, 2)
  assert.equal(state.assignDialogVisible, false)
})

for (const routeName of ["admin-orders", "admin-orders-h5"]) {
  test(`${routeName} 套餐存在多个履约仍将一个供应商分配给整单`, async (t) => {
    const { state, calls, row } = await harness(t, { routeName })
    const order = row(1, { packageOrder: true, orderType: 2, fulfillmentList: [
      { id: 41, spuId: 12, serviceStatus: 0 }, { id: 42, spuId: 13, serviceStatus: 0 },
    ] })
    assert.equal(order.fulfillments.length, 2)
    await state.openAssignDialog(order)
    state.assignForm.supplierId = "10"
    await state.submitSupplierAssignment()
    assert.deepEqual(calls.assigns, [{ orderId: 100, supplierId: 10, supplierIds: [10] }])
    assert.deepEqual(calls.updates, [])
    assert.deepEqual(calls.dispatches, [])
    assert.deepEqual(calls.orderDetails, [])
    assert.equal(Object.hasOwn(calls.assigns[0], "fulfillmentId"), false)
  })
}

test("PC和H5分配弹窗都只显示单供应商选择，不显示履约选择", () => {
  const ast = baseParse(descriptor.template.content)
  const nodes = (node) => [node, ...(node.children || []).flatMap(nodes)]
  const dialogs = nodes(ast).filter((node) => ["el-dialog", "el-drawer"].includes(node.tag)
    && node.props?.some((prop) => prop.type === 7 && prop.name === "model" && prop.exp?.content === "assignDialogVisible"))
  assert.equal(dialogs.length, 2)
  for (const dialog of dialogs) {
    const selectors = nodes(dialog).filter((node) => node.tag === "el-select")
    assert.equal(selectors.length, 1)
    assert.ok(selectors[0].props.some((prop) => prop.type === 7 && prop.name === "model" && prop.exp?.content === "assignForm.supplierId"))
    assert.equal(selectors[0].props.some((prop) => prop.name === "multiple"), false)
    assert.doesNotMatch(dialog.loc.source, /assignForm\.fulfillmentId|assignVisitPlaceholder|needsVisitChoice/)
  }
})

test("非法供应商ID不会提交，空字符串明确解除整单分配", async (t) => {
  const { state, calls, row } = await harness(t)
  await state.openAssignDialog(row(1, { supplierId: 10 }))
  for (const supplierId of [0, -1, 1.5, "NaN", "Infinity", "bad", "9007199254740992", [], [10], {}, true, false]) {
    state.assignForm.supplierId = supplierId
    await state.submitSupplierAssignment()
    assert.deepEqual(calls.updates, [])
    assert.deepEqual(calls.assigns, [])
    assert.equal(state.assignDialogVisible, true)
  }
  state.assignForm.supplierId = ""
  await state.submitSupplierAssignment()
  assert.deepEqual(calls.updates, [{ orderId: 100, supplierIds: [] }])
  assert.deepEqual(calls.dispatches, [])
})

test("新订单弹窗与最新候选搜索不会被旧供应商详情或旧搜索覆盖", async (t) => {
  const { state, controls, row } = await harness(t)
  const oldDetail = deferred()
  controls.detail = (id) => id === 10 ? oldDetail.promise : Promise.resolve({
    data: { supplier: { id, supplierName: "Current supplier", contactInfo: "Current contact" } },
  })
  const first = state.openAssignDialog(row(1, { supplierId: 10, supplierName: "Old supplier" }))
  await flush()
  await state.openAssignDialog(row(1, { orderId: 200, orderNo: "TEST-200", supplierId: 20, supplierName: "Current supplier" }))
  oldDetail.resolve({ data: { supplier: { id: 10, supplierName: "Late old supplier", contactInfo: "Old contact" } } })
  await first
  assert.equal(state.assignForm.orderId, 200)
  assert.equal(state.assignForm.supplierId, 20)
  assert.equal(state.assignSupplierPreview.supplierName, "Current supplier")

  const oldSearch = deferred(), freshSearch = deferred()
  controls.query = ({ nameKeyword }) => nameKeyword === "old" ? oldSearch.promise : freshSearch.promise
  const older = state.loadSupplierOptions("old")
  const newer = state.loadSupplierOptions("fresh")
  freshSearch.resolve([{ id: 40, supplierName: "Fresh result" }])
  await newer
  oldSearch.resolve([{ id: 30, supplierName: "Old result" }])
  await older
  assert.ok(state.supplierOptions.some((supplier) => supplier.id === 40))
  assert.equal(state.supplierOptions.some((supplier) => supplier.id === 30), false)

  const closedSearch = deferred()
  controls.query = () => closedSearch.promise
  const pending = state.loadSupplierOptions("closed")
  state.assignDialogVisible = false
  await flush()
  const closedOptions = clone(state.supplierOptions)
  closedSearch.resolve([{ id: 99, supplierName: "Late hidden result" }])
  await pending
  assert.deepEqual(clone(state.supplierOptions), closedOptions)
})

test("保存整单分配期间不能重入或切换为另一订单和批量弹窗", async (t) => {
  const { state, calls, controls, row } = await harness(t)
  const saving = deferred()
  controls.update = () => saving.promise
  await state.openAssignDialog(row(1))
  state.assignForm.supplierId = 10
  const pending = state.submitSupplierAssignment()
  await flush()
  const queryCount = calls.queries.length
  await state.openAssignDialog(row(1, { orderId: 200, orderNo: "TEST-200" }))
  state.selectedRows = [row(1, { orderId: 300 })]
  await state.openBulkAssignDialog()
  await state.submitSupplierAssignment()
  assert.equal(state.assignForm.orderId, 100)
  assert.equal(state.bulkAssignMode, false)
  assert.equal(calls.queries.length, queryCount)
  assert.deepEqual(calls.assigns, [{ orderId: 100, supplierId: 10, supplierIds: [10] }])
  saving.resolve(true)
  await pending
  assert.equal(state.assignDialogVisible, false)
  assert.equal(state.assignSubmitting, false)
  await state.openAssignDialog(row(1, { orderId: 200, orderNo: "TEST-200" }))
  assert.equal(state.assignDialogVisible, true)
  assert.equal(state.assignForm.orderId, 200)
})

test("历史多供应商不默认选择首家，必须经真实选择事件或明确解除后才能保存", async (t) => {
  const nodes = (node) => [node, ...(node.children || []).flatMap(nodes)]
  const selectors = nodes(baseParse(descriptor.template.content)).filter((node) => node.tag === "el-select"
    && node.props.some((prop) => prop.type === 7 && prop.name === "model" && prop.exp?.content === "assignForm.supplierId"))
  assert.equal(selectors.length, 2)
  for (const [index, routeName] of ["admin-orders-h5", "admin-orders"].entries()) {
    const { state, calls, row, locale, translate } = await harness(t, { routeName })
    const legacy = row(1, { assignedSuppliers: [
      { supplierId: 10, supplierName: "Historical A" }, { supplierId: 20, supplierName: "Current B" },
    ] })
    await state.openAssignDialog(legacy)
    assert.equal(state.assignForm.supplierId, null)
    assert.equal(state.assignRequiresSupplierChoice, true)
    for (const language of ["en", "zh"]) {
      locale.value = language
      await state.submitSupplierAssignment()
      assert.deepEqual(calls.updates, [])
      assert.deepEqual(calls.assigns, [])
      assert.equal(calls.messages.at(-1).message, translate("admin.orders.form.singleSupplierRequired"))
    }
    const template = compileTemplate({ source: selectors[index].loc.source, filename: "assignment-select.vue", id: "legacy-choice" })
    assert.deepEqual(template.errors, [])
    const compiled = {}
    runInNewContext(transpile(template.code), { exports: compiled, require: () => ({ ...Vue, resolveComponent: (name) => name }) })
    const selector = compiled.render(state, [])
    selector.props["onUpdate:modelValue"](20)
    selector.props.onChange(20)
    assert.equal(state.assignRequiresSupplierChoice, false)
    await state.submitSupplierAssignment()
    assert.deepEqual(calls.assigns, [{ orderId: 100, supplierId: 20, supplierIds: [20] }])

    await state.openAssignDialog(legacy)
    state.clearLegacySupplierAssignment()
    assert.equal(state.assignRequiresSupplierChoice, false)
    assert.equal(state.assignForm.supplierId, null)
    await state.submitSupplierAssignment()
    assert.deepEqual(calls.updates.at(-1), { orderId: 100, supplierIds: [] })
    await state.openAssignDialog(row(1, { supplierId: 20, supplierName: "Only supplier" }))
    assert.equal(state.assignForm.supplierId, 20)
    assert.equal(state.assignRequiresSupplierChoice, false)
  }
})

test("分配成功重新读取当前详情，更新未完成履约和员工并保留已完成历史", async (t) => {
  for (const refreshedStaff of [[], [{ id: 9, name: "New B worker", phone: "0502222222", supplierId: 20, fulfillmentId: 42 }]]) {
    const { state, calls, controls, row } = await harness(t)
    const history = { id: 41, seqNo: 1, spuName: "Completed service", serviceStatus: 2,
      supplierName: "Historical A", suppliers: [{ supplierId: 10, supplierName: "Historical A", serviceStatus: 2 }] }
    const oldData = { orderId: 100, orderNo: "TEST-100", orderStatus: 1, supplierId: 10, supplierName: "Historical A",
      assignedSuppliers: [{ supplierId: 10, supplierName: "Historical A" }],
      fulfillmentList: [history, { id: 42, seqNo: 2, spuName: "Upcoming service", serviceStatus: 0,
        supplierName: "Historical A", suppliers: [{ supplierId: 10, supplierName: "Historical A", serviceStatus: 0 }] }],
      assignedStaff: [{ id: 3, name: "Old A worker", phone: "0501111111", supplierId: 10, fulfillmentId: 42 }],
    }
    let response = oldData
    controls.orderDetail = async () => ({ data: clone(response) })
    controls.query = async () => [{ id: 10, supplierName: "Historical A" }, { id: 20, supplierName: "New B" }]
    await state.openOrderDetail(row(1, oldData))
    assert.equal(state.detailRow.assignedStaff[0].name, "Old A worker")
    await state.openAssignDialog(state.detailRow)
    state.assignForm.supplierId = 20
    response = { ...oldData, supplierId: 20, supplierName: "New B",
      assignedSuppliers: [{ supplierId: 20, supplierName: "New B" }], assignedStaff: refreshedStaff,
      fulfillmentList: [history, { id: 42, seqNo: 2, spuName: "Upcoming service", serviceStatus: 0,
        supplierName: "New B", suppliers: [{ supplierId: 20, supplierName: "New B", serviceStatus: 0 }] }],
    }
    await state.submitSupplierAssignment()
    assert.deepEqual(calls.orderDetails, [100, 100])
    assert.equal(state.detailDrawerVisible, true)
    const completed = state.detailRow.fulfillments.find((visit) => visit.id === 41)
    const upcoming = state.detailRow.fulfillments.find((visit) => visit.id === 42)
    assert.equal(state.detailRow.fulfillments.length, 2)
    assert.equal(completed.supplierName, "Historical A")
    assert.equal(completed.completed, true)
    assert.equal(upcoming.supplierName, "New B")
    assert.deepEqual(clone(upcoming.suppliers.map((supplier) => supplier.id)), [20])
    assert.deepEqual(clone(state.detailRow.assignedStaff.map((person) => person.name)), refreshedStaff.map((person) => person.name))
    assert.deepEqual(clone(state.staffForVisit(state.detailRow, upcoming).map((person) => person.name)), refreshedStaff.map((person) => person.name))
  }
})

test("批量分配的当前详情订单失败时不重新加载或改写它的履约和员工", async (t) => {
  const { state, calls, controls, row } = await harness(t)
  const failedOrder = row(1, { supplierId: 10, supplierName: "Existing supplier", fulfillmentList: [
    { id: 41, supplierName: "Existing supplier", serviceStatus: 0 },
  ], assignedStaff: [{ id: 3, name: "Existing worker", phone: "0501111111", fulfillmentId: 41 }] })
  state.detailRow = failedOrder
  state.detailDrawerVisible = true
  state.orders = [failedOrder, row(1, { orderId: 200, orderNo: "TEST-200" })]
  state.selectedRows = state.orders
  controls.update = async ({ orderId }) => {
    if (orderId === 100) throw new Error("Assignment refused")
    return true
  }
  const before = clone(state.detailRow)
  await state.openBulkAssignDialog()
  state.assignForm.supplierId = 20
  await state.submitSupplierAssignment()
  assert.deepEqual(calls.assigns, [{ orderId: 100, supplierId: 20, supplierIds: [20] }, { orderId: 200, supplierId: 20, supplierIds: [20] }])
  assert.deepEqual(calls.orderDetails, [])
  assert.deepEqual(clone(state.detailRow), before)
})

test("模板和样式可编译，查看弹窗无编辑控件，颜色统一覆盖固定列与悬停", () => {
  const template = descriptor.template.content
  const viewDialog = template.slice(
    template.lastIndexOf(
      "<el-dialog",
      template.indexOf('v-model="supplierViewVisible"'),
    ),
    template.indexOf('v-model="assignDialogVisible"'),
  )
  assert.doesNotMatch(
    viewDialog,
    /<el-select|<el-input|submitSupplierAssignment|actions\.save/,
  )
  assert.match(viewDialog, /actions\.close/)
  assert.match(template, /supplierActionKey\(row\)/)
  assert.match(template, /item in orderStatusLegend/)
  const tableStart = template.slice(
    template.indexOf('class="orders-table"'),
    template.indexOf("@selection-change"),
  )
  assert.doesNotMatch(tableStart, /\bstripe\b/)
  const css = descriptor.styles[0].content
  for (const [tone, color] of [
    ["neutral", "#ffffff"],
    ["action-needed", "#e7f6ec"],
    ["completed", "#e8f2ff"],
    ["closed", "#e5e7eb"],
  ]) {
    assert.match(
      css,
      new RegExp(`order-status--${tone}[^}]+--order-status-bg: ${color}`),
    )
  }
  assert.match(
    css,
    /\.orders-table :deep\(\.el-table__body tr > td\.el-table__cell\)\s*\{\s*background-color: var\(--order-status-bg, #ffffff\) !important/,
  )
  assert.doesNotMatch(
    css,
    /tr\.order-row--today|tr\.order-row--tomorrow|background: #fff1f2|background: #ffe4e6/,
  )
  assert.equal(
    compileStyle({
      source: css,
      filename: "orders.vue",
      id: "data-v-orders-test",
      scoped: true,
    }).errors.length,
    0,
  )
  assert.equal(
    compileTemplate({
      source: template,
      filename: "orders.vue",
      id: "orders-test",
      compilerOptions: { bindingMetadata: script.bindings },
    }).errors.length,
    0,
  )
})

test("平台订单详情展示首次支付和每次追加付款流水", async (t) => {
  const { state, locale } = await harness(t)
  locale.value = "zh"
  const parsed = state.parseOrderRow({
    orderId: 806,
    orderNo: "HC1",
    orderStatus: 1,
    paymentStatus: 1,
    payments: [
      {
        paymentType: "INITIAL",
        paymentTypeI18n: { zh: "首次下单", en: "Initial order" },
        paymentGateway: "Stripe",
        paymentMethodDetail: "Visa •••• 4242",
        cardLast4: "4242",
        receiptUrl: "https://pay.example/r1",
        paymentIntentId: "pi_initial",
        paymentStatus: 1,
        amountWithTax: 189,
        amountWithoutTax: 180,
        taxAmount: 9,
        currency: "AED",
        paidTime: "2026-11-08 07:44:45",
        attachItems: [],
      },
      {
        paymentType: "ADDON",
        paymentTypeI18n: { zh: "支付后追加", en: "Added after payment" },
        addonPaymentId: 8,
        paymentGateway: "Stripe",
        paymentIntentId: "pi_addon",
        paymentStatus: 1,
        amountWithTax: "68.25",
        amountWithoutTax: "65.00",
        taxAmount: "3.25",
        currency: "AED",
        paidTime: "2026-11-08 11:00:00",
        attachItems: [
          { name: "标准门把手", nameEn: "Standard Door Handle", quantity: 1, amountWithTax: 68.25 },
        ],
      },
    ],
  })
  assert.equal(parsed.payments.length, 2)
  assert.equal(parsed.payments[0].typeText, "首次下单")
  assert.equal(parsed.payments[0].addon, false)
  assert.equal(parsed.payments[0].amountWithTaxText, "AED 189.00")
  assert.equal(parsed.payments[0].amountWithoutTaxText, "AED 180.00")
  assert.equal(parsed.payments[0].taxAmountText, "AED 9.00")
  assert.equal(parsed.payments[0].statusText, "已支付")
  assert.equal(parsed.payments[0].paymentIntentId, "pi_initial")
  assert.equal(parsed.payments[0].cardLast4, "4242")
  assert.equal(parsed.payments[1].typeText, "支付后追加")
  assert.equal(parsed.payments[1].addonPaymentLabel, "追加付款单 #8")
  assert.equal(parsed.payments[1].amountWithTaxText, "AED 68.25")
  assert.equal(parsed.payments[1].attachItems[0].name, "标准门把手")
  assert.equal(parsed.payments[1].attachItems[0].amountWithTaxText, "AED 68.25")
  const detail = state.normalizeOrderDetail({ orderId: 806, payments: parsed.payments }, parsed)
  assert.equal(detail.payments.length, 2)
  assert.equal(state.parseOrderRow({ orderId: 1, orderStatus: 1 }).payments.length, 0)
  assert.match(descriptor.template.content, /order-detail__payments/)
  assert.match(descriptor.template.content, /openPaymentReceipt/)
})

test("运营列表突出显示已支付加购，在预约时间排序时保留后端通知优先顺序", async (t) => {
  const { state, row, translate } = await harness(t)
  const paidAddon = row(1, {
    orderId: 101,
    serviceTime: "2026-12-07 15:00",
    attentionUnread: true,
    attentionKind: "addon_paid",
    attachItemDetails: [
      { nameEn: "Towels", source: "INITIAL", quantity: 1 },
      { nameEn: "Extra hour", source: "ADDON", addonPaymentId: 7, quantity: 2, amountWithTax: 21 },
    ],
  })
  const rescheduled = row(1, { orderId: 102, serviceTime: "2026-12-06 15:00", rescheduled: true })
  const ordinary = row(1, { orderId: 103, serviceTime: "2026-12-05 15:00" })

  assert.deepEqual(clone(paidAddon.paidAddonDetails), ["Extra hour x 2 · AED 21.00"])
  assert.match(paidAddon.initialAttachDetailsText, /Towels/)
  assert.doesNotMatch(paidAddon.initialAttachDetailsText, /Extra hour/)
  assert.match(paidAddon.attachDetailsText, /#7/)
  assert.equal(state.attentionNoticeLabel({ kind: "addon_paid" }), "New add-on payment")
  assert.equal(translate("admin.orders.table.paidAddons"), "Paid add-ons")
  assert.equal((descriptor.template.content.match(/v-if="row\.paidAddonDetails\.length"/g) || []).length, 2)

  state.query.serviceTimeSort = "SERVICE_TIME_ASC"
  const sorted = state.sortOrdersByServiceTime([ordinary, paidAddon, rescheduled])
  assert.deepEqual(clone(sorted.map((entry) => entry.orderId)), [101, 102, 103])

  state.orders = sorted
  await state.openOrderDetail(paidAddon)
  assert.equal(state.hasUnreadPaidAddon(state.orders[0]), false)
  assert.equal(state.orders[0].paidAddonDetails.length, 1)
})

test("平台订单详情保留每次上门、每家供应商的完工凭证", async (t) => {
  const { state, row } = await harness(t)
  const group = {
    area: "Kitchen",
    photoUrls: ["https://files.test/kitchen.jpg"],
    videoUrls: ["https://files.test/kitchen.mp4"],
  }
  const assigned = { supplierId: 8, supplierName: "Cleaning", completionEvidenceGroups: [group] }
  const ordinaryOrder = row(1, { assignedSuppliers: [assigned] })
  assert.deepEqual(clone(ordinaryOrder.suppliers[0].completionEvidenceGroups), [group])
  assert.equal(state.showVisitCompletionEvidence(ordinaryOrder), false)

  const packageOrder = state.normalizeOrderDetail({
    packageOrder: true,
    fulfillmentList: [
      { id: 41, suppliers: [assigned] },
      { id: 42, completePhotos: ["https://files.test/legacy.jpg"] },
    ],
  }, ordinaryOrder)
  assert.equal(state.showVisitCompletionEvidence(packageOrder), true)
  assert.deepEqual(clone(packageOrder.fulfillments[0].suppliers[0].completionEvidenceGroups), [group])
  assert.deepEqual(clone(packageOrder.fulfillments[1].completePhotos), ["https://files.test/legacy.jpg"])
  assert.equal(state.visitHasCompletionEvidence(packageOrder.fulfillments[0]), true)
  assert.equal(state.visitHasCompletionEvidence(packageOrder.fulfillments[1]), true)
})

test('平台普通订单和套餐履约识别仅含视频的平铺完工凭证', async (t) => {
  const { state, row } = await harness(t)
  const media = { photoUrls: [], videoUrls: ['https://files.test/flat.mp4'] }
  const assigned = { supplierId: 8, supplierName: 'Cleaning', completionEvidenceMedia: media }
  const ordinary = row(1, { assignedSuppliers: [assigned] })
  assert.deepEqual(clone(ordinary.suppliers[0].completionEvidenceMedia), media)
  assert.equal(state.showVisitCompletionEvidence(ordinary), false)

  const pkg = state.normalizeOrderDetail({
    packageOrder: true,
    fulfillmentList: [
      { id: 41, suppliers: [assigned] },
      { id: 42, completionEvidenceMedia: media },
    ],
  }, ordinary)
  assert.deepEqual(clone(pkg.fulfillments[0].suppliers[0].completionEvidenceMedia), media)
  assert.deepEqual(clone(pkg.fulfillments[1].completionEvidenceMedia), media)
  assert.equal(state.visitHasCompletionEvidence(pkg.fulfillments[0]), true)
  assert.equal(state.visitHasCompletionEvidence(pkg.fulfillments[1]), true)
})

test("平台订单详情保留并按履约展示已分配员工的姓名和手机号", async (t) => {
  const { state, row } = await harness(t)
  const parsed = row(1, {
    supplierId: 8,
    supplierName: "测试报价",
    assignedSuppliers: [{ supplierId: 8, supplierName: "测试报价", serviceStatus: 4 }],
    fulfillmentList: [{ id: 41, seqNo: 1, spuName: "基本家庭清洁", supplierName: "测试报价" }],
    assignedStaff: [
      { id: 3, adminUserId: 30, name: "李明", phone: "+971501112233", fulfillmentId: 41, supplierId: 8 },
      { id: 4, name: "", phone: "", fulfillmentId: 41 },
    ],
  })
  assert.equal(parsed.assignedStaff.length, 1)
  const matched = state.staffForVisit(parsed, parsed.fulfillments[0])
  assert.equal(matched.length, 1)
  assert.equal(matched[0].name, "李明")
  assert.equal(matched[0].phone, "+971501112233")
  assert.equal(state.staffSupplierName(parsed, parsed.assignedStaff[0]), "Supplier-测试报价")
  assert.equal(state.staffPhoneHref("+971 50 111 2233"), "tel:+971501112233")
  assert.equal(state.looseAssignedStaff(parsed).length, 0)

  const kept = state.normalizeOrderDetail(
    { orderId: 100, orderNo: "TEST-100", productName: "基本家庭清洁" },
    parsed,
  )
  assert.equal(kept.assignedStaff[0].name, "李明")
  assert.equal(kept.assignedStaff[0].phone, "+971501112233")

  const replaced = state.normalizeOrderDetail(
    {
      orderId: 100,
      assignedStaff: [{ id: 9, name: "王芳", phone: "0500000000", fulfillmentId: 41, supplierId: 8 }],
    },
    parsed,
  )
  assert.equal(replaced.assignedStaff.length, 1)
  assert.equal(replaced.assignedStaff[0].name, "王芳")
  assert.equal(replaced.assignedStaff[0].phone, "0500000000")
})

test("管理供应商弹窗展示已分配员工的姓名和手机号", async (t) => {
  const template = descriptor.template.content
  const h5 = template.slice(
    template.indexOf('class="h5-assign"'),
    template.indexOf('class="h5-assign__footer"'),
  )
  const desktopStart = template.lastIndexOf('v-model="assignDialogVisible"')
  const desktop = template.slice(
    desktopStart,
    template.indexOf("submitSupplierAssignment", desktopStart),
  )
  for (const block of [h5, desktop]) {
    assert.match(block, /assignTarget\.assignedStaff/)
    assert.match(block, /admin\.orders\.detail\.staffName/)
    assert.match(block, /admin\.orders\.detail\.staffPhone/)
    assert.match(block, /staffPhoneHref\(person\.phone\)/)
    assert.match(block, /admin\.orders\.detail\.assignedStaffEmpty/)
  }
  const { state, row } = await harness(t)
  const order = row(1, {
    supplierId: 8,
    supplierName: "测试报价",
    fulfillmentList: [
      { id: 41, seqNo: 1, spuName: "基本家庭清洁" },
      { id: 42, seqNo: 2, spuName: "深度清洁" },
    ],
    assignedStaff: [
      { id: 3, name: "Jenn", phone: "+971584632581", fulfillmentId: 41, supplierId: 8 },
    ],
  })
  await state.openAssignDialog(order)
  assert.equal(state.assignDialogVisible, true)
  assert.equal(state.assignTarget.assignedStaff[0].name, "Jenn")
  assert.equal(state.assignTarget.assignedStaff[0].phone, "+971584632581")
  assert.match(state.assignStaffVisitTitle(state.assignTarget.assignedStaff[0]), /基本家庭清洁|Visit 1/)
  assert.equal(state.assignStaffVisitTitle({ ...state.assignTarget.assignedStaff[0], fulfillmentId: null }), "")
})

test("分配弹窗可选企业并保留当前个人，解除后不能新选个人", async (t) => {
  const template = descriptor.template.content
  const dialogs = [
    template.slice(template.indexOf('class="h5-assign"'), template.indexOf('class="h5-assign__footer"')),
    template.slice(template.lastIndexOf('v-model="assignDialogVisible"')),
  ]
  for (const block of dialogs) {
    assert.match(block, /v-model="assignForm.supplierId"/)
    assert.match(block, /:label="supplierOptionLabel\(item\)"/)
    assert.doesNotMatch(block, /assignSupplierKind/)
    assert.match(block, /visibleSupplierOptions/)
  }
  const { state, controls, row, locale } = await harness(t)
  controls.query = async () => [
    { id: 10, nameI18n: { zh: "企业甲", en: "Company A" }, supplierType: 1 },
    { id: 38, nameI18n: { zh: "个人乙", en: "Person B" }, supplierType: 2 },
    { id: 39, nameI18n: { zh: "个人丙", en: "Person C" }, supplierType: 2 },
  ]
  const order = row(1, {
    supplierId: 38,
    supplierName: "个人乙",
    assignedSuppliers: [{ supplierId: 38, supplierName: "个人乙", supplierType: 2, serviceStatus: 0 }],
  })
  assert.equal(order.suppliers[0].supplierType, 2)
  await state.openAssignDialog(order)
  assert.equal(state.assignForm.supplierId, 38)
  assert.deepEqual(clone(state.visibleSupplierOptions.map((item) => item.id).sort()), [10, 38])
  locale.value = "zh"
  assert.equal(state.assignSupplierPlaceholder, "请选择一个供应商，清空则解除分配")
  assert.equal(state.supplierOptionLabel(order.suppliers[0]), "个人入驻-个人乙")
  state.assignForm.supplierId = null
  await flush()
  assert.equal(state.assignForm.supplierId, null)
  assert.deepEqual(clone(state.visibleSupplierOptions.map((item) => item.id)), [10])
})

test("运营列表保持服务端顺序，详情标已读后回到列表会重新拉取", async (t) => {
  const { state, calls, controls } = await harness(t)
  controls.page = async () => ({
    data: {
      total: 3,
      list: [
        {
          orderId: 1,
          orderNo: "A",
          createdAt: "2026-01-01 00:00:00",
          attentionUnread: true,
          attentionCount: 2,
          attentionKind: "supplier_reject",
          attentionSeq: 3,
        },
        {
          orderId: 2,
          orderNo: "B",
          createdAt: "2026-12-01 00:00:00",
          attentionUnread: false,
          attentionKind: "reschedule",
        },
        {
          orderId: 3,
          orderNo: "C",
          createdAt: "2026-06-01 00:00:00",
          attentionUnread: true,
          attentionCount: 1,
          attentionKind: "refund",
          attentionPhase: "pending",
        },
      ],
    },
  })
  state.query.serviceTimeSort = ""
  await state.fetchOrders()
  assert.deepEqual(state.orders.map((row) => row.orderId), [1, 2, 3])
  assert.equal(state.attentionLabel(state.orders[0]), "Visit 3 · Supplier declined the order")
  assert.equal(state.attentionLabel(state.orders[2]), "Refund in progress")
  assert.equal(state.orders[0].attentionCount, 2)
  assert.equal(state.attentionLabel({ attentionKind: "cancel" }), "Cancelled")
  assert.equal(state.attentionLabel({ attentionKind: "package_rebook", attentionSeq: 2 }), "Visit 2 · Package booked another visit")
  assert.equal(state.attentionLabel({ attentionKind: "refund", attentionPhase: "failed" }), "Refund failed")

  controls.orderDetail = async () => ({
    data: {
      orderId: 1,
      attentionEvents: [
        {
          eventId: 9,
          kind: "supplier_reject",
          seqNo: 3,
          fulfillmentId: 44,
          createdAt: "2026-12-05 10:00:00",
        },
      ],
    },
  })
  const pagesBeforeClose = calls.pages.length
  await state.openOrderDetail(state.orders[0])
  assert.equal(state.detailRow.attentionEvents.length, 1)
  assert.equal(state.detailRow.attentionEvents[0].fulfillmentId, 44)
  assert.equal(state.attentionEventLabel(state.detailRow.attentionEvents[0]), "Visit 3 · Supplier declined the order")
  assert.equal(state.orders[0].attentionUnread, false)
  assert.equal(state.orders[0].attentionCount, 0)
  state.closeOrderDetail()
  await flush()
  assert.equal(calls.pages.length, pagesBeforeClose + 1)
})

test("套餐推荐派单只允许整单改派，不能指定某一次上门", async (t) => {
  const { state, calls, row } = await harness(t)
  const order = row(1, {
    packageOrder: true,
    paymentStatus: 1,
    fulfillmentList: [
      { id: 11, seqNo: 1, serviceStatus: 1, scheduleStatus: 1 },
      { id: 12, seqNo: 2, serviceStatus: 0, scheduleStatus: 1 },
    ],
  })
  await state.openRecommendDialog(order)
  assert.equal(state.recommendFulfillmentId, null)
  assert.equal(state.recommendVisits.length, 0)
  assert.equal(state.recommendPackageOrder, true)
  state.recommendSupplierId = 8
  await state.submitRecommendSupplier()
  assert.deepEqual(calls.assigns, [{ orderId: 100, supplierId: 8 }])

  await state.openRecommendDialog(row(1, {
    packageOrder: true, paymentStatus: 1,
    fulfillmentList: [{ id: 12, seqNo: 2, serviceStatus: 0, scheduleStatus: 1 }],
  }))
  assert.equal(state.recommendFulfillmentId, null)
  state.recommendSupplierId = 8
  state.recommendFulfillmentId = 12 // 即使上个弹窗有残留值，也不能按单次派套餐。
  await state.submitRecommendSupplier()
  assert.equal(calls.assigns.length, 2)
  assert.deepEqual(calls.assigns.at(-1), { orderId: 100, supplierId: 8 })
})

test("普通订单按上门派单，结案后不能从旧弹窗改派", async (t) => {
  const { state, calls, row } = await harness(t)
  const order = row(1, {
    paymentStatus: 1,
    fulfillmentList: [{ id: 12, seqNo: 1, serviceStatus: 0, scheduleStatus: 1 }],
  })
  await state.openRecommendDialog(order)
  assert.equal(state.recommendFulfillmentId, 12)
  state.recommendSupplierId = 8
  await state.submitRecommendSupplier()
  assert.deepEqual(calls.assigns.at(-1), { orderId: 100, supplierId: 8, fulfillmentId: 12 })
  for (const status of [2, 3, 4, 5]) {
    assert.equal(state.canRecommendSupplier(row(status, { paymentStatus: 1 })), false)
  }
  await state.openRecommendDialog(order)
  state.recommendSupplierId = 9
  state.orders = [row(2, { paymentStatus: 1 })]
  await state.submitRecommendSupplier()
  assert.equal(calls.assigns.length, 1)
})

test("套餐结案时单独展示服务端取消次数，组合套餐不累加子项，也不重算剩余次数", async (t) => {
  const { state, row, locale, translate } = await harness(t)
  const service = { completedTimes: 2, inProgressTimes: 0, cancelledTimes: 1 }
  const packageView = { visitNumber: 3, remainingTimes: 0, cancelledTimes: 1, packageItems: [
    { ...service, id: 2, spuNameI18n: { en: "Cleaning", zh: "清洁" } },
    { ...service, id: 3, spuNameI18n: { en: "Massage", zh: "按摩" } },
  ] }
  const detail = state.normalizeOrderDetail({ orderId: 100, orderStatus: 2, packageView }, row(1, { packageOrder: true }))
  assert.equal(detail.orderStatusCode, 2)
  assert.equal(detail.packageOrder, true)
  const filename = "src/modules/admin/components/PackageVisitCounts.vue"
  const component = parse(read(filename), { filename }).descriptor
  const compiled = compileScript(component, { id: "visit-counts" })
  assert.deepEqual(compileTemplate({ source: component.template.content, filename, id: "visit-counts",
    compilerOptions: { bindingMetadata: compiled.bindings } }).errors, [])
  const exports = {}
  runInNewContext(transpile(compiled.content), { exports, require(name) {
    if (name === "vue") return Vue
    if (name === "vue-i18n") return { useI18n: () => ({ locale, t: translate }) }
    if (name === "@/modules/admin/utils/i18n") return adminI18n
    throw new Error(name)
  } })
  const view = Vue.reactive(detail.packageView)
  const app = renderer.createApp({ ...exports.default, render: () => null }, { view })
  const counts = app.mount({}).$.setupState
  t.after(() => app.unmount())
  const labels = items => clone(items.map(item => [translate(item.key), item.count]))
  assert.deepEqual(labels(counts.summary), [["Total", 3], ["Cancelled", 1], ["Remaining", 0]])
  assert.deepEqual(labels(counts.services[0].counts), [["Completed", 2], ["In progress", 0], ["Cancelled", 1]])
  assert.equal(counts.services[0].name, "Cleaning")
  locale.value = "zh"
  view.remainingTimes = 1
  assert.equal(counts.services[0].name, "清洁")
  assert.deepEqual(labels(counts.summary)[2], ["剩余可约", 1])
  delete view.cancelledTimes
  view.packageItems = [{ completedTimes: 1 }]
  assert.equal(counts.summary.length + counts.services.length, 0)
})

test("供应商结算按整单和每一次履约展示，不把子服务拆成新单价", async (t) => {
  const { state, row } = await harness(t)
  const parsed = row(1, {
    packageOrder: true,
    fulfillmentList: [
      { id: 11, seqNo: 1, spuName: "深度清洁", serviceStatus: 1 },
    ],
    packageView: {
      packageItems: [{ skuId: 7, spuNameI18n: { zh: "深度清洁", en: "Deep clean" } }],
    },
    supplierSettlements: [{
      supplierId: 8,
      supplierName: "Clean Co",
      supplierNo: "S-8",
      supplierType: 1,
      skuAmountWithTax: 90,
      skuAmountWithoutTax: 90,
      skuTaxAmount: 0,
      addonAmountWithTax: 10,
      addonAmountWithoutTax: 10,
      addonTaxAmount: 0,
      totalAmountWithTax: 100,
      totalAmountWithoutTax: 100,
      totalTaxAmount: 0,
      items: [{
        lineType: "sku",
        quoteMode: 1,
        quotePrice: 90,
        quantity: 1,
        amountWithTax: 90,
        amountWithoutTax: 90,
        taxAmount: 0,
        formula: "quotePrice × quantity",
      }, {
        lineType: "attach",
        quoteMode: 4,
        quoteModeI18n: { en: "Per quantity", zh: "按数量" },
        quantity: 2,
        unitRate: 5,
        amountWithTax: 10,
        amountWithoutTax: 10,
        taxAmount: 0,
        formula: "quotePrice × quantity",
      }],
      visits: [
        {
          fulfillmentId: 11,
          seqNo: 1,
          totalTimes: 3,
          skuId: 7,
          skuAmountWithTax: 30,
          skuAmountWithoutTax: 30,
          skuTaxAmount: 0,
          addonAmountWithTax: 3.33,
          addonAmountWithoutTax: 3.33,
          addonTaxAmount: 0,
          amountWithTax: 33.33,
          amountWithoutTax: 33.33,
          taxAmount: 0,
        },
        {
          fulfillmentId: null,
          seqNo: 3,
          totalTimes: 3,
          skuId: 7,
          skuAmountWithTax: 30,
          skuAmountWithoutTax: 30,
          skuTaxAmount: 0,
          addonAmountWithTax: 3.34,
          addonAmountWithoutTax: 3.34,
          addonTaxAmount: 0,
          amountWithTax: 33.34,
          amountWithoutTax: 33.34,
          taxAmount: 0,
        },
      ],
    }],
  })
  const settlement = parsed.supplierSettlements[0]
  assert.equal(settlement.supplierName, "Clean Co")
  assert.match(settlement.supplierMeta, /S-8/)
  assert.equal(settlement.total.withTax, "AED 100.00")
  assert.equal(settlement.items[0].lineLabel, "Service")
  assert.equal(settlement.items[0].quoteModeLabel, "Fixed price")
  assert.equal(settlement.items[0].formula, "quotePrice × quantity")
  assert.equal(settlement.items[1].lineLabel, "Add-on")
  assert.equal(settlement.items[1].quoteModeLabel, "Per quantity")
  assert.equal(settlement.visits.length, 2)
  assert.equal(settlement.visits[0].scheduled, true)
  assert.match(settlement.visits[0].title, /Visit 1 of 3/)
  assert.equal(settlement.visits[0].total.withTax, "AED 33.33")
  assert.equal(settlement.visits[1].scheduled, false)
  assert.equal(settlement.visits[1].total.withTax, "AED 33.34")
  assert.equal(settlement.visits[1].addon.withTax, "AED 3.34")
  assert.match(descriptor.template.content, /settlementUnscheduled/)
  assert.match(descriptor.template.content, /settlement\.visits/)

  const cleared = state.normalizeOrderDetail({ orderId: 100, supplierSettlements: [] }, parsed)
  assert.equal(cleared.supplierSettlements.length, 0)
})

test("订单列表按接单状态筛选，并展示标签和套餐次数", async (t) => {
  const { state, calls, locale } = await harness(t)
  const row = state.parseOrderRow({
    orderId: 88,
    orderNo: "PKG123",
    packageOrder: true,
    acceptStatus: 5,
    acceptStatusI18n: { zh: "供应商已分配，已出发", en: "Assigned and departed" },
    acceptStatusDescI18n: { zh: "CleanPro供应商已分配，已出发", en: "CleanPro assigned and has departed" },
    tags: [
      { code: "SERVICE_TODAY", nameI18n: { zh: "今天需要服务", en: "Service due today" } },
      { code: "URGENT", nameI18n: { zh: "紧急单", en: "Urgent order" } },
    ],
    packageTotalTimes: 4,
    packageCurrentSeq: 2,
    urgent: true,
  })
  locale.value = "zh"
  const zhRow = state.parseOrderRow({
    orderId: 88,
    orderNo: "PKG123",
    packageOrder: true,
    acceptStatus: 5,
    acceptStatusI18n: { zh: "供应商已分配，已出发", en: "Assigned and departed" },
    acceptStatusDescI18n: { zh: "CleanPro供应商已分配，已出发", en: "CleanPro assigned and has departed" },
    tags: [
      { code: "SERVICE_TODAY", nameI18n: { zh: "今天需要服务", en: "Service due today" } },
      { code: "URGENT", nameI18n: { zh: "紧急单", en: "Urgent order" } },
    ],
    packageTotalTimes: 4,
    packageCurrentSeq: 2,
    urgent: false,
  })
  assert.equal(row.acceptStatus, 5)
  assert.equal(row.acceptStatusText, "Assigned and departed")
  assert.equal(row.acceptStatusDesc, "CleanPro assigned and has departed")
  assert.deepEqual(clone(row.tags.map((tag) => tag.code)), ["SERVICE_TODAY", "URGENT"])
  assert.equal(row.packageVisitText, "Visit 2 / 4")
  assert.equal(zhRow.acceptStatusText, "供应商已分配，已出发")
  assert.equal(zhRow.packageVisitText, "第 2 / 4 次")
  assert.match(state.orderRowClassName({ row }), /order-row--urgent/)

  locale.value = "en"
  const totalOnly = state.parseOrderRow({
    orderId: 89, orderNo: "PKG124", packageOrder: true, packageTotalTimes: 4, tags: [],
  })
  assert.equal(totalOnly.packageCurrentSeq, null)
  assert.equal(totalOnly.packageVisitText, "4 visits")
  assert.equal(totalOnly.tags.length, 0)

  state.query.acceptStatuses = [0, 1, 3]
  await state.fetchOrders()
  assert.deepEqual(calls.pages.at(-1).acceptStatuses, [0, 1, 3])
  assert.equal(calls.pages.at(-1).orderStatuses, undefined)
  state.reset()
  await flush()
  assert.deepEqual(clone(state.query.acceptStatuses), [])
})
