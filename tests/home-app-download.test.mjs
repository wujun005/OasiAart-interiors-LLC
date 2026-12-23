import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'vite'
import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createI18n } from 'vue-i18n'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createPinia } from 'pinia'

test('both public homepages offer the production customer app without signing in', async t => {
  const vite = await createServer({
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    plugins: [{
      name: 'offline-home-cart',
      enforce: 'pre',
      load(id) {
        if (id.endsWith('/client/composables/useCart.ts')) return 'export const useCart = () => ({ cartCount: 0 })'
      },
    }],
  })
  t.after(() => vite.close())

  for (const [site, page] of [['client', 'index'], ['h5', 'home']]) {
    const { default: Home } = await vite.ssrLoadModule(`/src/modules/${site}/pages/${page}.vue`)
    const { default: messages } = await vite.ssrLoadModule(`/src/modules/${site}/locales/index.ts`)
    for (const locale of ['en', 'zh', 'ar']) {
      await t.test(`${site} / ${locale}`, async () => {
        const app = createSSRApp(Home)
        app.use(createI18n({ legacy: false, locale, messages }))
        app.use(createPinia())
        app.use(createRouter({
          history: createMemoryHistory(),
          routes: [{ name: 'h5-service-search', path: '/services', component: Home }],
        }))
        app.component('van-icon', { render: () => null })
        const html = await renderToString(app)
        const links = html.match(/<a [^>]*href="https:\/\/(?:apps\.apple|play\.google)\.com[^>]*>.*?<\/a>/g) || []
        assert.deepEqual(links.map(link => link.match(/href="([^"]+)"/)[1]), [
          'https://apps.apple.com/ae/app/hourx-home-services/id6836334860',
          'https://play.google.com/store/apps/details?id=com.hourxportal.home',
        ])
        const copy = messages[locale].client.home.appDownload
        for (const [i, store] of ['app-store', 'google-play'].entries()) {
          assert.ok(links[i].includes(`${store}-${locale}.svg`))
          assert.ok(links[i].includes(`alt="${i ? copy.android : copy.ios}"`))
          assert.match(links[i], /rel="noopener noreferrer"/)
          assert.ok(html.indexOf(links[i]) < html.indexOf('id="services"'))
        }
      })
    }
  }
})
