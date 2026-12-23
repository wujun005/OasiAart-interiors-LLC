import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { compileScript, parse } from '@vue/compiler-sfc';
import ts from 'typescript';
import * as Vue from 'vue';
import { renderToString } from 'vue/server-renderer';

const filename = 'src/modules/client/components/booking-policy-details.vue';
const { descriptor } = parse(readFileSync(new URL('../' + filename, import.meta.url), 'utf8'), { filename });
const script = compileScript(descriptor, { id: 'free-policy', inlineTemplate: true });
const code = ts.transpileModule(script.content, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

const render = async (language, props) => {
  const exports = {};
  runInNewContext(code, {
    exports,
    require(name) {
      if (name === 'vue') return Vue;
      if (name === 'vue-i18n') return { useI18n: () => ({ locale: Vue.ref(language) }) };
      throw new Error('Unexpected dependency ' + name);
    },
  });
  return renderToString(Vue.createSSRApp(exports.default, { agreed: true, showIntro: true, ...props }));
};

for (const [locale, visit, changes] of [
  ['en', 'counts as used', 'Once the service starts'],
  ['zh', '视为已使用', '服务开始后'],
  ['ar', 'تُحتسب مستخدمة', 'بعد بدئها'],
]) {
  test(locale + ' free services and packages retain only relevant policy terms and consent', async () => {
    for (const props of [{}, { packageVisit: true }, { includesPackage: true }]) {
      const html = await render(locale, { ...props, freeBooking: true });
      assert.doesNotMatch(html, /3\.9%|refund|processing fee|退款|手续费|استرداد|رسوم/i);
      assert.match(html, /type="checkbox" checked/);
      assert.match(html, /<button type="button">/);
      assert.equal(html.includes(changes), !props.packageVisit);
      assert.equal(html.includes(visit), Boolean(props.packageVisit || props.includesPackage));
    }
  });

  test(locale + ' paid and mixed carts retain their existing policy and fees', async () => {
    for (const props of [{}, { freeBooking: false, includesPackage: true }]) {
      const html = await render(locale, props);
      assert.match(html, /3\.9%/);
      assert.match(html, /booking-policy-details__rules/);
      assert.equal(html.includes('booking-policy-details__split'), Boolean(props.includesPackage));
    }
  });
}
