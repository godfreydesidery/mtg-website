"use client";

import { useActionState } from "react";
import { Spinner } from "@/components/spinner";
import { changePassword } from "../../actions";
import { inputClass, primaryButton } from "../../ui";

export function PasswordForm({ email }: { email: string }) {
  const [state, action, saving] = useActionState(changePassword, undefined);
  const field = (name: string, label: string, autoComplete: string, minLength?: number) => (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-ink">{label}</span>
      <input name={name} type="password" required minLength={minLength} autoComplete={autoComplete} className={inputClass} />
    </label>
  );

  return (
    <form action={action} className="space-y-5">
      {/* Tells the phone's password manager which login to update. */}
      <input type="email" name="email" value={email} readOnly hidden autoComplete="username" />
      <section className="space-y-4 rounded-2xl border border-line bg-white p-4 sm:p-6">
        {field("current_password", "Current password", "current-password")}
        <div className="grid gap-4 sm:grid-cols-2">
          {field("new_password", "New password (at least 8 characters)", "new-password", 8)}
          {field("confirm_password", "New password again", "new-password", 8)}
        </div>
      </section>

      {state?.error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-800">{state.error}</p>}
      {state?.ok && !saving && <p role="status" className="rounded-xl bg-leaf-50 p-3 text-sm font-semibold text-leaf-700">{state.ok}</p>}

      <button type="submit" disabled={saving} className={primaryButton}>
        {saving ? <><Spinner /> Changing…</> : "Change password"}
      </button>
    </form>
  );
}
