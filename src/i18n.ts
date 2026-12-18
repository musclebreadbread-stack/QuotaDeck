import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import ko from "./locales/ko.json";
import en from "./locales/en.json";

export function setupI18n(lang: "ko" | "en") {
  if (!i18n.isInitialized) {
    void i18n.use(initReactI18next).init({
      resources: { ko: { translation: ko }, en: { translation: en } },
      lng: lang,
      fallbackLng: "en",
      interpolation: { escapeValue: false },
      initAsync: false,
    });
  } else if (i18n.language !== lang) {
    void i18n.changeLanguage(lang);
  }
  return i18n;
}

export default i18n;
