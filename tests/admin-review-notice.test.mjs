import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { compileScript, parse } from '@vue/compiler-sfc'
import ts from 'typescript'
import * as Vue from 'vue'

const filename = 'src/modules/admin/pages/review-notice/index.vue'
const { descriptor } = parse(readFileSync(new URL('../' + filename, import.meta.url), 'utf8'), { filename })
const code = ts.transpileModule(compileScript(descriptor, { id: 'review-notices' }).content, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText
const suppliers = '/admin/basic/suppliers'
const quotes = '/admin/basic/quotes'
const onboarding = { kind: 'onboarding', supplierId: 10, bizId: 23 }
const quote = { kind: 'quote', supplierId: 11, spuId: 42, bizId: 24 }

function board(...pages) {
  const granted = Vue.reactive(new Set(['/admin/review-notices', ...pages]))
  const route = Vue.reactive({ query: {} })
  const pushes = []
  const modules = {
    vue: { ...Vue, onMounted() {} },
    'vue-router': {
      useRoute: () => route,
      useRouter: () => ({ push: (target) => pushes.push(structuredClone(target)) }),
    },
    'vue-i18n': { useI18n: () => ({ t: key => key, locale: Vue.ref('zh') }) },
    '@/modules/admin/api/supplierWorkbench': {},
    '@/modules/admin/utils/menuPermission': { hasAdminMenuAccess: path => granted.has(path) },
  }
  const exports = {}
  runInNewContext(code, { exports, require: key => modules[key] })
  const state = exports.default.setup({}, { expose() {} })
  state.pending.value = [onboarding, quote]
  return { state, granted, route, pushes }
}

test('onboarding and quote notices open their own review pages with the supplier and service IDs', () => {
  const { state, pushes } = board(suppliers, quotes)
  state.openReview(onboarding)
  state.openReview(quote)
  state.openReview({ ...quote, spuId: undefined })
  assert.deepEqual(pushes, [
    { path: suppliers, query: { id: '10', tab: 'overview' } },
    { path: quotes, query: { id: '11', view: 'quote', spu: '42', scope: 'services' } },
    { path: quotes, query: { id: '11', scope: 'services' } },
  ])
})

test('review notices alone permit reading the board, with actions gated per destination and checked again on click', () => {
  assert.match(descriptor.template.content, /<el-table-column v-if="showActions"/)
  assert.match(descriptor.template.content, /<button v-if="reviewTarget\(row\)"[^>]*@click="openReview\(row\)"/)
  const { state, granted, route, pushes } = board('/admin', '/admin/basic')
  assert.equal(state.pageItems.value.length, 2)
  assert.equal(state.showActions.value, false)
  granted.add(suppliers)
  assert.equal(state.showActions.value, true)
  assert.ok(state.reviewTarget(onboarding))
  assert.equal(state.reviewTarget(quote), undefined)
  state.openReview(quote)
  granted.delete(suppliers)
  granted.add(quotes)
  assert.ok(state.reviewTarget(quote))
  assert.equal(state.reviewTarget(onboarding), undefined)
  state.openReview(onboarding)
  granted.add(suppliers)
  state.openReview({ kind: 'unknown', supplierId: 10 })
  state.openReview({ kind: 'onboarding', bizId: 10 })
  assert.deepEqual(pushes, [])
  route.query.tab = 'records'
  state.records.value = [onboarding, quote]
  assert.equal(state.showActions.value, false)
})
