import assert from 'node:assert/strict';
import test from 'node:test';
import { nextTick } from 'vue';
import { asLocal, loadAuthPhone, mountAuthPage } from './support/auth-verification.mjs';

const login = 'src/modules/client/pages/login.vue';
const register = 'src/modules/client/pages/register.vue';
const reset = 'src/modules/client/components/ForgotPasswordDialog.vue';
const phone = '+971501234567';
const email = 'member@example.com';
const errorCode = 'WHATSAPP_UNREACHABLE_PREFER_EMAIL';
const message = 'This phone number is not registered on WhatsApp and cannot receive a verification code right now. You can use email to receive the verification code and sign in.';
const hintZh = '该手机号未注册 WhatsApp，暂时无法接收验证码，可以使用邮箱接收验证码登录';
const channelData = { preferEmail: true, whatsappReachable: false, hintZh, hintEn: message };

const unreachable = (serverMessage) => ({
  status: 400,
  message: 'Request failed with status code 400',
  data: { success: false, errorCode, message: serverMessage, data: channelData },
});

test('telephone regions have distinct identities and searchable localized names and calling codes', () => {
  const { authPhoneCountryOptions, phoneCountryMatches } = loadAuthPhone();
  const { frequent, other } = authPhoneCountryOptions('zh');
  assert.deepEqual(Array.from(frequent.slice(0, 4), ({ region }) => region), ['AE', 'EG', 'PK', 'SA']);
  assert.equal(frequent[0].name, '阿拉伯联合酋长国');
  for (const query of ['UAE', 'الإمارات', '971', '+٩٧١']) {
    assert.equal(phoneCountryMatches(frequent[0], query), true);
  }
  for (const region of ['CA', 'US']) {
    const country = other.find((item) => item.region === region);
    assert.equal(country.dial, '1');
    assert.equal(phoneCountryMatches(country, '+1'), true);
  }
});

test('telephone normalization preserves national digits and uses explicit international prefixes', () => {
  const { resolveAuthPhone, splitInternationalAuthPhone } = loadAuthPhone();
  assert.equal(resolveAuthPhone('٠٥٠ ١٢٣ ٤٥٦٧', 'AE'), phone);
  assert.equal(resolveAuthPhone('91000 00000', 'IN'), '+919100000000');
  assert.equal(resolveAuthPhone('02 12345678', 'IT'), '+390212345678');
  assert.equal(resolveAuthPhone('0092 300 1234567', 'AE'), '+923001234567');
  assert.equal(resolveAuthPhone('phone 050 1234567', 'AE'), 'phone 050 1234567');
  assert.equal(splitInternationalAuthPhone('4165550123', 'US'), undefined);
  assert.deepEqual(asLocal(splitInternationalAuthPhone('+1 (416) 555-0123', 'US')), {
    region: 'CA', national: '4165550123',
  });
});

test('PC login applies international paste and reuses the last selected region for a new form', (t) => {
  const phonePreferences = new Map();
  const { state } = mountAuthPage(t, login, { phonePreferences });
  assert.equal(state.phoneRegion, 'AE');
  let prevented = false;
  state.onPhonePaste({
    clipboardData: { getData: () => '+1 (416) 555-0123' },
    preventDefault: () => { prevented = true; },
  });
  assert.equal(prevented, true);
  assert.equal(state.phoneRegion, 'CA');
  assert.equal(state.form.whatsappPhone, '4165550123');
  assert.equal(state.resolvedLoginAccount, '+14165550123');
  assert.equal(mountAuthPage(t, register, { phonePreferences }).state.phoneRegion, 'CA');
});

test('a PC sign-in result for an obsolete phone cannot establish a session', async (t) => {
  let finishLogin;
  const { state, navigation, successes } = mountAuthPage(t, login, {
    api: { loginByVerifyCode: () => new Promise((resolve) => { finishLogin = resolve; }) },
  });
  state.form.whatsappPhone = '0501234567';
  state.form.code = '123456';
  const pending = state.submitLogin();
  state.setPhoneRegion('SA');
  assert.equal(state.form.code, '');
  finishLogin({ token: 'unused-fixture-token' });
  await pending;
  assert.deepEqual(navigation, []);
  assert.deepEqual(successes, []);
});

test('PC login shows the server notice and switches to email without resending to that phone', async (t) => {
  const requests = [];
  const { state, failures } = mountAuthPage(t, login, {
    api: { sendCode: async (request) => {
      requests.push(asLocal(request));
      if (request.phoneOrEmail === phone) throw unreachable(message);
      return { success: true, data: { preferEmail: false } };
    } },
  });
  assert.equal(state.loginMode, 'whatsapp');
  state.form.whatsappPhone = '501234567';
  state.form.code = '123456';
  await state.requestLoginCode();
  assert.equal(state.emailLoginHint, message);
  assert.equal(state.form.code, '');
  assert.equal(state.codeCooldown, 0);
  assert.deepEqual(failures, []);

  let focused = false;
  state.accountInput = { focus: () => { focused = true; } };
  state.chooseLoginMode('email');
  await nextTick();
  assert.equal(focused, true);
  assert.equal(state.form.whatsappPhone, '501234567');
  state.form.email = email;
  await state.requestLoginCode();
  assert.equal(state.codeCooldown, 60);

  state.chooseLoginMode('whatsapp');
  assert.equal(state.codeCooldown, 0);
  await state.requestLoginCode();
  assert.deepEqual(requests, [{ phoneOrEmail: phone }, { phoneOrEmail: email }]);
});

