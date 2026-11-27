import { Suspense } from "react";
import { SetOrResetPasswordForm } from "@/components/SetOrResetPasswordForm";

export const metadata = {
  title: "Reset Password",
};

export default function ResetPasswordPage() {
  return (
    <div className="min-h-[75vh] bg-surface py-14 px-4 flex items-center justify-center">
      <Suspense fallback={<div>Loading...</div>}>
        <SetOrResetPasswordForm mode="reset" />
      </Suspense>
    </div>
  );
}
