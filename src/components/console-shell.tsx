"use client";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ActionButton } from "./forms";
import { LangSwitch } from "./lang";
import { Logo } from "./ui";

type Item = { href: string; label: string; count?: number };

/** Navy sidebar on wide screens; a menu button on phones. */
export function ConsoleShell({ items, home, who, lang = false, children }: { items: Item[]; home: string; who: string; lang?: boolean; children: React.ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  const on = (href: string) => (href === home ? path === href : path.startsWith(href));
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="bg-navy text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:overflow-y-auto">
        <div className="flex items-center justify-between px-4 py-3 lg:px-5 lg:py-6">
          <Logo dark href={home} />
          <button type="button" className="btn btn-sm text-white lg:hidden" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>
            {open ? <X size={20} aria-hidden /> : <Menu size={20} aria-hidden />} Menu
          </button>
        </div>
        <div id="menu" className={`${open ? "flex" : "hidden"} flex-col gap-4 px-3 pb-5 lg:flex lg:flex-1`}>
          <nav className="grid gap-0.5">
            {items.map((i) => (
              <Link key={i.href} href={i.href} aria-current={on(i.href) ? "page" : undefined}
                className={`flex min-h-11 items-center justify-between rounded-lg px-3 font-medium ${on(i.href) ? "bg-blue text-white" : "text-[#d5e0f5] hover:bg-white/10"}`}>
                {i.label}
                {!!i.count && <span className="rounded-md bg-white px-2 text-sm font-bold text-navy">{i.count}</span>}
              </Link>
            ))}
          </nav>
          <div className="grid justify-items-start gap-2 border-t border-white/15 px-3 pt-4 lg:mt-auto">
            <p className="max-w-full break-words text-sm text-[#c3d4f5]">{who}</p>
            {lang && <LangSwitch dark />}
            <ActionButton action="/api/auth/logout" body={{ kind: "user" }} goTo="/merchant/login" className="btn btn-sm border border-white/35 text-white hover:bg-white/10">Log out</ActionButton>
          </div>
        </div>
      </aside>
      <main className="mx-auto w-full max-w-6xl p-4 sm:p-8">{children}</main>
    </div>
  );
}
