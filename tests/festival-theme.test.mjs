import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { compileScript, compileTemplate, parse } from '@vue/compiler-sfc';
import ts from 'typescript';
import * as Vue from 'vue';

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const load = (source, modules = {}, globals = {}) => {
  const exports = {};
  const output = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  runInNewContext(output, { exports, require: (id) => {
    if (id in modules) return modules[id];
    throw new Error(`Unexpected module ${id}`);
  }, ...globals });
  return exports;
};
const catalog = load(read('src/shared/festival-themes.ts'));
const catalogPath = '@/shared/festival-themes';
const renderer = Vue.createRenderer({
  createElement: () => ({}), createText: () => ({}), createComment: () => ({}),
  insert() {}, remove() {}, setText() {}, setElementText() {}, patchProp() {},
  parentNode: () => null, nextSibling: () => null,
});
const flush = async () => { await Promise.resolve(); await Vue.nextTick(); };

test('all eight themes provide distinct artwork and greetings in English, Chinese, and Arabic', () => {
  assert.equal(catalog.FESTIVAL_THEME_KEYS.length, 8);
  for (const locale of ['en', 'zh-CN', 'ar-AE']) {
    const titles = new Set();
    const greetings = new Set();
    for (const theme of catalog.FESTIVAL_THEME_KEYS) {
      assert.ok(catalog.isFestivalThemeKey(theme));
      assert.equal(catalog.festivalThemeAsset(theme), `/images/festivals/${theme}.webp`);
      assert.equal(catalog.festivalThemeOrnament(theme), `/images/festivals/ornaments/${theme}.webp`);
      const style = catalog.festivalThemeSkinStyle(theme);
      assert.match(style['--festival-header-bg'], /^linear-gradient/);
      assert.match(style['--festival-ambient-bg'], /^linear-gradient/);
      assert.equal(style['--festival-accent'], catalog.festivalThemeSkin(theme).accent);
      titles.add(catalog.festivalThemeTitle(theme, locale));
      greetings.add(catalog.festivalThemeGreeting(theme, locale));
    }
    assert.equal(titles.size, 8);
    assert.equal(greetings.size, 8);
  }
  assert.equal(catalog.isFestivalThemeKey('../../unsupported'), false);
});

test('the public festival setting hides disabled, malformed and failed responses and bypasses stale caching', async () => {
  let requests = [];
  let body = { enabled: true, theme: 'christmas' };
  let ok = true;
  const api = load(read('src/modules/client/api/festival-theme.ts')
    .replace('import.meta.env.VITE_CLIENT_API_BASE_URL', 'undefined'),
  { [catalogPath]: catalog }, { fetch: async (path, options) => {
    requests.push({ path, options });
    return { ok, json: async () => body };
  } });
  assert.equal(await api.fetchActiveFestivalTheme(), 'christmas');
  assert.equal(requests[0].path, '/client-api/client/festival-theme');
  assert.equal(requests[0].options.cache, 'no-store');
  assert.equal(requests[0].options.credentials, 'omit');
  body = { code: 200, data: { enabled: true, theme: 'ramadan' } };
  assert.equal(await api.fetchActiveFestivalTheme(), 'ramadan');
  for (const rejected of [
    { enabled: false, theme: 'ramadan' }, { enabled: 'true', theme: 'ramadan' },
    { enabled: true, theme: 'unknown' }, { success: false, data: body.data },
    { code: 500, data: body.data }, { data: null }, null,
  ]) assert.equal(api.parseActiveFestivalTheme(rejected), null);
  ok = false;
  assert.equal(await api.fetchActiveFestivalTheme(), null);
});

