import type { Metadata } from "next";
import { Suspense } from "react";
import LoginForm from "@/components/LoginForm";
import { PageFrame } from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "Sign up or log in · Cardmaxxer",
  description: "Sign up or log in on this device to add your cards. No card numbers and no bank login.",
};

export default function LoginPage() {
  return (
    <PageFrame>
      <Suspense
        fallback={
          <div className="h-80 animate-pulse rounded-3xl bg-white motion-reduce:animate-none" role="status" aria-live="polite">
            <p className="sr-only">Loading sign up</p>
          </div>
        }
      >
        <LoginForm />
      </Suspense>
    </PageFrame>
  );
}
