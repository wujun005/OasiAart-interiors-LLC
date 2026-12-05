import { createApp } from 'vue';
import App from './App.vue';
import router from './router';
import Vant from 'vant';
import 'vant/lib/index.css';
import './style/index.scss';
import { createI18n } from 'vue-i18n';
import { createPinia } from 'pinia';
import messages, { defaultLocale } from './locales';
import { getClientLocale, normalizeClientLocale, setClientLocale } from '@/modules/client/locales';
import { clearLegacyAuthState } from '@/utils/auth-state';

clearLegacyAuthState();

const savedLocale = localStorage.getItem('h5-locale') || getClientLocale() || defaultLocale;
const locale = normalizeClientLocale(savedLocale);
localStorage.setItem('h5-locale', locale);
setClientLocale(locale);

const i18n = createI18n({
  legacy: false,
  locale,
  fallbackLocale: defaultLocale,
  messages,
});

const app = createApp(App);
const pinia = createPinia();
app.use(pinia);
app.use(router);
app.use(Vant);
app.use(i18n);
app.mount('#app');
