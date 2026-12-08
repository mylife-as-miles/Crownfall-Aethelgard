import { UIKit, type UIKitMLAsset } from '@iwsdk/core';
import { localeCharset, type Locale } from '../../shared/menu/localization';

const fonts = new Map<Locale, Promise<UIKit.FontFamilies>>();
// UIKit's MSDF generator uses a shared worker cache; generate one atlas at a time.
let serial: Promise<unknown> = Promise.resolve();

export async function prepareQuestLocaleFont(locale: Locale, baseUrl: string): Promise<UIKit.FontFamilies> {
  if (locale === 'en') return {};
  let pending = fonts.get(locale);
  if (!pending) {
    pending = serial.then(async () => {
      const file = locale === 'zh-CN' ? 'locales/NotoSansSC.ttf' : locale === 'ja' ? 'locales/NotoSansJP.ttf' : '7cHpv4kjgoGqM7EPCw.ttf';
      const loaded = await new UIKit.TTFLoader().loadAsync([{
        url: new URL(`fonts/${file}`, baseUrl).href,
        charset: localeCharset(locale), textureSize: locale === 'zh-CN' || locale === 'ja' ? [2048, 2048] : [1024, 1024], fontSize: 48,
      }]);
      const font = Object.values(Object.values(loaded)[0] ?? {})[0];
      if (!font) throw new Error('The language font atlas is empty.');
      return { [`CrownfallLocale-${locale}`]: { 300: font, 400: font, 500: font, 600: font } } as UIKit.FontFamilies;
    });
    fonts.set(locale, pending);
    serial = pending.catch(() => { fonts.delete(locale); });
  }
  return pending;
}

export function applyQuestLocaleFont(panel: UIKitMLAsset, locale: Locale, families: UIKit.FontFamilies): void {
  const root = panel.document.rootElement;
  root.setProperties({
    fontFamily: locale === 'en' ? 'Barlow' : `CrownfallLocale-${locale}`,
    fontFamilies: { ...root.properties.value.fontFamilies, ...families },
  });
}
