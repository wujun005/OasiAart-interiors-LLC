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
  const productionEnvelope = { success: true, message: '操作成功', data: { enabled: true, theme: 'christmas' }, errorCode: null, code: null };
  body = productionEnvelope;
  assert.equal(await api.fetchActiveFestivalTheme(), 'christmas');
  body = { ...productionEnvelope, data: { enabled: false, theme: 'christmas' } };
  assert.deepEqual({ ...await api.fetchFestivalThemeConfig() }, { enabled: false, theme: 'christmas' });
  assert.equal(await api.fetchActiveFestivalTheme(), null);
  for (const rejected of [
    { enabled: false, theme: 'ramadan' }, { enabled: 'true', theme: 'ramadan' },
    { enabled: true, theme: 'unknown' }, { success: false, data: body.data },
    { code: 500, data: body.data }, { data: null }, null,
    { ...productionEnvelope, success: false },
    { ...productionEnvelope, code: 500 },
    { ...productionEnvelope, success: undefined },
    { ...productionEnvelope, data: { enabled: false, theme: 'christmas' } },
    { ...productionEnvelope, data: { enabled: true, theme: 'not-a-theme' } },
  ]) assert.equal(api.parseActiveFestivalTheme(rejected), null);
  assert.equal(api.parseFestivalThemeConfig({ ...productionEnvelope, success: false }), null);
  assert.equal(api.parseFestivalThemeConfig({ ...productionEnvelope, code: 500 }), null);
  ok = false;
  assert.equal(await api.fetchActiveFestivalTheme(), null);
  assert.equal(await api.fetchFestivalThemeConfig(), null);
});

