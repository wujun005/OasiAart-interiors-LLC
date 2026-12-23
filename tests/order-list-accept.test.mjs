import assert from 'node:assert/strict'
import test from 'node:test'
import {
  hasUrgentTag,
  orderTagsForDisplay,
  packageVisitLabel,
  parseAcceptStatus,
  parseOrderTags,
  parsePackageTimes,
} from '../src/modules/admin/utils/order-list-accept.ts'

test('accept status and package times keep only valid list values', () => {
  assert.equal(parseAcceptStatus(0), 0)
  assert.equal(parseAcceptStatus('7'), 7)
  assert.equal(parseAcceptStatus(8), null)
  assert.equal(parsePackageTimes(4), 4)
  assert.equal(parsePackageTimes(null), null)
})

test('list tags use API copy and fall back to the old urgent mark only when tags are absent', () => {
  const tags = parseOrderTags([
    { code: 'STARTING_SOON', nameI18n: { zh: '即将开始服务', en: 'Service starting soon' } },
    { code: 'URGENT', nameI18n: { zh: '紧急单', en: 'Urgent order' } },
  ], (map, fallback) => map?.en || fallback)
  assert.deepEqual(tags.map(tag => tag.name), ['Service starting soon', 'Urgent order'])
  assert.equal(hasUrgentTag(tags), true)
  assert.deepEqual(orderTagsForDisplay(tags, true, 'Urgent'), tags)
  assert.deepEqual(orderTagsForDisplay([], true, 'Urgent'), [])
  assert.deepEqual(orderTagsForDisplay(null, true, 'Urgent'), [{ code: 'URGENT', name: 'Urgent' }])
})

test('package visit text shows the current visit when the server returns it', () => {
  const labels = {
    both: (current, total) => `${current}/${total}`,
    totalOnly: (total) => `total ${total}`,
  }
  assert.equal(packageVisitLabel(4, 2, labels), '2/4')
  assert.equal(packageVisitLabel(4, null, labels), 'total 4')
  assert.equal(packageVisitLabel(null, 2, labels), '')
})
