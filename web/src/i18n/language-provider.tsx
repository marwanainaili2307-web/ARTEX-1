"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { translateText, translateTree, type Lang } from "./translator";

const STORAGE_KEY = "artex_lang";

type Ctx = { lang: Lang; setLang: (l: Lang) => void; toggle: () => void };

const LanguageContext = createContext<Ctx>({ lang: "zh", setLang: () => {}, toggle: () => {} });

export function useLanguage(): Ctx {
  return useContext(LanguageContext);
}

function readStored(): Lang {
  // Default to English for new visitors; an explicit "zh" choice is remembered.
  if (typeof window === "undefined") return "en";
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "zh" ? "zh" : "en";
  } catch {
    return "en";
  }
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");
  const langRef = useRef<Lang>("en");

  const apply = useCallback((l: Lang) => {
    langRef.current = l;
    document.documentElement.setAttribute("lang", l === "en" ? "en" : "zh-CN");
    if (l === "en") {
      translateTree(document.body);
      const title = translateText(document.title);
      if (title !== document.title) document.title = title;
    }
  }, []);

  const translateTitle = useCallback(() => {
    if (langRef.current !== "en") return;
    const title = translateText(document.title);
    if (title !== document.title) document.title = title;
  }, []);

  useEffect(() => {
    const l = readStored();
    setLangState(l);
    apply(l);
  }, [apply]);

  // Re-translate anything React renders later.
  useEffect(() => {
    if (lang !== "en") return;
    translateTitle();
    let scheduled = false;
    const obs = new MutationObserver(() => {
      if (scheduled) return;
      scheduled = true;
      window.requestAnimationFrame(() => {
        scheduled = false;
        if (langRef.current === "en") {
          translateTree(document.body);
          translateTitle();
        }
      });
    });
    obs.observe(document.body, { childList: true, subtree: true, characterData: true });
    // next/navigation swaps the document title on route change without touching body
    obs.observe(document.head, { childList: true, subtree: true, characterData: true });
    const t = window.setTimeout(translateTitle, 50);
    return () => {
      obs.disconnect();
      window.clearTimeout(t);
    };
  }, [lang, translateTitle]);

  const setLang = useCallback(
    (l: Lang) => {
      setLangState(l);
      try {
        window.localStorage.setItem(STORAGE_KEY, l);
      } catch {
        /* ignore */
      }
      const wasEn = langRef.current === "en";
      apply(l);
      // Switching back to zh: React will not re-render already-translated text
      // nodes, so a reload is the only lossless way back.
      if (l === "zh" && wasEn) {
        window.setTimeout(() => window.location.reload(), 0);
      }
    },
    [apply]
  );

  const toggle = useCallback(() => setLang(langRef.current === "en" ? "zh" : "en"), [setLang]);

  const value = useMemo(() => ({ lang, setLang, toggle }), [lang, setLang, toggle]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}
