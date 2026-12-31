/**
 * Forgot Password Client Component
 *
 * 📍 src/app/(auth)/forgot-password/forgot-password-client.tsx
 */

"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ForgotPasswordForm, useForgotPassword } from "@/features/auth";

export function ForgotPasswordClient() {
  const [isSuccess, setIsSuccess] = useState(false);
  const forgotPassword = useForgotPassword();

  const handleSubmit = async (emailOrMuid: string) => {
    try {
      await forgotPassword.mutateAsync(emailOrMuid);
      setIsSuccess(true);
      toast.success("If an account exists, we've sent a reset link.");
    } catch {}
  };

  return (
    <ForgotPasswordForm
      onSubmit={handleSubmit}
      isLoading={forgotPassword.isPending}
      isSuccess={isSuccess}
    />
  );
}
