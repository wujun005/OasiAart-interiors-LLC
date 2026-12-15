import { computed, ref } from 'vue';
import {
  getCountries,
  getCountryCallingCode,
  parseDigits,
  parsePhoneNumberFromString,
  type CountryCode,
} from 'libphonenumber-js/min';

export type { CountryCode } from 'libphonenumber-js/min';

export const DEFAULT_PHONE_REGION: CountryCode = 'AE';
const preferenceKey = 'hourx.auth.phoneRegion';
const callingCodes = new Map(getCountries().map((region) => [region, getCountryCallingCode(region)]));
const nearbyRegions: CountryCode[] = ['AE', 'EG', 'PK', 'SA', 'IN', 'BD', 'PH', 'NP', 'LK'];
const searchAliases: Partial<Record<CountryCode, string[]>> = {
  AE: ['UAE', 'U.A.E.', 'الإمارات', 'امارات', '阿联酋'],
  GB: ['UK', 'U.K.', 'Great Britain'],
  US: ['USA', 'U.S.A.', 'US'],
};

export const phoneCallingCode = (region: CountryCode) => callingCodes.get(region)!;
export const phoneRegionFlag = (region: CountryCode) =>
  [...region].map((letter) => String.fromCodePoint(0x1f1e6 + letter.charCodeAt(0) - 65)).join('');

const searchText = (value: string) => value
  .normalize('NFKD')
  .replace(/\p{M}/gu, '')
  .replace(/[أإآٱ]/g, 'ا')
  .toLowerCase()
  .trim();

export const authPhoneCountryOptions = (locale: string) => {
  const displayNames = ['en', 'zh-Hans', 'ar'].map((id) =>
    new Intl.DisplayNames(id, { type: 'region' }));
  const display = locale.startsWith('zh') ? displayNames[1]! : locale.startsWith('ar') ? displayNames[2]! : displayNames[0]!;
  const collator = new Intl.Collator(locale);
  const row = (region: CountryCode) => ({
    region,
    name: display.of(region) || region,
    dial: phoneCallingCode(region),
    flag: phoneRegionFlag(region),
    search: [
      region,
      ...displayNames.map((names) => names.of(region) || region),
      ...(searchAliases[region] || []),
    ].map(searchText).join(' '),
  });
  const frequent = nearbyRegions.map(row);
  const other = [...callingCodes.keys()]
    .filter((region) => !nearbyRegions.includes(region))
    .map(row)
    .sort((left, right) => collator.compare(left.name, right.name));
  return { frequent, other };
};

export const phoneCountryMatches = (row: { dial: string; search: string }, value: string) => {
  const query = searchText(value);
  if (!query) return true;
  const digits = parseDigits(query);
  if (digits && /^\+?[\p{Nd}\s]+$/u.test(query)) {
    return row.dial.startsWith(digits.replace(/^00/, ''));
  }
  return row.search.includes(query);
};

const rememberedRegion = () => {
  try {
    const saved = localStorage.getItem(preferenceKey) as CountryCode | null;
    if (saved && callingCodes.has(saved)) return saved;
  } catch {
    // Phone entry is still available when local storage is disabled.
  }
  return DEFAULT_PHONE_REGION;
};

const saveRegion = (region: CountryCode) => {
  try {
    localStorage.setItem(preferenceKey, region);
  } catch {
    // The current selection is still held in memory.
  }
};

const phoneDigits = (value: string) => {
  const source = value.normalize('NFKC').trim();
  if (!/^\+?[0-9\u0660-\u0669\u06f0-\u06f9\s().-]+$/.test(source)) return;
  const digits = parseDigits(source);
  if (!digits) return;
  if (source.startsWith('+')) return { digits, international: true };
  if (digits.startsWith('00')) return { digits: digits.slice(2), international: true };
  return { digits, international: false };
};

const parsePhone = (value: string, region: CountryCode) => {
  const input = phoneDigits(value);
  if (!input?.digits) return;
  // Passing the selected code explicitly prevents a national number that starts
  // with those same digits from being treated as a pasted international number.
  const dial = input.international ? '' : phoneCallingCode(region);
  const parsed = parsePhoneNumberFromString(`+${dial}${input.digits}`);
  return parsed?.isPossible() ? parsed : undefined;
};

export const resolveAuthPhone = (value: string, region: CountryCode) =>
  parsePhone(value, region)?.number || value.trim();

export const isAuthPhoneNumber = (value: string) => /^\+[1-9]\d{7,14}$/.test(value);

export const splitInternationalAuthPhone = (value: string, region: CountryCode) => {
  if (!phoneDigits(value)?.international) return;
  const parsed = parsePhone(value, region);
  if (!parsed?.country) return;
  return { region: parsed.country, national: String(parsed.nationalNumber) };
};

export const useAuthPhone = (input: { value: string }) => {
  const phoneRegion = ref(rememberedRegion());
  const resolvedPhone = computed(() => resolveAuthPhone(input.value, phoneRegion.value));
  const setPhoneRegion = (region: CountryCode) => {
    phoneRegion.value = region;
    saveRegion(region);
  };
  const acceptInternational = (value: string, remember = true) => {
    const parsed = splitInternationalAuthPhone(value, phoneRegion.value);
    if (!parsed) return false;
    phoneRegion.value = parsed.region;
    input.value = parsed.national;
    if (remember) saveRegion(parsed.region);
    return true;
  };
  const onPhonePaste = (event: ClipboardEvent) => {
    const text = event.clipboardData?.getData('text');
    if (text && acceptInternational(text)) event.preventDefault();
  };
  const onPhoneChange = () => {
    acceptInternational(input.value);
  };
  const prefillPhone = (value: string) => {
    phoneRegion.value = rememberedRegion();
    if (!acceptInternational(value, false)) input.value = value.trim();
  };
  return { phoneRegion, setPhoneRegion, resolvedPhone, onPhonePaste, onPhoneChange, prefillPhone };
};
