export const FESTIVAL_THEME_KEYS = [
  'christmas', 'new-year', 'ramadan', 'eid-al-fitr', 'eid-al-adha',
  'uae-national-day', 'diwali', 'lunar-new-year',
] as const;

export type FestivalThemeKey = typeof FESTIVAL_THEME_KEYS[number];
type FestivalLocale = 'en' | 'zh' | 'ar';
type FestivalText = Record<FestivalLocale, string>;

type FestivalSkin = {
  headerBackground: string;
  ambientBackground: string;
  accent: string;
  glow: string;
  particle: string;
};

type FestivalTheme = {
  title: FestivalText;
  greeting: FestivalText;
  palette: { background: string; foreground: string };
  skin: FestivalSkin;
};

const themes: Record<FestivalThemeKey, FestivalTheme> = {
  christmas: {
    title: { en: 'Christmas', zh: '圣诞节', ar: 'عيد الميلاد' },
    greeting: { en: 'Merry Christmas', zh: '圣诞快乐', ar: 'ميلاد مجيد' },
    palette: { background: '#173b34', foreground: '#fcf1dc' },
    skin: {
      headerBackground: 'linear-gradient(110deg, #dceadf 0%, #fff3df 52%, #f5dedb 100%)',
      ambientBackground: 'linear-gradient(180deg, #e1eee3 0px, #fff1e2 200px, transparent 680px)',
      accent: '#b9343b', glow: 'rgba(244, 195, 99, 0.40)', particle: '#fff2df',
    },
  },
  'new-year': {
    title: { en: 'New Year', zh: '元旦', ar: 'رأس السنة الميلادية' },
    greeting: { en: 'Happy New Year', zh: '元旦快乐', ar: 'عام جديد سعيد' },
    palette: { background: '#14273e', foreground: '#faf0d6' },
    skin: {
      headerBackground: 'linear-gradient(110deg, #e0e9f6 0%, #fff7e5 52%, #f2e3bd 100%)',
      ambientBackground: 'linear-gradient(180deg, #e5ecf5 0px, #fff4de 200px, transparent 680px)',
      accent: '#b99149', glow: 'rgba(239, 205, 132, 0.40)', particle: '#ffedb4',
    },
  },
  ramadan: {
    title: { en: 'Ramadan', zh: '斋月', ar: 'رمضان' },
    greeting: { en: 'Ramadan Mubarak', zh: '斋月吉祥', ar: 'رمضان مبارك' },
    palette: { background: '#172c45', foreground: '#f7e9cd' },
    skin: {
      headerBackground: 'linear-gradient(110deg, #dae8f2 0%, #f8f1df 52%, #e9dfc2 100%)',
      ambientBackground: 'linear-gradient(180deg, #e0ebf2 0px, #f8efd9 200px, transparent 680px)',
      accent: '#aa834e', glow: 'rgba(240, 200, 116, 0.40)', particle: '#fbe3ac',
    },
  },
  'eid-al-fitr': {
    title: { en: 'Eid al-Fitr', zh: '开斋节', ar: 'عيد الفطر' },
    greeting: { en: 'Eid al-Fitr Mubarak', zh: '开斋节快乐', ar: 'عيد فطر مبارك' },
    palette: { background: '#f1eadc', foreground: '#1a534c' },
    skin: {
      headerBackground: 'linear-gradient(110deg, #d8eee6 0%, #fff6e2 52%, #e1eee3 100%)',
      ambientBackground: 'linear-gradient(180deg, #dcf0e7 0px, #fcf3df 200px, transparent 680px)',
      accent: '#257f6c', glow: 'rgba(133, 223, 191, 0.37)', particle: '#fce7bb',
    },
  },
  'eid-al-adha': {
    title: { en: 'Eid al-Adha', zh: '宰牲节', ar: 'عيد الأضحى' },
    greeting: { en: 'Eid al-Adha Mubarak', zh: '宰牲节快乐', ar: 'عيد أضحى مبارك' },
    palette: { background: '#eee2cf', foreground: '#265344' },
    skin: {
      headerBackground: 'linear-gradient(110deg, #e0eadb 0%, #fcf3e1 52%, #e9e7cf 100%)',
      ambientBackground: 'linear-gradient(180deg, #e5ecdf 0px, #fbf1dc 200px, transparent 680px)',
      accent: '#3d795d', glow: 'rgba(169, 212, 165, 0.37)', particle: '#f8e3b0',
    },
  },
  'uae-national-day': {
    title: { en: 'UAE National Day', zh: '阿联酋国庆日', ar: 'عيد الاتحاد الإماراتي' },
    greeting: { en: 'Happy UAE National Day', zh: '阿联酋国庆日快乐', ar: 'عيد اتحاد سعيد' },
    palette: { background: '#f2ebdc', foreground: '#224e40' },
    skin: {
      headerBackground: 'linear-gradient(110deg, #deeee3 0%, #fff4e8 52%, #f6ded6 100%)',
      ambientBackground: 'linear-gradient(180deg, #e3eee2 0px, #fff2e4 200px, transparent 680px)',
      accent: '#15834c', glow: 'rgba(153, 222, 166, 0.35)', particle: '#fdf3d8',
    },
  },
  diwali: {
    title: { en: 'Diwali', zh: '排灯节', ar: 'ديوالي' },
    greeting: { en: 'Happy Diwali', zh: '排灯节快乐', ar: 'ديوالي سعيد' },
    palette: { background: '#45243d', foreground: '#fcebc8' },
    skin: {
      headerBackground: 'linear-gradient(110deg, #f3dce5 0%, #fff0d5 52%, #f2deca 100%)',
      ambientBackground: 'linear-gradient(180deg, #f4e1e5 0px, #fff0d6 200px, transparent 680px)',
      accent: '#b46a39', glow: 'rgba(255, 177, 75, 0.43)', particle: '#ffe3ac',
    },
  },
  'lunar-new-year': {
    title: { en: 'Lunar New Year', zh: '春节', ar: 'السنة القمرية الجديدة' },
    greeting: { en: 'Happy Lunar New Year', zh: '春节快乐', ar: 'سنة قمرية جديدة سعيدة' },
    palette: { background: '#8b2027', foreground: '#ffefcf' },
    skin: {
      headerBackground: 'linear-gradient(110deg, #f5d9d4 0%, #fff0d3 52%, #f5ded2 100%)',
      ambientBackground: 'linear-gradient(180deg, #f5ddd6 0px, #fff0d6 200px, transparent 680px)',
      accent: '#bf3434', glow: 'rgba(250, 183, 72, 0.42)', particle: '#ffdc90',
    },
  },
};

