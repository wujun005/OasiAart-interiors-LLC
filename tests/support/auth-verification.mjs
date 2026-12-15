import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { compileScript, parse } from '@vue/compiler-sfc';
import ts from 'typescript';
import * as Vue from 'vue';
import * as phoneMetadata from 'libphonenumber-js/min';

const root = new URL('../../', import.meta.url);
const source = (file) => readFileSync(new URL(file, root), 'utf8');
const transpile = (content) => ts.transpileModule(content, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const helperCode = transpile(source('src/modules/client/utils/verificationChannel.ts'));
const accountsCode = transpile(source('src/utils/login-account.ts'));
const phoneCode = transpile(source('src/modules/client/utils/auth-phone.ts'));
const emailDomainsCode = transpile(source('src/modules/client/utils/emailDomainSuggestions.ts'));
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
});

export const asLocal = (value) => JSON.parse(JSON.stringify(value));

export function loadAuthPhone(preferences = new Map()) {
  const exports = {};
  runInNewContext(phoneCode, {
    exports,
    require: (name) => name === 'vue' ? Vue : phoneMetadata,
    localStorage: {
      getItem: (key) => preferences.get(key) ?? null,
      setItem: (key, value) => preferences.set(key, value),
    },
  });
  return exports;
}

export function mountAuthPage(t, filename, options = {}) {
  const { descriptor, errors } = parse(source(filename), { filename });
  assert.deepEqual(errors, []);
  const code = transpile(compileScript(descriptor, { id: 'auth-verification' }).content
    .replaceAll('import.meta.url', '"file:///auth-verification.vue"'));
  const exports = {};
  const helper = {};
  const accounts = {};
  const emailDomains = {};
  const failures = [];
  const successes = [];
  const navigation = [];
  const locale = Vue.ref(options.locale || 'en');
  const intervals = new Map();
  let nextInterval = 0;
  runInNewContext(helperCode, { exports: helper });
  runInNewContext(accountsCode, { exports: accounts });
  runInNewContext(emailDomainsCode, { exports: emailDomains });
  const showFail = (message) => failures.push(message);
  const showSuccess = (message) => successes.push(message);
  const dependencies = {
    vue: Vue,
    'vue-i18n': { useI18n: () => ({ t: options.t ?? ((key) => key), locale }) },
    'vue-router': {
      useRoute: () => ({ query: {}, ...options.route }),
      useRouter: () => ({
        options: { history: { state: {} } },
        push: (destination) => navigation.push(asLocal(destination)),
        ...options.router,
      }),
    },
    vant: { showFailToast: showFail, showSuccessToast: showSuccess },
    'element-plus': { ElMessage: { error: showFail, warning: showFail, success: showSuccess } },
    '@/modules/client/api/login': options.api,
    '@/modules/client/components/EmailDomainSuggestions.vue': { default: {} },
    '@/modules/client/components/ForgotPasswordDialog.vue': { default: {} },
    '@/modules/client/components/PhoneCountryPicker.vue': { default: {} },
    '@/modules/client/locales': { normalizeClientLocale: (value) => value },
    '@/modules/client/utils/verificationChannel': helper,
    '@/modules/client/utils/emailDomainSuggestions': emailDomains,
    '@/modules/client/utils/auth-phone': loadAuthPhone(options.phonePreferences),
    '@/modules/client/utils/metaPixel': { trackCompleteRegistration() {} },
    '@/modules/h5/utils/auth': {
      saveClientToken: () => true,
    },
    '@/utils/auth-state': { clearStoredAuthState() {}, setClientAuthStorageValue() {} },
    '@/utils/login-account': accounts,
    ...options.dependencies,
  };
  runInNewContext(code, {
    exports,
    URL,
    require: (name) => {
      assert.ok(Object.hasOwn(dependencies, name), `Unexpected dependency: ${name}`);
      return dependencies[name];
    },
    localStorage: { setItem() {} },
    window: {
      setInterval(callback) {
        intervals.set(++nextInterval, callback);
        return nextInterval;
      },
      clearInterval: (id) => intervals.delete(id),
    },
  });
  const app = renderer.createApp({ ...exports.default, render: () => null }, options.props);
  const state = app.mount({}).$.setupState;
  t.after(() => app.unmount());
  return {
    state,
    locale,
    failures,
    successes,
    navigation,
    tick(count) {
      for (let index = 0; index < count; index++) {
        for (const callback of intervals.values()) callback();
      }
    },
  };
}
