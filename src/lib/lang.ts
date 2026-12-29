import "server-only";
import { cookies } from "next/headers";
import { LANG_COOKIE } from "./constants";
import { translate, type Key, type Lang, type Vars } from "./i18n";

export async function getLang(): Promise<Lang> {
  return (await cookies()).get(LANG_COOKIE)?.value === "ml" ? "ml" : "en";
}

export async function getT() {
  const lang = await getLang();
  return { lang, t: (key: Key, vars?: Vars) => translate(lang, key, vars) };
}
