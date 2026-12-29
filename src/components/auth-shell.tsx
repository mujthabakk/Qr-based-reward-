import { Logo } from "./ui";

export function AuthShell({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto min-h-dvh max-w-md px-4 py-10">
      <Logo />
      <h1 className="mt-8 text-3xl">{title}</h1>
      {sub && <p className="mt-2 text-muted">{sub}</p>}
      <div className="card mt-6 p-5">{children}</div>
    </main>
  );
}