test('both home routes refresh the shared holiday setting on return and focus, and hide it on failure', async () => {
  const filename = 'src/modules/client/components/HomeFestivalOverlay.vue';
  const sfc = parse(read(filename), { filename }).descriptor;
  const compiled = compileScript(sfc, { id: 'festival-test' });
  assert.deepEqual(compileTemplate({ source: sfc.template.content, filename, id: 'festival-test',
    compilerOptions: { bindingMetadata: compiled.bindings } }).errors, []);
  const requests = [];
  const played = [];
  const seen = new Set();
  const route = Vue.reactive({ path: '/', fullPath: '/' });
  const document = Object.assign(new EventTarget(), { hidden: true });
  const window = Object.assign(new EventTarget(), { setTimeout, clearTimeout });
  const scopeStyles = new Map();
  const scopeAttributes = new Map();
  const scope = {
    style: { setProperty: (key, value) => scopeStyles.set(key, value), removeProperty: (key) => scopeStyles.delete(key) },
    setAttribute: (key, value) => scopeAttributes.set(key, value),
    removeAttribute: (key) => scopeAttributes.delete(key),
  };
  const host = { closest: (selector) => { assert.equal(selector, '.client-layout--home, .h5-home-page'); return scope; } };
  const component = load(compiled.content, {
    vue: Vue,
    'vue-i18n': { useI18n: () => ({ locale: Vue.ref('en') }) },
    'vue-router': { useRoute: () => route },
    './FestivalThemeOverlay.vue': { default: { render: () => null } },
    [catalogPath]: catalog,
    '@/modules/client/api/festival-theme': { fetchActiveFestivalTheme: (signal) => new Promise((resolve, reject) => requests.push({ signal, resolve, reject })) },
    '@/modules/client/utils/festival-intro': { claimFestivalIntro: (theme) => {
      if (seen.has(theme)) return false;
      seen.add(theme);
      played.push(theme);
      return true;
    } },
  }, { document, window, AbortController }).default;
  const photoOnly = Vue.ref(true);
  const child = Vue.ref(null);
  const homeOverlay = { ...component, render: () => null };
  const app = renderer.createApp({ setup: () => () => Vue.h(homeOverlay, { host, imageOnly: photoOnly.value, ref: child }) });
  app.mount({});
  const state = child.value.$.setupState;
  try {
    assert.equal(state.theme, null);
    assert.equal(requests.length, 1);
    requests[0].resolve('christmas');
    await flush();
    assert.equal(state.theme, 'christmas');
    assert.equal(state.playIntro, false);
    assert.equal(scopeAttributes.get('data-festival-theme'), 'christmas');
    assert.equal(scopeStyles.get('--festival-header-bg'), catalog.festivalThemeSkin('christmas').headerBackground);
    state.handleArtworkReady('christmas');
    assert.deepEqual(played, []);
    photoOnly.value = false;
    await flush();
    state.handleArtworkReady('christmas');
    document.hidden = false;
    document.dispatchEvent(new Event('visibilitychange'));
    requests[1].resolve('christmas');
    await flush();
    assert.equal(state.playIntro, true);
    photoOnly.value = true;
    await flush();
    assert.equal(state.playIntro, false);
    photoOnly.value = false;
    await flush();
    state.handleArtworkReady('christmas');
    assert.equal(state.playIntro, false);
    window.dispatchEvent(new Event('focus'));
    requests[2].resolve('christmas');
    await flush();
    assert.deepEqual(played, ['christmas']);
    window.dispatchEvent(new Event('focus'));
    document.hidden = true;
    document.dispatchEvent(new Event('visibilitychange'));
    assert.equal(state.playIntro, false);
    requests[3].resolve('diwali');
    await flush();
    assert.equal(requests.length, 4);
    assert.equal(state.theme, 'diwali');
    assert.equal(state.playIntro, false);
    assert.equal(scopeAttributes.get('data-festival-theme'), 'diwali');
    state.handleArtworkReady('diwali');
    assert.deepEqual(played, ['christmas']);
    document.hidden = false;
    document.dispatchEvent(new Event('visibilitychange'));
    requests[4].resolve('diwali');
    await flush();
    assert.equal(state.playIntro, true);
    assert.deepEqual(played, ['christmas', 'diwali']);

    window.dispatchEvent(new Event('focus'));
    requests[5].resolve('christmas');
    await flush();
    assert.equal(state.theme, 'christmas');
    assert.equal(state.playIntro, false);
    state.handleArtworkReady('christmas');
    assert.equal(state.playIntro, false);

    route.fullPath = '/?return=home';
    await flush();
    requests[6].resolve(null);
    await flush();
    assert.equal(state.theme, null);
    assert.equal(scopeStyles.size, 0);
    assert.equal(scopeAttributes.size, 0);
    window.dispatchEvent(new Event('pageshow'));
    requests[7].resolve('diwali');
    await flush();
    assert.equal(state.theme, 'diwali');
    assert.equal(state.playIntro, false);
    state.handleArtworkReady('diwali');
    assert.equal(state.playIntro, false);
    window.dispatchEvent(new Event('focus'));
    requests[8].resolve('new-year');
    await flush();
    assert.equal(state.theme, 'new-year');
    assert.equal(state.playIntro, false);
    state.handleArtworkReady('new-year');
    assert.equal(state.playIntro, true);
    window.dispatchEvent(new Event('focus'));
    document.hidden = true;
    document.dispatchEvent(new Event('visibilitychange'));
    requests[9].resolve('ramadan');
    await flush();
    assert.equal(state.theme, 'ramadan');
    assert.equal(state.playIntro, false);
    state.handleArtworkReady('ramadan');
    document.hidden = false;
    document.dispatchEvent(new Event('visibilitychange'));
    requests[10].resolve(null);
    await flush();
    assert.deepEqual(played, ['christmas', 'diwali', 'new-year']);
    assert.equal(state.theme, null);
    window.dispatchEvent(new Event('focus'));
    requests[11].reject(new Error('Offline'));
    await flush();
    assert.equal(state.theme, null);
  } finally {
    app.unmount();
  }
  window.dispatchEvent(new Event('focus'));
  assert.equal(requests.length, 12);
  assert.equal(scopeStyles.size, 0);
  assert.equal(scopeAttributes.size, 0);
  assert.match(read('src/modules/client/pages/index.vue'), /<HomeHero @select=/);
  assert.match(read('src/modules/h5/pages/home.vue'), /<HomeHero compact @select=/);
  assert.match(read('src/modules/client/components/HomeHero.vue'), /<HomeFestivalOverlay\s+:host="carousel"\s+:compact="compact"/);
  assert.match(read('src/modules/client/App.vue'), /\.client-layout--home\[data-festival-theme\] :deep\(\.site-header\)/);
  assert.match(read('src/modules/h5/pages/home.vue'), /\.h5-home-page\[data-festival-theme\] \.h5-topbar/);
  assert.doesNotMatch(read('src/modules/client/pages/index.vue'), /<HomeFestival(?:Banner|Overlay)/);
  assert.doesNotMatch(read('src/modules/h5/pages/home.vue'), /<HomeFestival(?:Banner|Overlay)/);
});

