import type { Metadata } from "next";
import { LoginForm } from "@/features/auth/login-form";
import { safePath } from "@/lib/safe-path";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  return <LoginForm next={safePath((await searchParams).next)} />;
}
