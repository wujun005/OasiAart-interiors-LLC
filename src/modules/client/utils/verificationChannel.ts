const PREFER_EMAIL = 'WHATSAPP_UNREACHABLE_PREFER_EMAIL';

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' ? value as Record<string, unknown> : undefined;
}

function text(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

function readEmailFallback(payload: unknown) {
  const root = asRecord(payload);
  const wrappedError = asRecord(root?.data);
  const envelope = wrappedError?.errorCode === PREFER_EMAIL ? wrappedError : root;
  const body = asRecord(envelope?.data);
  const failed = envelope?.errorCode === PREFER_EMAIL || root?.code === PREFER_EMAIL;
  if (!failed && !(envelope?.success === true && body?.preferEmail === true)) return null;

  return {
    // A normalized transport error may have a generated Error.message.
    message: envelope?.errorCode === PREFER_EMAIL || envelope?.success === true
      ? text(envelope.message) : '',
    hintZh: text(body?.hintZh),
    hintEn: text(body?.hintEn),
    unreachable: failed || body?.whatsappReachable === false,
  };
}

function preferredHint(fallback: NonNullable<ReturnType<typeof readEmailFallback>>, locale: string) {
  return locale.toLowerCase().startsWith('zh') ? fallback.hintZh : fallback.hintEn;
}

const phoneFallbacks = new Map<string, {
  fallback: NonNullable<ReturnType<typeof readEmailFallback>>;
  locale: string;
}>();

function phoneKey(phone: string) {
  if (phone.includes('@')) return '';
  const digits = phone.replace(/\D/g, '');
  return /^\d{8,15}$/.test(digits) ? digits : '';
}

/** Use the same response contract for sign-in, registration and password reset. */
export function emailVerificationFallback(payload: unknown, locale: string, phone = '') {
  const fallback = readEmailFallback(payload);
  if (!fallback) return null;
  const key = phoneKey(phone);
  if (key && fallback.unreachable) phoneFallbacks.set(key, { fallback, locale });
  return { message: fallback.message || preferredHint(fallback, locale) };
}

/** The API has already advised email for this number during this app session. */
export function knownEmailVerificationFallback(phone: string, locale: string) {
  const known = phoneFallbacks.get(phoneKey(phone));
  if (!known) return null;
  return {
    message: (known.locale === locale && known.fallback.message)
      || preferredHint(known.fallback, locale) || known.fallback.message,
  };
}