test('email domains are suggested by prefix without changing the local part or a completed address', async (t) => {
  const filename = 'src/modules/client/components/EmailDomainSuggestions.vue';
  const { state } = mountAuthPage(t, filename, {
    props: { value: 'Member+work@GmAiL' },
  });
  assert.deepEqual(asLocal(state.addresses), ['Member+work@gmail.com']);

  for (const [value, expected] of [
    ['member@163', ['member@163.com']],
    ['member@', ['member@gmail.com', 'member@163.com', 'member@qq.com', 'member@outlook.com']],
    ['member@gmail.com', []],
    ['member@custom.example', []],
    ['member', []],
    ['member@@gmail', []],
    ['@gmail', []],
  ]) {
    const { state } = mountAuthPage(t, filename, { props: { value } });
    assert.deepEqual(asLocal(state.addresses), expected);
  }
});

test('PC autofill keeps each login draft and waits for the explicit send action', async (t) => {
  const requests = [];
  const { state } = mountAuthPage(t, login, {
    api: { sendCode: async (request) => {
      requests.push(asLocal(request));
      return { success: true };
    } },
  });
  let focusCount = 0;
  state.accountInput = { focus: () => { focusCount += 1; } };
  state.form.whatsappPhone = '501234567';
  state.chooseLoginMode('email');
  await nextTick();
  state.form.email = 'member@163';
  const beforeFocus = focusCount;
  state.selectEmailSuggestion('member@163.com');
  await nextTick();
  assert.equal(state.form.email, 'member@163.com');
  assert.equal(state.form.whatsappPhone, '501234567');
  assert.equal(focusCount, beforeFocus + 1);
  assert.deepEqual(requests, []);
  await state.requestLoginCode();
  assert.deepEqual(requests, [{ phoneOrEmail: 'member@163.com' }]);
  state.chooseLoginMode('password');
  state.form.account = 'member@g';
  state.selectEmailSuggestion('member@gmail.com');
  assert.equal(state.form.account, 'member@gmail.com');
});

test('a late phone response cannot replace the PC email flow or its cooldown', async (t) => {
  let rejectPhone;
  const { state } = mountAuthPage(t, login, {
    api: {
      sendCode: ({ phoneOrEmail }) => phoneOrEmail === phone
        ? new Promise((_resolve, reject) => { rejectPhone = reject; })
        : Promise.resolve({ success: true }),
    },
  });
  state.chooseLoginMode('whatsapp');
  state.form.whatsappPhone = phone;
  const pending = state.requestLoginCode();
  state.chooseLoginMode('email');
  state.form.email = email;
  await state.requestLoginCode();
  rejectPhone(unreachable(message));
  await pending;
  assert.equal(state.loginMode, 'email');
  assert.equal(state.emailLoginHint, '');
  assert.equal(state.codeCooldown, 60);
});

test('PC registration keeps the emailed code and skips WhatsApp in the next request', async (t) => {
  const calls = [];
  let registered;
  const { state, failures, tick } = mountAuthPage(t, register, {
    api: {
      register: async (request) => {
        calls.push(asLocal(request));
        return calls.length === 1
          ? { success: true, message, data: channelData }
          : { success: true };
      },
      registerByEmailPhone: async (request) => {
        registered = asLocal(request);
        return { success: true, data: { token: 'test-token' } };
      },
    },
  });
  state.form.email = email;
  state.form.phone = phone;
  state.form.smsCode = '123456';
  await state.requestRegisterCode();
  assert.equal(state.emailCodeSent, true);
  assert.equal(state.channelMessage, message);
  assert.equal(state.form.smsCode, '123456');
  tick(60);
  await state.requestRegisterCode();
  assert.deepEqual(calls, [{ email, phone }, { email }]);

  state.form.password = state.form.confirmPassword = 'fixture-password';
  await state.submitRegister();
  assert.equal(registered.phone, phone);
  assert.equal(registered.email, email);
  assert.equal(registered.verifyCode, '123456');
  assert.deepEqual(failures, []);
});

test('shared password reset falls back to the localized hint and sends only on explicit email action', async (t) => {
  const sends = [];
  let submitted;
  const { state } = mountAuthPage(t, reset, {
    locale: 'zh',
    props: { modelValue: true, initialAccount: phone },
    api: {
      sendCode: async ({ phoneOrEmail }) => {
        sends.push(phoneOrEmail);
        if (phoneOrEmail === phone) throw unreachable(undefined);
        return { success: true };
      },
      resetPasswordByEmail: async (payload) => { submitted = asLocal(payload); },
    },
  });
  assert.equal(state.channel, 'email');
  state.chooseChannel('phone');
  await nextTick();
  assert.equal(state.accountValue, '501234567');
  assert.equal(state.normalizedAccount, phone);
  await state.requestCode();
  assert.equal(state.emailHint, hintZh);
  assert.equal(state.countdown, 0);

  let focused = false;
  state.accountInput = { focus: () => { focused = true; } };
  state.chooseChannel('email');
  await nextTick();
  assert.equal(focused, true);
  assert.deepEqual(sends, [phone]);
  state.accountValue = email;
  await state.requestCode();
  state.form.verifyCode = '123456';
  state.form.newPassword = state.form.confirmPassword = 'fixture-password';
  await state.submitReset();
  assert.deepEqual(sends, [phone, email]);
  assert.equal(submitted.email, email);
  assert.equal(submitted.verifyCode, '123456');
});
