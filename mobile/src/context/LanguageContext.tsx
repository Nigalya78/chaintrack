import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AppLanguage, TRANSLATIONS, TranslationKey } from "../i18n/translations";

const LANG_KEY = "chaintrack_language";

type LanguageContextValue = {
  lang: AppLanguage;
  setLang: (next: AppLanguage) => Promise<void>;
  t: (key: TranslationKey) => string;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<AppLanguage>("en");

  useEffect(() => {
    void AsyncStorage.getItem(LANG_KEY).then((stored) => {
      if (stored === "ta" || stored === "en") {
        setLangState(stored);
      }
    });
  }, []);

  const setLang = useCallback(async (next: AppLanguage) => {
    setLangState(next);
    await AsyncStorage.setItem(LANG_KEY, next);
  }, []);

  const t = useCallback(
    (key: TranslationKey): string => {
      return TRANSLATIONS[lang][key] ?? TRANSLATIONS.en[key];
    },
    [lang]
  );

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used within LanguageProvider");
  }
  return ctx;
}
