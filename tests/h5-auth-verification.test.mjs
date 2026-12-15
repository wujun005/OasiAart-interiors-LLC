import assert from 'node:assert/strict';
import test from 'node:test';
import * as Vue from 'vue';
import { asLocal, mountAuthPage } from './support/auth-verification.mjs';

const mount = (t, page, options) => mountAuthPage(t, `src/modules/h5/pages/${page}.vue`, options);

const unreachable = {
  success: false,
  errorCode: 'WHATSAPP_UNREACHABLE_PREFER_EMAIL',
  message: 'The localized server message',
  data: { preferEmail: true, whatsappReachable: false, hintEn: 'The fallback hint' },
};

test('H5 login starts with WhatsApp and stops attempts for a phone after a structured fallback', async (t) => {
  const requests = [];
  const { state, failures } = mount(t, 'login', {
    api: { sendCode: async (request) => {
      requests.push(asLocal(request));
      if (requests.length === 1) throw { message: 'Provider message', data: unreachable };
      return { success: true };
    } },
  });
  let focusCount = 0;
  state.accountInput = { focus: () => focusCount++ };
  assert.equal(state.loginMode, 'phone');
  state.form.phone = '501234567';
  state.form.code = '123456';

  await state.requestLoginCode();
  assert.equal(state.activeFallback.message, unreachable.message);
  assert.equal(state.codeCooldown, 0);
  assert.equal(state.form.code, '');
  assert.deepEqual(failures, []);
  assert.deepEqual(requests, [{ phoneOrEmail: '+971501234567' }]);

  const beforeFocus = focusCount;
  state.selectLoginMode('email');
  await Vue.nextTick();
  assert.equal(focusCount, beforeFocus + 1);
  assert.equal(state.form.phone, '501234567');
  state.selectLoginMode('phone');
  await state.requestLoginCode();
  assert.equal(requests.length, 1);

  state.form.phone = '501234568';
  await state.requestLoginCode();
  assert.equal(state.codeCooldown, 60);
  state.selectLoginMode('email');
  assert.equal(state.codeCooldown, 0);
  assert.equal(state.codeSentDestination, '');
});

test('H5 fills and refocuses the email field after selecting a suggestion without sending a code', async (t) => {
  let requests = 0;
  const login = mount(t, 'login', { api: { sendCode: async () => { requests++; } } }).state;
  const registration = mount(t, 'register', { api: { sendRegisterCode: async () => { requests++; } } }).state;
  let loginFocus = 0;
  let registrationFocus = 0;
  login.accountInput = { focus: () => loginFocus++ };
  registration.emailInput = { focus: () => registrationFocus++ };

  login.selectLoginMode('email');
  await Vue.nextTick();
  login.form.email = 'name@';
  login.selectEmailSuggestion('name@gmail.com');
  registration.form.email = 'name@16';
  registration.selectEmailSuggestion('name@163.com');
  await Vue.nextTick();
  assert.equal(login.form.email, 'name@gmail.com');
  assert.equal(registration.form.email, 'name@163.com');
  assert.equal(loginFocus, 2);
  assert.equal(registrationFocus, 1);
  assert.equal(requests, 0);
});

test('H5 login leaves unrelated send failures alone and recognizes the successful response flag', async (t) => {
  let count = 0;
  const { state, failures } = mount(t, 'login', {
    locale: 'zh',
    api: { sendCode: async () => {
      count++;
      if (count === 1) throw { message: unreachable.message, data: { data: { preferEmail: true } } };
      return { success: true, data: { preferEmail: true, hintZh: '请改用邮箱' } };
    } },
  });
  state.selectLoginMode('phone');
  state.form.phone = '501234567';
  await state.requestLoginCode();
  assert.equal(state.activeFallback, null);
  assert.deepEqual(failures, [unreachable.message]);
  await state.requestLoginCode();
  assert.equal(state.activeFallback.message, '请改用邮箱');
  assert.equal(state.codeCooldown, 0);
});

