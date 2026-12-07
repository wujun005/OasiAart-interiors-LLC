import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { parse } from "@vue/compiler-sfc"

const root = new URL("../", import.meta.url)
const read = (path) => readFileSync(new URL(path, root), "utf8")

for (const file of [
  "src/modules/client/pages/order-list.vue",
  "src/modules/h5/pages/order-list.vue",
]) {
  test(`${file} labels package and regular orders`, () => {
    const source = read(file)
    const { descriptor, errors } = parse(source, { filename: file })

    assert.deepEqual(errors, [])
    assert.match(descriptor.template.content, /item\.orderKindText/)
    assert.match(descriptor.scriptSetup.content, /orderKindText:\s*isPackage\s*\?\s*t\("client\.orderList\.packageOrder"\)\s*:\s*t\("client\.orderList\.regularOrder"\)/)
    assert.match(descriptor.scriptSetup.content, /const statusText = customerOrderStatus\(item, orderStatus, locale\.value\)\?\.label\s*\?\? t\("client\.orderList\.statusUnknown"\)/)
    assert.match(descriptor.scriptSetup.content, /canReschedule: orderStatus === 1 && !isPackage && !serviceHasStarted\(customerOrderServiceProgress\(item\)\)/)
    assert.match(descriptor.template.content, /:allow-reschedule="refundForm\.item\?\.canReschedule"/)
  })
}

test("order type labels are localized", () => {
  const source = read("src/modules/client/locales/index.ts")

  assert.match(source, /packageOrder:\s*'Package order'/)
  assert.match(source, /regularOrder:\s*'One-Time Booking'/)
  assert.match(source, /packageOrder:\s*'套餐订单'/)
  assert.match(source, /regularOrder:\s*'普通订单'/)
})

test("order detail loads the detail endpoint and renders every package fulfilment", () => {
  const api = read("src/modules/client/api/index.ts")
  const detail = read("src/modules/client/components/ClientOrderDetailView.vue")

  assert.match(api, /http\.get\('\/client\/order\/detail'/)
  assert.match(api, /fulfillmentList\?:\s*PackageFulfillmentRecord\[\]/)
  assert.match(detail, /await getClientOrderDetail\(orderNo\)/)
  assert.match(detail, /v-for="visit in packageFulfillmentViews"/)
  assert.match(detail, /visit\.scheduleText/)
  assert.match(detail, /visit\.addressText/)
  assert.match(detail, /visit\.contactText/)
  assert.match(detail, /visit\.cancelTimeText/)
  assert.match(detail, /visit\.completedAtText/)
  assert.doesNotMatch(detail, /supplierId|supplierName|serviceStatusI18n|scheduleStatusI18n/)
  assert.doesNotMatch(detail, /item\.cancelReason/)
  assert.match(api, /http\.post\('\/client\/order\/package\/fulfill'/)
  assert.match(detail, /fulfillPackageOrder/)
  assert.match(detail, /canBookPackageVisit/)
})
