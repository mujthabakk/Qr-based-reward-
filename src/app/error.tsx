"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-4 p-6">
      <h1 className="text-2xl">Something went wrong</h1>
      <p className="text-muted">എന്തോ പിശക് പറ്റി. Your points and data are safe. Please try again.</p>
      <button className="btn btn-primary justify-self-start" onClick={reset}>Try again</button>
    </main>
  );
}
