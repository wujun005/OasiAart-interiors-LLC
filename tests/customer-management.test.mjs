import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'

function compile(path) {
  const source = readFileSync(new URL('../src/modules/admin/' + path, import.meta.url), 'utf8')
  return ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
}

const apiCode = compile('api/clientUser.ts')
const tagUtils = {}
runInNewContext(compile('pages/client-user/customer-tags.ts'), { exports: tagUtils })
const { prepareCustomerTags } = tagUtils

function customerApi(post) {
  const exports = {}
  runInNewContext(apiCode, {
    exports,
    require(name) {
      assert.equal(name, '@/modules/admin/utils/request')
      return { default: { post } }
    },
  })
  return exports
}

test('customer pages preserve per-customer orders, status translations, redeemed codes and tags', async () => {
  const query = { pageNum: 2, pageSize: 10, name: 'Sam' }
  const list = [
    {
      id: 81, name: 'Sam', couponCodes: ['SAVE10', 'WELCOME'], tags: ['来自小红书'],
      orders: [{ orderNo: '00043', orderStatus: 0, orderStatusI18n: { en: 'Unpaid', zh: '待支付' } }],
    },
    { id: 82, name: 'Sami', orders: [], couponCodes: [], tags: [] },
  ]
  for (const response of [{ list, total: 12 }, { data: { list, total: 12 } }]) {
    const api = customerApi(async (path, body) => {
      assert.equal(path, '/api/platform/customer/page')
      assert.deepEqual(body, query)
      return response
    })
    const page = await api.pageCustomers(query)
    assert.deepEqual(page.list, list)
    assert.equal(page.total, 12)
  }
})

test('saving tags posts the full replacement or an explicit empty list and uses the server result', async () => {
  const calls = []
  const api = customerApi(async (path, body) => {
    calls.push({ path, body: structuredClone(body) })
    return calls.length === 1 ? { data: { userId: 81, tags: ['VIP', 'Referral'] } } : { userId: 81, tags: [] }
  })
  assert.deepEqual(structuredClone(await api.saveCustomerTags(81, ['VIP', ' Referral '])),
    { userId: 81, tags: ['VIP', 'Referral'] })
  assert.deepEqual(structuredClone(await api.saveCustomerTags(81, [])), { userId: 81, tags: [] })
  assert.deepEqual(calls, [
    { path: '/api/platform/customer/tag', body: { userId: 81, tags: ['VIP', ' Referral '] } },
    { path: '/api/platform/customer/tag', body: { userId: 81, tags: [] } },
  ])
})

test('missing, mismatched and malformed tag responses cannot confirm a save', async () => {
  for (const payload of [
    null, { tags: [] }, { userId: 82, tags: [] }, { userId: 81 }, { userId: 81, tags: 'VIP' },
    { userId: 81, tags: [null] }, { userId: 81, tags: ['VIP', '  '] },
  ]) {
    const api = customerApi(async () => ({ data: payload }))
    await assert.rejects(api.saveCustomerTags(81, ['VIP']))
  }
  const failure = new Error('Save failed')
  await assert.rejects(customerApi(async () => { throw failure }).saveCustomerTags(81, []), failure)
})

test('tag editing trims entries, includes an uncommitted draft and preserves the original list', () => {
  const original = Object.freeze(['  VIP ', ' ', '来自小红书'])
  assert.deepEqual(structuredClone(prepareCustomerTags(original, ' Follow up ')),
    { tags: ['VIP', '来自小红书', 'Follow up'] })
  assert.deepEqual(structuredClone(prepareCustomerTags([], '  ')), { tags: [] })
  assert.equal(prepareCustomerTags(original, ' VIP ').error, 'duplicate')
  assert.equal(prepareCustomerTags(['VIP', ' VIP ']).error, 'duplicate')
})

test('tag limits apply after trimming and include the draft on save', () => {
  const tags = Array.from({ length: 19 }, (_, index) => 'Tag ' + index)
  const longest = '标'.repeat(64)
  const result = prepareCustomerTags(tags, ' ' + longest + ' ')
  assert.equal(result.error, undefined)
  assert.deepEqual([...result.tags], [...tags, longest])
  assert.equal(prepareCustomerTags(result.tags, 'Extra').error, 'tooMany')
  assert.equal(prepareCustomerTags(tags, longest + '签').error, 'tooLong')
})
