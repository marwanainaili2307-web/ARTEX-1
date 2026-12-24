"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { translateTree, type Lang } from "./translator";

const STORAGE_KEY = "artex_lang";

type Ctx = { lang: Lang; setLang: (l: Lang) => void; toggle: () => void };

const LanguageContext = createContext<Ctx>({ lang: "zh", setLang: () => {}, toggle: () => {} });

export function useLanguage(): Ctx {
  return useContext(LanguageContext);
}

function readStored(): Lang {
  if (typeof window === "undefined") return "zh";
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "en" ? "en" : "zh";
  } catch {
    return "zh";
  }
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("zh");
  const langRef = useRef<Lang>("zh");

  const apply = useCallback((l: Lang) => {
    langRef.current = l;
    document.documentElement.setAttribute("lang", l === "en" ? "en" : "zh-CN");
    if (l === "en") translateTree(document.body);
  }, []);

  useEffect(() => {
    const l = readStored();
    setLangState(l);
    apply(l);
  }, [apply]);

  // Re-translate anything React renders later.
  useEffect(() => {
    if (lang !== "en") return;
    let scheduled = false;
    const obs = new MutationObserver(() => {
      if (scheduled) return;
      scheduled = true;
      window.requestAnimationFrame(() => {
        scheduled = false;
        if (langRef.current === "en") translateTree(document.body);
      });
    });
    obs.observe(document.body, { childList: true, subtree: true, characterData: true });
    return () => obs.disconnect();
  }, [lang]);

  const setLang = useCallback(
    (l: Lang) => {
      setLangState(l);
      try {
        window.localStorage.setItem(STORAGE_KEY, l);
      } catch {
        /* ignore */
      }
      apply(l);
      // Switching back to zh: React will not re-render already-translated text
      // nodes, so a reload is the only lossless way back.
      if (l === "zh" && document.documentElement.getAttribute("lang") === "en") {
        window.setTimeout(() => window.location.reload(), 0);
      }
    },
    [apply]
  );

  const toggle = useCallback(() => setLang(langRef.current === "en" ? "zh" : "en"), [setLang]);

  const value = useMemo(() => ({ lang, setLang, toggle }), [lang, setLang, toggle]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}
