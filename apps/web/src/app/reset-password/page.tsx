import type { Metadata } from "next";
import { Suspense } from "react";
import ResetPasswordForm from "@/components/ResetPasswordForm";
import { PageFrame } from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "Choose a new password · Cardmaxxer",
  description: "Choose a new password for your Cardmaxxer account.",
};

export default function ResetPasswordPage() {
  return (
    <PageFrame>
      <Suspense
        fallback={
          <div className="h-80 animate-pulse rounded-3xl bg-white motion-reduce:animate-none" role="status" aria-live="polite">
            <p className="sr-only">Loading password reset</p>
          </div>
        }
      >
        <ResetPasswordForm />
      </Suspense>
    </PageFrame>
  );
}
