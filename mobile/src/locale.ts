import { createContext, useContext } from 'react';
import { Calendar, calendarParts, readCalendar } from './calendar';
import en from './locales/en.json';
import fa from './locales/fa.json';
import de from './locales/de.json';

export type Message = keyof typeof en;
export type Direction = 'ltr' | 'rtl';
type Values = Record<string, string | number>;

export const languages = {
  en: { name: 'English', locale: 'en', direction: 'ltr', messages: en },
  fa: { name: 'فارسی', locale: 'fa-IR-u-ca-gregory-nu-arabext', direction: 'rtl', messages: fa },
  de: { name: 'Deutsch', locale: 'de-DE', direction: 'ltr', messages: de },
} satisfies Record<string, {
  name: string;
  locale: string;
  direction: Direction;
  messages: Partial<Record<Message, string>>;
}>;

export type Language = keyof typeof languages;
export const supportedLanguages = Object.keys(languages) as Language[];

export function readLanguage(value: string | null): Language {
  return supportedLanguages.find(language => language === value) ?? 'en';
}

export async function readLocalePreferences(getSetting: (key: string) => Promise<string | null>) {
  const language = readLanguage(await getSetting('language'));
  const calendar = readCalendar(await getSetting('calendar_system'));
  const start = Number(await getSetting('week_starts_on'));
  const weekStartsOn = Number.isInteger(start) && start >= 0 && start <= 6 ? start : 0;
  return { language, calendar, weekStartsOn };
}

const shamsiMonths = {
  en: ['Farvardin', 'Ordibehesht', 'Khordad', 'Tir', 'Mordad', 'Shahrivar', 'Mehr', 'Aban', 'Azar', 'Dey', 'Bahman', 'Esfand'],
  fa: ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'],
  de: ['Farvardin', 'Ordibehesht', 'Khordad', 'Tir', 'Mordad', 'Shahrivar', 'Mehr', 'Aban', 'Azar', 'Dey', 'Bahman', 'Esfand'],
};

export function createLocale(language: Language, calendar: Calendar = 'gregorian') {
  const { direction, locale, messages } = languages[language];
  const translations: Partial<Record<Message, string>> = messages;

  const dates = new Map<string, Intl.DateTimeFormat>();
  const numbers = new Map<string, Intl.NumberFormat>();
  const formatNumber = (value: number, options?: Intl.NumberFormatOptions) => {
    const key = JSON.stringify(options ?? {});
    let formatter = numbers.get(key);
    if (!formatter) {
      formatter = new Intl.NumberFormat(locale, options);
      numbers.set(key, formatter);
    }
    return formatter.format(value);
  };

  const formatGregorian = (date: Date, options?: Intl.DateTimeFormatOptions) => {
    const key = JSON.stringify(options ?? {});
    let formatter = dates.get(key);
    if (!formatter) {
      formatter = new Intl.DateTimeFormat(locale, { ...options, calendar: 'gregory' });
      dates.set(key, formatter);
    }
    return formatter.format(date);
  };

  const formatDate = (date: Date, options?: Intl.DateTimeFormatOptions) => {
    if (calendar === 'gregorian' || (options && !options.day && !options.month && !options.year)) {
      return formatGregorian(date, options);
    }
    const parts = calendarParts(calendar, date);
    if (parts.calendar === 'gregorian') {
      return `${formatGregorian(date, options)} (${messages['calendar.gregorian']})`;
    }

    // Use the picker's conversion even on devices with different Intl calendar support.
    const year = !options || options.year ? formatNumber(parts.year, { useGrouping: false }) : '';
    const day = !options || options.day ? formatNumber(parts.day) : '';
    const namedMonth = options?.month === 'long' || options?.month === 'short';
    const name = shamsiMonths[language][parts.month - 1];
    const compactMonth = options?.month === 'short' && !day && !year && language === 'en';
    const month = namedMonth ? (compactMonth ? name.slice(0, 3) : name) : formatNumber(parts.month);
    const label = namedMonth
      ? [day, month, year].filter(Boolean).join(' ')
      : [year, month, day].filter(Boolean).join('/');
    const weekday = options?.weekday && formatGregorian(date, { weekday: options.weekday });
    const time = options?.hour && formatGregorian(date, { hour: options.hour, minute: options.minute });
    return [weekday, label, time].filter(Boolean).join(language === 'fa' ? '، ' : ', ');
  };

  return {
    calendar,
    language,
    direction,
    t: (key: Message, values?: Values) => {
      const template = translations[key] ?? en[key];
      return template.replace(/\{(\w+)\}/g, (match, name: string) => {
        const value = values?.[name];
        if (typeof value === 'number') return formatNumber(value);
        return value ?? match;
      });
    },
    formatDate,
    formatGregorian,
    formatNumber,
  };
}

export type Translate = ReturnType<typeof createLocale>['t'];

export class LocalizedError extends Error {
  constructor(readonly key: Message, readonly values?: Values) {
    super(createLocale('en').t(key, values));
  }
}

export function errorMessage(error: unknown, t: Translate): string {
  if (error instanceof LocalizedError) return t(error.key, error.values);
  return error instanceof Error ? error.message : String(error);
}

type LocaleContextValue = ReturnType<typeof createLocale> & {
  setLanguage: (language: Language) => Promise<void>;
  setCalendar: (calendar: Calendar) => Promise<void>;
  reloadLocale: () => Promise<ReturnType<typeof createLocale>>;
};

export const LocaleContext = createContext<LocaleContextValue | null>(null);

export function useLocale() {
  const value = useContext(LocaleContext);
  if (!value) throw new Error('useLocale must be used inside MemoixProvider.');
  return value;
}

export function textDirection(value: string, fallback: Direction): Direction {
  const firstLetter = value.match(/\p{Letter}/u)?.[0];
  if (!firstLetter) return fallback;
  return /[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}\p{Script=Nko}]/u.test(firstLetter)
    ? 'rtl'
    : 'ltr';
}

export const timestampOptions: Intl.DateTimeFormatOptions = {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
};

export function weekdayDate(day: number) {
  // January 7, 2024 was a Sunday. Use noon to avoid midnight offset changes.
  return new Date(2024, 0, 7 + day, 12);
}

const persianDigits = '۰۱۲۳۴۵۶۷۸۹';
const arabicDigits = '٠١٢٣٤٥٦٧٨٩';

export function normalizeDigits(value: string) {
  return value
    .replace(/[۰-۹]/g, digit => String(persianDigits.indexOf(digit)))
    .replace(/[٠-٩]/g, digit => String(arabicDigits.indexOf(digit)));
}

export function normalizeAmount(value: string) {
  return normalizeDigits(value).replace(/٫/g, '.').replace(/[^\d.]/g, '');
}

export function displayAmount(value: string, language: Language) {
  const decimalIndex = value.indexOf('.');
  const whole = decimalIndex === -1 ? value : value.slice(0, decimalIndex);
  const fraction = decimalIndex === -1 ? undefined : value.slice(decimalIndex + 1);
  const separator = language === 'fa' ? '٬' : language === 'de' ? '.' : ',';
  const decimal = language === 'fa' ? '٫' : language === 'de' ? ',' : '.';
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, separator);
  const display = fraction === undefined ? grouped : `${grouped}${decimal}${fraction.replace(/\./g, decimal)}`;
  return language === 'fa' ? display.replace(/[0-9]/g, digit => persianDigits[Number(digit)]) : display;
}
