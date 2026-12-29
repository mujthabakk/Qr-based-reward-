"use client";
import { useRouter } from "next/navigation";
import { OtpLogin } from "@/components/otp-login";

export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  return <OtpLogin onDone={() => { router.replace(next); router.refresh(); }} />;
}
