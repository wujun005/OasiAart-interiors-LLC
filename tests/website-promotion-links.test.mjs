import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'

const source = readFileSync(new URL('../src/modules/client/utils/website-promotion.ts', import.meta.url), 'utf8')
const code = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText

for (const mobile of [false, true]) {
  const prefix = mobile ? 'h5-' : ''
  test(`${mobile ? 'H5' : 'PC'} promotion links distinguish the catalog, categories and keyword searches`, async () => {
    const exports = {}
    const destinations = []
    const router = { push: target => destinations.push(structuredClone(target)) }
    const coupons = new Map()
    runInNewContext(code, {
      exports,
      URL,
      window: { location: { pathname: mobile ? '/h5/' : '/' } },
      sessionStorage: { setItem: (key, value) => coupons.set(key, value) },
      require: () => ({}),
    })
    const { openPromotion, openSitePath } = exports
    await openPromotion({ linkType: 2, pageCode: 'services' }, router, mobile)
    await openPromotion({ linkType: 4, categoryId: 25468 }, router, mobile)
    await openSitePath(router, mobile, '/services/search?categoryId=25468')
    await openSitePath(router, mobile, '/services/search?keyword=Massage')
    await openSitePath(router, mobile, '/services/search')
    const coupon = { slot: 3, linkType: 1, couponCode: 'PARTY5' }
    await openPromotion(coupon, router, mobile)
    await openPromotion({ ...coupon, pageCode: '/packages/11' }, router, mobile)
    assert.equal(coupons.get('hourx.pendingCoupon'), 'PARTY5')
    assert.deepEqual(destinations, [
      { name: prefix + 'all-services' },
      { name: prefix + 'service-list', query: { categoryId: '25468' } },
      { name: prefix + 'service-list', query: { categoryId: '25468' } },
      { name: prefix + 'service-search', query: { keyword: 'Massage' } },
      { name: prefix + 'all-services', query: undefined },
      { name: prefix + 'packages' },
      { name: prefix + 'package-detail', params: { id: '11' } },
    ])
  })
}
