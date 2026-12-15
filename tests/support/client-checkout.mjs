import { readFileSync } from "node:fs"
import { runInNewContext } from "node:vm"
import ts from "typescript"
import * as Vue from "vue"

function moduleCode(path) {
  const source = readFileSync(new URL(`../../src/modules/client/${path}.ts`, import.meta.url), "utf8")
  return ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
}

const localeModule = moduleCode("locales/supported")
const tabbyModule = moduleCode("composables/useTabbyCheckout")
const tabbyUtils = moduleCode("utils/tabby-checkout")
const packageCartModule = moduleCode("utils/package-cart-appointment")
const packageTimesModule = moduleCode("utils/package-booking-times")
const skuAvailabilityModule = moduleCode("utils/sku-availability")

export const supportedLocaleExports = {}
runInNewContext(localeModule, { exports: supportedLocaleExports })

export const tabbyUtilsExports = {}
runInNewContext(tabbyUtils, { exports: tabbyUtilsExports, URL })

// Two separate test contexts keep the enabled sandbox scenario independent of
// the storefront flag. Never mutate the running app or the shared module.
export function tabbyConfig(enabled) {
  const exports = {}
  runInNewContext(tabbyUtils, { exports, URL })
  exports.TABBY_CHECKOUT_ENABLED = enabled
  return exports
}

export const analyticsStub = { trackAddToCart() {}, trackInitiateCheckout() {} }

export const packageCartFixture = {
  cartItemId: 'package-cart',
  packageId: 12,
  packageSelections: [{ packageItemId: 15, spuId: 7, skuId: 204 }],
};

export const packageCatalogFixture = {
  id: 12,
  items: [
    { packageItemId: 15, spuId: 7, bindType: 1, skuOptions: [{ skuId: 204 }, { skuId: 201 }] },
    { packageItemId: 16, spuId: 8, bindType: 2, skuId: 301 },
  ],
};

export function loadPackageCartAppointment(api, auth = () => ({ isLoggedIn: true, token: 'fixture' })) {
  const exports = {}
  const availability = {}
  const skuAvailability = {}
  runInNewContext(packageTimesModule, { exports: availability, require: () => api })
  runInNewContext(skuAvailabilityModule, { exports: skuAvailability })
  runInNewContext(packageCartModule, { exports, require: (name) => {
    if (name === '@/modules/client/api') return api
    if (name === '@/utils/auth-state') return { getStoredAuthSnapshot: auth }
    if (name === './package-booking-times') return availability
    if (name === './sku-availability') return skuAvailability
    throw new Error(`Unexpected package cart dependency: ${name}`)
  } })
  return exports
}

export function loadTabbyCheckout(route, browser, api = {}, replace = async () => {}, getStoredAuthSnapshot = () => ({ isLoggedIn: true, userInfo: { userId: '20' } }), config = tabbyUtilsExports) {
  const exports = {}
  runInNewContext(tabbyModule, {
    exports,
    window: browser,
    require: (name) => {
      if (name === "vue") return Vue
      if (name === "vue-router") return { useRoute: () => route, useRouter: () => ({ replace }) }
      if (name === "@/modules/client/utils/tabby-checkout") return config
      if (name === "@/utils/auth-state") return { getStoredAuthSnapshot }
      if (name === "@/modules/client/api/tabby") return { getTabbyAvailability: async () => ({ available: false }), ...api }
      throw new Error(`Unexpected Tabby checkout dependency: ${name}`)
    },
  })
  return exports
}
