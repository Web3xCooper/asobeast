import {
  isStorefront,
  type AppTweakMarket,
  type Store,
} from '@asobeast/shared';
import { AppTweakError } from './errors';

const LANGUAGES = new Set(
  'ar bg ca cs da de el en es et fa fi fr he hi hr hu id is it ja ko lt lv ms nl no pl pt ro ru sk sl sr sv th tr uk ur vi zh af am az be bn eu fil gl gu hy ka kk km kn ky lo mk ml mn mr my ne pa si sw ta te tl zu'.split(
    ' ',
  ),
);

export function languageOf(code: string, country: string): string | null {
  const lower = code.toLowerCase().replaceAll('_', '-');
  if (lower === 'us' || lower === 'en-us') return 'en-US';
  if (lower === 'sp' || lower === 'es-us') return 'es-US';
  if (lower === 'zh-hans' || lower === 'zh-cn') return 'zh-Hans';
  if (lower === 'zh-hant' || lower === 'zh-tw') return 'zh-Hant';
  const [base, region, ...extra] = lower.split('-');
  if (
    !base ||
    !LANGUAGES.has(base) ||
    extra.length ||
    (region && !/^[a-z]{2}$/.test(region))
  )
    return null;
  if (base === 'en' && (region ?? country) === 'us') return 'en-US';
  if (base === 'es' && (region ?? country) === 'us') return 'es-US';
  return base;
}

export function providerLanguage(market: AppTweakMarket): string {
  if (market.language === 'en-US')
    return market.store === 'APP_STORE' ? 'us' : 'en';
  if (market.language === 'es-US')
    return market.store === 'APP_STORE' ? 'sp' : 'es';
  if (market.language === 'zh-Hans') return 'zh';
  if (market.language === 'zh-Hant') return 'tw';
  return market.language;
}

export function marketOf(input: {
  store: Store;
  device: string;
  country: string;
  language: string;
}): AppTweakMarket {
  const country = input.country.toLowerCase();
  const language = languageOf(input.language, country);
  if (!language || !isStorefront(input.store, country))
    throw new AppTweakError('INVALID_TARGET');
  if (
    input.store === 'APP_STORE' &&
    (input.device === 'iphone' || input.device === 'ipad')
  )
    return { store: input.store, device: input.device, country, language };
  if (input.store === 'GOOGLE_PLAY' && input.device === 'android')
    return { store: input.store, device: input.device, country, language };
  throw new AppTweakError('INVALID_TARGET');
}