test('each greeting plays once per browser tab even across other themes and page navigation', () => {
  const source = read('src/modules/client/utils/festival-intro.ts');
  const store = new Map();
  const window = { sessionStorage: { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) } };
  const makePlayer = (browser = window) => load(source, { [catalogPath]: catalog }, { window: browser }).claimFestivalIntro;
  const play = makePlayer();
  assert.equal(play('christmas'), true);
  assert.equal(play('christmas'), false);
  const reopened = makePlayer();
  assert.equal(reopened('christmas'), false);
  assert.equal(reopened('ramadan'), true);
  assert.equal(reopened('ramadan'), false);
  assert.equal(reopened('christmas'), false);
  assert.deepEqual(JSON.parse([...store.values()][0]), ['christmas', 'ramadan']);
  const reopenedAgain = makePlayer();
  assert.equal(reopenedAgain('christmas'), false);
  assert.equal(reopenedAgain('ramadan'), false);
  assert.equal(reopenedAgain('eid-al-fitr'), true);
  assert.equal(reopenedAgain('christmas'), false);
  // The previous single-theme storage format still preserves its one played greeting.
  store.set([...store.keys()][0], 'diwali');
  const migrated = makePlayer();
  assert.equal(migrated('diwali'), false);
  assert.equal(migrated('christmas'), true);
  assert.deepEqual(JSON.parse([...store.values()][0]), ['diwali', 'christmas']);
  const privateMode = makePlayer({ get sessionStorage() { throw new Error('unavailable'); } });
  assert.equal(privateMode('diwali'), true);
  assert.equal(privateMode('diwali'), false);
  assert.equal(privateMode('ramadan'), true);
  assert.equal(privateMode('diwali'), false);
});

