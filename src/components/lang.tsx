"use client";
import { useRouter } from "next/navigation";
import { createContext, useContext, useMemo } from "react";
import { LANG_COOKIE } from "@/lib/constants";
import { translate, translateError, type Key, type Lang, type Vars } from "@/lib/i18n";
import { ApiError } from "@/lib/client";

const LangContext = createContext<Lang>("ml");

export function LangProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>;
}

export function useT() {
  const lang = useContext(LangContext);
  return useMemo(() => ({
    lang,
    t: (key: Key, vars?: Vars) => translate(lang, key, vars),
    tErr: (e: unknown) => (e instanceof ApiError ? translateError(lang, e.code, e.message) : translate(lang, "e_server_error")),
  }), [lang]);
}

export function LangSwitch({ dark = false }: { dark?: boolean }) {
  const { lang } = useT();
  const router = useRouter();
  const next = lang === "ml" ? "en" : "ml";
  return (
    <button
      type="button" lang={next}
      className={`btn btn-sm ${dark ? "border border-white/35 text-white hover:bg-white/10" : "btn-plain"}`}
      onClick={() => {
        document.cookie = `${LANG_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
        router.refresh();
      }}
    >
      {next === "ml" ? "മലയാളം" : "English"}
    </button>
  );
}
