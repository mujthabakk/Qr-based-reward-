import Link from "next/link";
import { Logo } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-4 p-6">
      <Logo />
      <h1 className="text-2xl">Page not found</h1>
      <p className="text-muted">ഈ page ഇല്ല. Check the address, or start again from the home page.</p>
      <Link href="/" className="btn btn-primary justify-self-start">Go to home page</Link>
    </main>
  );
}