const themeLocale = (locale: string): FestivalLocale => {
  const language = locale.toLowerCase().split(/[-_]/)[0];
  return language === 'zh' || language === 'ar' ? language : 'en';
};

export const isFestivalThemeKey = (value: unknown): value is FestivalThemeKey =>
  typeof value === 'string' && FESTIVAL_THEME_KEYS.some((theme) => theme === value);

export const festivalThemeTitle = (theme: FestivalThemeKey, locale: string) => themes[theme].title[themeLocale(locale)];
export const festivalThemeGreeting = (theme: FestivalThemeKey, locale: string) => themes[theme].greeting[themeLocale(locale)];
export const festivalThemePalette = (theme: FestivalThemeKey) => themes[theme].palette;
export const festivalThemeAsset = (theme: FestivalThemeKey) => `/images/festivals/${theme}.webp`;
export const festivalThemeOrnament = (theme: FestivalThemeKey) => `/images/festivals/ornaments/${theme}.webp`;
export const festivalThemeSkin = (theme: FestivalThemeKey) => themes[theme].skin;
export const festivalThemeSkinStyle = (theme: FestivalThemeKey) => {
  const skin = festivalThemeSkin(theme);
  return {
    '--festival-header-bg': skin.headerBackground,
    '--festival-ambient-bg': skin.ambientBackground,
    '--festival-accent': skin.accent,
    '--festival-glow': skin.glow,
    '--festival-particle': skin.particle,
  };
};
