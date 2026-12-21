// Scenario I18N-1 (BR-9): every IPFS deploy key added for the ipfs-share-ui change is present,
// non-empty, translated (not an English copy) and keeps the same {placeholders} in all 19 locales.

import { describe, expect, it } from 'vitest';

import { LOCALES, type Dict, type Locale } from '../../src/i18n/types';
import { ar } from '../../src/i18n/locales/ar';
import { de } from '../../src/i18n/locales/de';
import { en } from '../../src/i18n/locales/en';
import { esES } from '../../src/i18n/locales/es-ES';
import { fa } from '../../src/i18n/locales/fa';
import { fr } from '../../src/i18n/locales/fr';
import { hu } from '../../src/i18n/locales/hu';
import { id } from '../../src/i18n/locales/id';
import { it as itLocale } from '../../src/i18n/locales/it';
import { ja } from '../../src/i18n/locales/ja';
import { ko } from '../../src/i18n/locales/ko';
import { pl } from '../../src/i18n/locales/pl';
import { ptBR } from '../../src/i18n/locales/pt-BR';
import { ru } from '../../src/i18n/locales/ru';
import { th } from '../../src/i18n/locales/th';
import { tr } from '../../src/i18n/locales/tr';
import { uk } from '../../src/i18n/locales/uk';
import { zhCN } from '../../src/i18n/locales/zh-CN';
import { zhTW } from '../../src/i18n/locales/zh-TW';

const DICTS: Record<Locale, Dict> = {
  en, id, de, 'zh-CN': zhCN, 'zh-TW': zhTW, 'pt-BR': ptBR, 'es-ES': esES, ru, fa, ar,
  ja, ko, pl, hu, fr, uk, tr, th, it: itLocale,
};

/** Keys added or changed by the ipfs-share-ui change and the OpenGraph preview option. */
const IPFS_KEYS = [
  'fileViewer.ipfsShareAction',
  'fileViewer.ipfsSignInRequired',
  'fileViewer.ipfsRpcUrlReset',
  'fileViewer.ipfsSettingsTitle',
  'fileViewer.ipfsSettingsNeeded',
  'fileViewer.ipfsBackToDeploy',
  'fileViewer.ipfsConfirmTitle',
  'fileViewer.ipfsConfirmTarget',
  'fileViewer.ipfsEditSettings',
  'fileViewer.ipfsProgressPin',
  'fileViewer.ipfsProgressPinIpns',
  'fileViewer.ipfsElapsed',
  'fileViewer.ipfsResultTitle',
  'fileViewer.ipfsGatewayLink',
  'fileViewer.ipfsCopy',
  'fileViewer.ipfsCopyCid',
  'fileViewer.ipfsCopyGateway',
  'fileViewer.ipfsCopyIpns',
  'fileViewer.ipfsIpnsWarning',
  'fileViewer.ipfsRetryIpns',
  'fileViewer.ipfsErrorAuth',
  'fileViewer.ipfsErrorUnreachable',
  'fileViewer.ipfsErrorPin',
  'fileViewer.ipfsErrorUrlInvalid',
  // OpenGraph link preview (owner request 2026-12-18).
  'fileViewer.ipfsOpenGraphOption',
  'fileViewer.ipfsProgressOpenGraph',
  'fileViewer.ipfsOgImage',
  'fileViewer.ipfsCopyOgImage',
  'fileViewer.ipfsOgImageFailed',
] as const satisfies readonly (keyof Dict)[];

/** Product and protocol terms that stay untranslated. */
const TERM_ALLOW_LIST = ['IPFS', 'IPNS', 'CID', 'Kubo', 'RPC', 'OpenGraph'] as const;

/**
 * Reviewed per-key/per-locale exemptions for strings that are legitimately
 * identical to English. Each entry needs a reason. Empty today: no reviewed
 * locale reuses the English text for these keys.
 */
const IDENTICAL_EXEMPTIONS: ReadonlyArray<{ key: (typeof IPFS_KEYS)[number]; locale: Locale; reason: string }> = [];

function placeholders(value: string): string[] {
  return (value.match(/\{\w+\}/g) ?? []).sort();
}

function onlyAllowedTerms(value: string): boolean {
  let rest = value;
  for (const term of TERM_ALLOW_LIST) rest = rest.split(term).join('');
  return rest.replace(/[\s\p{P}\p{S}]/gu, '') === '';
}

describe('I18N-1: IPFS deploy keys', () => {
  it('covers all 19 supported locales', () => {
    expect(LOCALES).toHaveLength(19);
    expect(Object.keys(DICTS).sort()).toEqual([...LOCALES].sort());
  });

  describe.each(LOCALES)('%s', (locale) => {
    const dict = DICTS[locale];

    it.each(IPFS_KEYS)('%s is present and non-empty', (key) => {
      expect(typeof dict[key]).toBe('string');
      expect(dict[key].trim().length).toBeGreaterThan(0);
    });

    it.each(IPFS_KEYS)('%s keeps the English {placeholders}', (key) => {
      expect(placeholders(dict[key])).toEqual(placeholders(en[key]));
    });

    it.each(IPFS_KEYS)('%s is translated, not an English copy', (key) => {
      if (locale === 'en') return;
      if (dict[key] !== en[key]) return;
      const exempt = IDENTICAL_EXEMPTIONS.some((entry) => entry.key === key && entry.locale === locale);
      expect(exempt || onlyAllowedTerms(en[key]), `${locale} ${key} equals the English text`).toBe(true);
    });
  });
});
