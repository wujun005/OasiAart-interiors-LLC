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

export const supportedLocaleExports = {}
runInNewContext(localeModule, { exports: supportedLocaleExports })

export const tabbyUtilsExports = {}
runInNewContext(tabbyUtils, { exports: tabbyUtilsExports, URL })

export const analyticsStub = { trackAddToCart() {}, trackInitiateCheckout() {} }

export function loadTabbyCheckout(route, browser, api = {}, replace = async () => {}, getStoredAuthSnapshot = () => ({ isLoggedIn: true, userInfo: { userId: '20' } })) {
  const exports = {}
  runInNewContext(tabbyModule, {
    exports,
    window: browser,
    require: (name) => {
      if (name === "vue") return Vue
      if (name === "vue-router") return { useRoute: () => route, useRouter: () => ({ replace }) }
      if (name === "@/modules/client/utils/tabby-checkout") return tabbyUtilsExports
      if (name === "@/utils/auth-state") return { getStoredAuthSnapshot }
      if (name === "@/modules/client/api/tabby") return { getTabbyAvailability: async () => ({ available: false }), ...api }
      throw new Error(`Unexpected Tabby checkout dependency: ${name}`)
    },
  })
  return exports
}
