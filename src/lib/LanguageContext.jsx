import { createContext, useContext, useState, useEffect, useRef, useCallback } from "react";
import { useAuth } from "@/lib/AuthContext";
import { base44 } from "@/api/base44Client";
import i18n from "@/lib/i18n";

const LanguageContext = createContext(null);

// Simple in-memory + localStorage cache for translated strings
const CACHE_KEY = "bb_translate_cache";
function loadCache() {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY) || "{}"); } catch { return {}; }
}
function saveCache(cache) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(cache)); } catch {}
}

export function LanguageProvider({ children }) {
  const { user } = useAuth();
  const [lang, setLangState] = useState("en");
  const translationCache = useRef(loadCache());

  // On mount / user change — restore saved language preference
  useEffect(() => {
    const saved = user?.preferred_language || localStorage.getItem("bb_lang") || "en";
    applyLang(saved);
  }, [user?.id]);

  const applyLang = (l) => {
    const resolved = ["en", "es"].includes(l) ? l : "en";
    setLangState(resolved);
    i18n.changeLanguage(resolved);
    localStorage.setItem("bb_lang", resolved);
  };

  const setLanguage = async (l) => {
    applyLang(l);
    // Persist to user record
    try {
      await base44.auth.updateMe({ preferred_language: l });
    } catch (e) {
      console.warn("Could not save language preference:", e);
    }
  };

  // Translate a single string via Google Translate API (free endpoint)
  const translate = useCallback(async (text) => {
    if (lang === "en" || !text) return text;
    const cacheKey = `${lang}:${text}`;
    if (translationCache.current[cacheKey]) return translationCache.current[cacheKey];

    try {
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=es&dt=t&q=${encodeURIComponent(text)}`;
      const res = await fetch(url);
      const data = await res.json();
      const translated = data[0]?.map(seg => seg[0]).join("") || text;
      translationCache.current[cacheKey] = translated;
      saveCache(translationCache.current);
      return translated;
    } catch {
      return text;
    }
  }, [lang]);

  // Batch translate an array of strings, returns array in same order
  const translateBatch = useCallback(async (texts) => {
    return Promise.all(texts.map(t => translate(t)));
  }, [translate]);

  return (
    <LanguageContext.Provider value={{ lang, setLanguage, translate, translateBatch }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLanguage must be used within LanguageProvider");
  return ctx;
}