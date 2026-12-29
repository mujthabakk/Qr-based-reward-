import Link from "next/link";
import { getT } from "@/lib/lang";
import { LangSwitch } from "./lang";
import { Logo } from "./ui";

export async function CustomerShell({ children, nav = false }: { children: React.ReactNode; nav?: boolean }) {
  const { t } = await getT();
  return (
    <div className="min-h-dvh">
      <header className="bg-navy">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-2 px-4 py-3">
          <Logo dark href={nav ? "/wallet" : "/"} />
          <div className="flex items-center gap-1">
            {nav && <Link href="/profile" className="btn btn-sm text-white hover:bg-white/10">{t("profile")}</Link>}
            <LangSwitch dark />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-lg px-4 py-6">{children}</main>
    </div>
  );
}
