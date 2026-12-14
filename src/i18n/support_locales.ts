enum SupportedLocales {
  En = 'en',
  ZhTw = 'zh-tw',
  ZhCn = 'zh-cn',
  Ja = 'ja',
}

export const supportedLocales: string[] = Object.values(SupportedLocales);
export const defaultLocale = supportedLocales[0];
export default SupportedLocales;