test('the one-second local entrance is passive and the permanent ornament lives in the already-positioned hero', async () => {
  const filename = 'src/modules/client/components/FestivalThemeOverlay.vue';
  const descriptor = parse(read(filename), { filename }).descriptor;
  const compiled = compileScript(descriptor, { id: 'festival-overlay-test' });
  assert.deepEqual(compileTemplate({ filename, id: 'festival-overlay-test', source: descriptor.template.content,
    compilerOptions: { bindingMetadata: compiled.bindings } }).errors, []);
  const timers = new Map();
  let nextTimer = 0;
  const window = {
    setTimeout: (callback, ms) => { timers.set(++nextTimer, { callback, ms }); return nextTimer; },
    clearTimeout: (id) => timers.delete(id),
  };
  const overlay = load(compiled.content, {
    vue: Vue,
    [catalogPath]: catalog,
  }, { window }).default;
  const playing = Vue.ref(true);
  const child = Vue.ref(null);
  const overlayComponent = { ...overlay, render: () => null };
  const app = renderer.createApp({ setup: () => () => Vue.h(overlayComponent, { ref: child, theme: 'christmas', locale: 'ar', playIntro: playing.value }) });
  app.mount({});
  const state = child.value.$.setupState;
  try {
    assert.equal(state.introVisible, false);
    assert.equal(timers.size, 0);
    let decoded;
    state.artwork = { naturalWidth: 480, decode: () => new Promise((resolve) => { decoded = resolve; }) };
    const loading = state.artworkLoaded();
    assert.equal(state.introVisible, false);
    assert.equal(timers.size, 0);
    decoded();
    await loading;
    await flush();
    assert.equal(state.introVisible, true);
    assert.equal(timers.size, 1);
    playing.value = false;
    await flush();
    assert.equal(state.introVisible, false);
    assert.equal(timers.size, 0);
    playing.value = true;
    await flush();
    assert.equal(state.introVisible, true);
    assert.equal(timers.size, 1);
    const timer = [...timers.values()][0];
    assert.equal(timer.ms, 1000);
    timer.callback();
    await flush();
    assert.equal(state.introVisible, false);
    assert.equal(timers.size, 0);
  } finally { app.unmount(); }
  assert.match(descriptor.styles[0].content, /\.festival-theme-overlay\s*\{[^}]*position:\s*absolute/);
  assert.match(descriptor.styles[0].content, /pointer-events:\s*none/);
  assert.match(descriptor.template.content, /v-if="!imageOnly && !artworkFailed" class="festival-theme-overlay__corner"/);
  assert.match(descriptor.template.content, /:src="festivalThemeOrnament\(theme\)"/);
  assert.match(descriptor.template.content, /v-if="!imageOnly && introVisible" class="festival-theme-overlay__ambient"/);
  assert.match(descriptor.styles[0].content, /\.festival-theme-overlay__corner\s*\{[^}]*inset-inline-end:/);
  assert.match(descriptor.template.content, /:dir="locale\.toLowerCase\(\)\.startsWith\('ar'\) \? 'rtl' : 'ltr'"/);
  assert.doesNotMatch(descriptor.template.content, /FestivalThemeBanner|festival-theme-overlay__decoration/);
  assert.match(descriptor.styles[0].content, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(read('src/modules/client/components/HomeHero.vue'), /\.home-hero\s*\{[^}]*position:\s*relative/);
});
