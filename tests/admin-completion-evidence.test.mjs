import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { compileScript, parse } from '@vue/compiler-sfc'
import { renderToString } from 'vue/server-renderer'
import ts from 'typescript'
import * as Vue from 'vue'
import * as completionEvidence from '../src/modules/admin/utils/completion-evidence.ts'

const file = new URL('../src/modules/admin/components/CompletionEvidenceGallery.vue', import.meta.url)
const { descriptor } = parse(readFileSync(file, 'utf8'))
const script = compileScript(descriptor, { id: 'completion-evidence', inlineTemplate: true })
const compiled = ts.transpileModule(script.content, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText
const exports = {}
runInNewContext(compiled, {
  exports,
  require(name) {
    if (name === 'vue') return Vue
    if (name === 'vue-i18n') return { useI18n: () => ({ t: (key) => key.split('.').at(-1) }) }
    if (name === '@/modules/admin/utils/completion-evidence') return completionEvidence
    throw new Error(`Unexpected dependency: ${name}`)
  },
})

const render = (props) => {
  const app = Vue.createSSRApp(exports.default, props)
  app.component('ElImage', {
    inheritAttrs: false,
    setup(_, { attrs }) {
      return () => Vue.h('img', { src: attrs.src, alt: attrs.alt })
    },
  })
  return renderToString(app)
}

test('completion evidence keeps photos and playable videos under their service area', async () => {
  const html = await render({
    groups: [
      {
        area: 'Kitchen',
        photoUrls: ['https://files.test/kitchen.jpg'],
        videoUrls: ['https://files.test/kitchen.mp4'],
      },
      { area: 'Bathroom', photoUrls: ['https://files.test/bathroom.jpg'] },
    ],
    legacyPhotos: ['https://files.test/legacy.jpg'],
  })
  assert.match(html, /Kitchen.*kitchen\.jpg.*<video[^>]*kitchen\.mp4[^>]*controls.*Bathroom.*bathroom\.jpg/)
  assert.doesNotMatch(html, /legacy\.jpg/)
})

test('historical photo-only evidence is preserved when named groups are absent', async () => {
  const html = await render({ legacyPhotos: ['https://files.test/legacy.jpg'] })
  assert.match(html, /legacy\.jpg/)
  assert.doesNotMatch(html, /<video/)
  assert.doesNotMatch(await render({}), /completion-evidence/)
})

test('flat proof displays playable videos and images without area labels or duplicates', async () => {
  const photo = 'https://files.test/flat.jpg'
  const clip = 'https://files.test/flat.mp4'
  const html = await render({
    media: { area: 'Kitchen', photoUrls: [photo], videoUrls: [clip, clip, 'javascript:0'] },
    legacyPhotos: [photo],
  })
  assert.match(html, /<img[^>]*flat\.jpg/)
  assert.match(html, /<video[^>]*flat\.mp4[^>]*controls/)
  assert.equal((html.match(/<video/g) || []).length, 1)
  assert.doesNotMatch(html, /Kitchen|<strong|javascript:/)
})
