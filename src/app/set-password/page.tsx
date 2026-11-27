import { Suspense } from "react";
import { SetOrResetPasswordForm } from "@/components/SetOrResetPasswordForm";

export const metadata = {
  title: "Set Account Password",
};

export default function SetPasswordInvitePage() {
  return (
    <div className="min-h-[75vh] bg-surface py-14 px-4 flex items-center justify-center">
      <Suspense fallback={<div>Loading activation form...</div>}>
        <SetOrResetPasswordForm mode="invite" />
      </Suspense>
    </div>
  );
}
