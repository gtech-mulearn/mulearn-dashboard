/**
 * Account Settings Modal
 *
 * 📍 src/features/profile/components/account-settings-modal.tsx
 *
 * Modal dialog for account settings (change password, logout, etc).
 */

"use client";

import { useQueryClient } from "@tanstack/react-query";
import { KeyRound, LogOut, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { announceSignedOut, authStore } from "@/lib/auth";
import { useUIStore } from "@/stores/ui-store";

interface AccountSettingsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AccountSettingsModal({
  open,
  onOpenChange,
}: AccountSettingsModalProps) {
  const router = useRouter();
  const queryClient = useQueryClient();

  const handleLogout = async () => {
    try {
      // Sign out on the server first: the route sends the refresh token to the
      // backend's logout and clears the HttpOnly what's-new and tour cookies,
      // which the page can't. The token cookies are readable
      // (lib/auth/token-cookies.ts), so clearTokens() below removes them even
      // when the server can't be reached: a refresh token left behind would let
      // the proxy refresh and bounce /login back to /dashboard.
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      toast.error("Couldn't reach the server, logging out locally");
    } finally {
      await authStore.clearTokens();
      announceSignedOut();
      useUIStore.getState().resetUI();
      queryClient.clear();
      toast.success("Logged out successfully");
      onOpenChange(false);
      // Hard redirect so the proxy re-evaluates with the cookies actually gone.
      window.location.href = "/login";
    }
  };

  const handleChangePassword = () => {
    onOpenChange(false);
    router.push("/dashboard/settings/account");
  };

  const settingsItems = [
    {
      id: "password",
      icon: KeyRound,
      label: "Change Password",
      description: "Update your account password",
      onClick: handleChangePassword,
      variant: "default" as const,
    },
    // {
    //   id: "privacy",
    //   icon: Shield,
    //   label: "Privacy Settings",
    //   description: "Manage your data and privacy",
    //   onClick: () => toast.info("Coming soon"),
    //   variant: "default" as const,
    // },
    {
      id: "logout",
      icon: LogOut,
      label: "Sign Out",
      description: "Sign out of your account",
      onClick: handleLogout,
      variant: "warning" as const,
    },
    {
      id: "delete",
      icon: Trash2,
      label: "Delete Account",
      description: "Permanently delete your account",
      onClick: () => toast.info("Contact support to delete your account"),
      variant: "danger" as const,
    },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex flex-col gap-0 p-0 sm:max-w-md">
        <DialogHeader className="shrink-0 px-6 pt-6 pb-4">
          <DialogTitle>Account Settings</DialogTitle>
          <DialogDescription className="sr-only">
            Manage your account credentials, security settings, and data.
          </DialogDescription>
        </DialogHeader>

        <div className="overflow-y-auto px-6 py-4 space-y-2">
          {settingsItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className={`flex w-full items-center gap-3 rounded-xl p-3 text-left transition-colors ${
                item.variant === "danger"
                  ? "text-destructive hover:bg-destructive/10"
                  : item.variant === "warning"
                    ? "text-warning hover:bg-warning/10"
                    : "text-foreground hover:bg-muted"
              }`}
            >
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-lg ${
                  item.variant === "danger"
                    ? "bg-destructive/10"
                    : item.variant === "warning"
                      ? "bg-warning/10"
                      : "bg-muted"
                }`}
              >
                <item.icon className="h-5 w-5" />
              </div>
              <div>
                <p className="font-medium">{item.label}</p>
                <p
                  className={`text-xs ${
                    item.variant === "danger"
                      ? "text-destructive/70"
                      : item.variant === "warning"
                        ? "text-warning/70"
                        : "text-muted-foreground"
                  }`}
                >
                  {item.description}
                </p>
              </div>
            </button>
          ))}
        </div>

        {/* Close Button */}
        <div className="shrink-0 flex justify-end px-6 py-4 border-t border-border">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