test('admin saves first, confirms via the public API, and retries mismatches or unavailable reads without another save', async () => {
  const filename = 'src/modules/admin/pages/marketing/festival-themes/index.vue';
  const descriptor = parse(read(filename), { filename }).descriptor;
  const compiled = compileScript(descriptor, { id: 'festival-admin-test' });
  assert.deepEqual(compileTemplate({ filename, id: 'festival-admin-test', source: descriptor.template.content,
    compilerOptions: { bindingMetadata: compiled.bindings } }).errors, []);
  const api = load(read('src/modules/client/api/festival-theme.ts')
    .replace('import.meta.env.VITE_CLIENT_API_BASE_URL', 'undefined'), { [catalogPath]: catalog });
  const envelope = (data) => ({ success: true, message: '操作成功', data, errorCode: null, code: null });
  const writes = [];
  const checks = [];
  const messages = [];
  const locale = Vue.ref('en');
  let writeError = null;
  const stateModule = load(compiled.content, {
    vue: Vue,
    'vue-i18n': { useI18n: () => ({ locale }) },
    'element-plus': { ElMessage: { success: (message) => messages.push(message) } },
    '@/modules/admin/utils/request': { default: {
      get: async () => envelope({ enabled: false, theme: 'christmas' }),
      post: async (path, config) => {
        writes.push({ path, config });
        if (writeError) throw writeError;
        return envelope(config);
      },
    } },
    '@/modules/admin/utils/menuPermission': { adminMenuState: { superAdmin: true, buttonCodes: [] } },
    '@/modules/client/components/CompactHomeBanner.vue': { default: { render: () => null } },
    '@/modules/client/components/FestivalThemeOverlay.vue': { default: { render: () => null } },
    '@/modules/client/components/ChristmasWelcome.vue': { default: { render: () => null } },
    '@/assets/images/client/home-hero-cleaning.webp': { default: '/home-hero-cleaning.webp' },
    '@/modules/client/api/festival-theme': {
      parseFestivalThemeConfig: api.parseFestivalThemeConfig,
      fetchFestivalThemeConfig: (signal) => new Promise((resolve, reject) => checks.push({ signal, resolve, reject })),
    },
    [catalogPath]: catalog,
  }, { window: { setTimeout, clearTimeout }, AbortController }).default;
  const app = renderer.createApp({ ...stateModule, render: () => null });
  const state = app.mount({}).$.setupState;
  const lastCheck = () => checks.at(-1);
  try {
    await flush();
    assert.deepEqual({ ...state.published }, { enabled: false, theme: 'christmas' });
    assert.equal(state.loading, false);
    assert.equal(state.syncStatus, 'checking');
    assert.equal(checks.length, 1);
    assert.equal(state.publishedLabel, 'Saved · Off');
    lastCheck().resolve({ enabled: false, theme: 'christmas' });
    await flush();
    assert.equal(state.syncStatus, 'synced');
    assert.equal(state.publishedLabel, 'Hidden');
    assert.deepEqual(messages, []);

    state.enabled = true;
    const firstSave = state.save();
    await flush();
    assert.deepEqual({ ...state.published }, { enabled: true, theme: 'christmas' });
    assert.equal(state.syncStatus, 'checking');
    assert.equal(state.changed, false);
    assert.deepEqual(messages, []);
    lastCheck().resolve({ enabled: true, theme: 'christmas' });
    await firstSave;
    assert.equal(state.syncStatus, 'synced');
    assert.equal(state.publishedLabel, 'Live · Christmas');
    assert.equal(messages.length, 1);

    state.selected = 'ramadan';
    const mismatchedSave = state.save();
    await flush();
    lastCheck().resolve({ enabled: false, theme: 'christmas' });
    await mismatchedSave;
    assert.equal(state.syncStatus, 'mismatch');
    assert.deepEqual({ ...state.observedConfig }, { enabled: false, theme: 'christmas' });
    assert.deepEqual({ ...state.published }, { enabled: true, theme: 'ramadan' });
    assert.equal(state.publishedLabel, 'Saved · On · Ramadan');
    assert.equal(state.changed, false);
    assert.equal(messages.length, 1);
    assert.equal(state.error, '');

    const retryMismatch = state.verifyPublished();
    lastCheck().resolve({ enabled: true, theme: 'ramadan' });
    await retryMismatch;
    assert.equal(state.syncStatus, 'synced');
    assert.equal(writes.length, 2);
    assert.equal(messages.length, 2);

    state.enabled = false;
    state.selected = 'diwali';
    const offlineSave = state.save();
    await flush();
    lastCheck().reject(new Error('Offline'));
    await offlineSave;
    assert.equal(state.syncStatus, 'unavailable');
    assert.deepEqual({ ...state.published }, { enabled: false, theme: 'diwali' });
    assert.equal(state.changed, false);
    assert.equal(messages.length, 2);
    assert.equal(state.error, '');

    const retryUnavailable = state.verifyPublished();
    lastCheck().resolve(null);
    await retryUnavailable;
    assert.equal(state.syncStatus, 'unavailable');
    const retryDisabled = state.verifyPublished();
    lastCheck().resolve({ enabled: false, theme: 'diwali' });
    await retryDisabled;
    assert.equal(state.syncStatus, 'synced');
    assert.equal(state.publishedLabel, 'Hidden');
    assert.equal(writes.length, 3);
    assert.equal(messages.length, 3);

    locale.value = 'zh';
    assert.match(state.copy.verification.mismatch, /客户端接口返回的配置不一致/);
    state.selected = 'christmas';
    writeError = new Error('Save failed');
    await state.save();
    assert.equal(state.error, state.copy.saveFailed);
    assert.deepEqual({ ...state.published }, { enabled: false, theme: 'diwali' });
    assert.equal(checks.length, 7);
    assert.equal(messages.length, 3);
  } finally { app.unmount(); }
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
    './ChristmasWelcome.vue': { default: { render: () => null } },
    [catalogPath]: catalog,
    '@/modules/client/api/festival-theme': { fetchActiveFestivalTheme: (signal) => new Promise((resolve, reject) => requests.push({ signal, resolve, reject })) },
    '@/modules/client/utils/festival-intro': { hasPlayedFestivalIntro: () => false, holdHomePromotion: () => () => {}, claimFestivalIntro: (theme) => {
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
  assert.match(read('src/modules/client/App.vue'), /\.client-layout--home\[data-festival-theme\]:not\(\[data-festival-theme='christmas'\]\) :deep\(\.site-header\)/);
  assert.match(read('src/modules/h5/pages/home.vue'), /\.h5-home-page\[data-festival-theme\]:not\(\[data-festival-theme='christmas'\]\) \.h5-topbar/);
  assert.doesNotMatch(read('src/modules/client/pages/index.vue'), /<HomeFestival(?:Banner|Overlay)/);
  assert.doesNotMatch(read('src/modules/h5/pages/home.vue'), /<HomeFestival(?:Banner|Overlay)/);
});

test('Christmas waits for decoded artwork, holds the home promotion and releases it on interaction', async () => {
  const filename = 'src/modules/client/components/HomeFestivalOverlay.vue';
  const compiled = compileScript(parse(read(filename), { filename }).descriptor, { id: 'christmas-welcome-test' });
  const document = Object.assign(new EventTarget(), { hidden: false });
  const motion = Object.assign(new EventTarget(), { matches: false });
  const timers = new Map();
  const window = Object.assign(new EventTarget(), {
    matchMedia: () => motion,
    setTimeout: (callback, ms) => { timers.set(ms, callback); return ms; },
    clearTimeout: (id) => timers.delete(id),
  });
  const intro = load(read('src/modules/client/utils/festival-intro.ts'), { [catalogPath]: catalog }, { window });
  const component = load(compiled.content, {
    vue: Vue,
    'vue-i18n': { useI18n: () => ({ locale: Vue.ref('en') }) },
    'vue-router': { useRoute: () => ({ path: '/', fullPath: '/' }) },
    './FestivalThemeOverlay.vue': { default: {} },
    './ChristmasWelcome.vue': { default: {} },
    [catalogPath]: catalog,
    '@/modules/client/api/festival-theme': { fetchActiveFestivalTheme: async () => 'christmas' },
    '@/modules/client/utils/festival-intro': intro,
  }, { document, window, AbortController }).default;
  const mount = async (run) => {
    const app = renderer.createApp({ ...component, render: () => null });
    const state = app.mount({}).$.setupState;
    try {
      await flush();
      await run(state);
    } finally { app.unmount(); }
    assert.equal(timers.size, 0);
    assert.equal(intro.waitForHomeWelcome(), undefined);
  };

  motion.matches = true;
  await mount(state => {
    assert.equal(state.welcomePending, false);
    assert.equal(intro.waitForHomeWelcome(), undefined);
  });
  motion.matches = false;
  await mount(async state => {
    const wait = intro.waitForHomeWelcome();
    assert.ok(wait);
    timers.get(1500)();
    await wait;
    state.handleArtworkReady('christmas');
    assert.equal(state.playIntro, false);
    assert.equal(intro.hasPlayedFestivalIntro('christmas'), false);
  });
  await mount(async state => {
    assert.equal(state.playIntro, false);
    let released = false;
    const wait = intro.waitForHomeWelcome().then(() => { released = true; });
    state.handleArtworkReady('christmas');
    await flush();
    assert.equal(state.playIntro, true);
    assert.equal(released, false);
    window.dispatchEvent(new Event('pointerdown'));
    await wait;
    assert.equal(released, true);
    assert.equal(state.playIntro, false);
    assert.equal(state.welcomePending, false);
  });
  await mount(state => {
    assert.equal(state.welcomePending, false);
    assert.equal(intro.waitForHomeWelcome(), undefined);
  });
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

test('Christmas snow keeps full flakes visible throughout the fall, outside the banner copy', () => {
  const filename = 'src/modules/client/components/ChristmasSnow.vue';
  const { descriptor } = parse(read(filename), { filename });
  const compiled = compileScript(descriptor, { id: 'christmas-snow-test' });
  const document = Object.assign(new EventTarget(), { hidden: false });
  const snow = load(compiled.content, { vue: Vue }, { document }).default;
  for (const [props, minFlakes, minDots, minVisible] of [
    [{ compact: true }, 7, 16, 4],
    [{}, 10, 18, 6],
    [{ fullscreen: true }, 14, 32, 8],
  ]) {
    const app = renderer.createApp({ ...snow, render: () => null }, props);
    const { crystals, dots } = app.mount({}).$.setupState;
    try {
      assert.ok(crystals.length >= minFlakes);
      assert.ok(new Set(dots).size >= minDots);
      if (!props.fullscreen) {
        assert.ok(crystals.every(([x]) => x < 4 || x >= (props.compact ? 58 : 51)));
      }
      // Count only flakes well inside the frame, excluding entry and exit.
      const seconds = props.fullscreen ? 1.2 : 60;
      for (let t = 0; t < seconds; t += 0.1) {
        const visible = crystals.filter(([, duration, offset]) => {
          const phase = ((t + offset) % duration) / duration;
          return phase > 0.1 && phase < 0.9;
        });
        assert.ok(visible.length >= minVisible, `Only ${visible.length} full flakes at ${t}s`);
      }
    } finally { app.unmount(); }
  }
});

test('other holidays keep the passive one-second local entrance and permanent corner ornament', async () => {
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
    './ChristmasSnow.vue': { default: { render: () => null } },
    [catalogPath]: catalog,
  }, { window }).default;
  const playing = Vue.ref(true);
  const child = Vue.ref(null);
  const overlayComponent = { ...overlay, render: () => null };
  const app = renderer.createApp({ setup: () => () => Vue.h(overlayComponent, { ref: child, theme: 'ramadan', locale: 'ar', playIntro: playing.value }) });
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
  assert.match(descriptor.template.content, /v-if="theme !== 'christmas' && !imageOnly && !artworkFailed" class="festival-theme-overlay__corner"/);
  assert.match(descriptor.template.content, /<ChristmasSnow v-if="theme === 'christmas' && !imageOnly"/);
  assert.match(descriptor.template.content, /:src="festivalThemeOrnament\(theme\)"/);
  assert.match(descriptor.template.content, /v-else-if="!imageOnly && introVisible" class="festival-theme-overlay__ambient"/);
  assert.match(descriptor.styles[0].content, /\.festival-theme-overlay__corner\s*\{[^}]*inset-inline-end:/);
  assert.match(descriptor.template.content, /:dir="locale\.toLowerCase\(\)\.startsWith\('ar'\) \? 'rtl' : 'ltr'"/);
  assert.doesNotMatch(descriptor.template.content, /FestivalThemeBanner|festival-theme-overlay__decoration/);
  assert.match(descriptor.styles[0].content, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(read('src/modules/client/components/HomeHero.vue'), /\.home-hero\s*\{[^}]*position:\s*relative/);
});