test('H5 login can request an email code while an earlier phone response is still pending', async (t) => {
  let rejectPhone;
  const { state, failures } = mount(t, 'login', {
    api: {
      sendCode: ({ phoneOrEmail }) => phoneOrEmail.includes('@')
        ? Promise.resolve({ success: true })
        : new Promise((_, reject) => { rejectPhone = reject; }),
    },
  });
  state.selectLoginMode('phone');
  state.form.phone = '501234567';
  const pending = state.requestLoginCode();
  state.selectLoginMode('email');
  state.form.email = 'test@example.com';
  await state.requestLoginCode();
  assert.equal(state.codeSentDestination, 'test@example.com');

  rejectPhone({ data: unreachable });
  await pending;
  assert.equal(state.codeCooldown, 60);
  assert.equal(state.codeSentDestination, 'test@example.com');
  assert.deepEqual(failures, []);
  state.selectLoginMode('phone');
  assert.equal(state.activeFallback.message, unreachable.message);
});

test('H5 registration keeps an emailed code usable and drops an unreachable phone from resends', async (t) => {
  const requests = [];
  let registered;
  const { state, tick } = mount(t, 'register', {
    api: {
      sendRegisterCode: async (request) => {
        requests.push(asLocal(request));
        return requests.length === 1
          ? { success: true, message: unreachable.message, data: unreachable.data }
          : { success: true };
      },
      registerByEmailPhone: async (request) => { registered = asLocal(request); },
    },
  });
  state.form.email = 'test@example.com';
  state.form.phone = '501234567';
  state.form.password = 'sample-password';
  state.form.code = '123456';

  await state.requestRegistrationCode();
  assert.equal(state.emailCodeSent, true);
  assert.equal(state.codeCooldown, 60);
  assert.equal(state.activeFallback.message, unreachable.message);
  assert.equal(state.form.code, '123456');
  tick(60);
  await state.requestRegistrationCode();
  assert.deepEqual(requests, [
    { email: 'test@example.com', phone: '+971501234567' },
    { email: 'test@example.com' },
  ]);
  await state.submitRegister();
  assert.equal(registered.phone, '+971501234567');
  assert.equal(registered.email, 'test@example.com');
  assert.equal(registered.verifyCode, '123456');
});

test('H5 registration requires a phone before sending and clears stale verification if email changes', async (t) => {
  let sent;
  const { state, failures } = mount(t, 'register', {
    api: {
      sendRegisterCode: async (request) => { sent = asLocal(request); return { success: true }; },
    },
  });
  state.form.email = 'test@example.com';
  await state.requestRegistrationCode();
  assert.equal(sent, undefined);
  assert.deepEqual(failures, ['client.login.verification.phoneRequired']);
  state.form.phone = '0501234567';
  await state.requestRegistrationCode();
  assert.deepEqual(sent, { email: 'test@example.com', phone: '+971501234567' });
  state.form.code = '123456';
  state.form.email = 'another@example.com';
  assert.equal(state.emailCodeSent, false);
  assert.equal(state.form.code, '');
  assert.equal(state.codeCooldown, 0);
});

test('H5 registration keeps an unchanged email verification when the phone destination changes', async (t) => {
  let finishSend;
  const { state } = mount(t, 'register', {
    api: { sendRegisterCode: () => new Promise((resolve) => { finishSend = resolve; }) },
  });
  state.form.email = 'test@example.com';
  state.form.phone = '0501234567';
  const pending = state.requestRegistrationCode();
  state.form.code = '123456';
  state.setPhoneRegion('SA');
  assert.equal(state.form.code, '123456');
  assert.equal(state.sendingCode, true);
  finishSend({ success: true, data: { emailSent: true, preferEmail: true, whatsappReachable: false } });
  await pending;
  assert.equal(state.emailCodeSent, true);
  assert.equal(state.activeFallback, null);
  assert.equal(state.codeCooldown, 60);
});
