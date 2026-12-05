"use client";

import { useActionState } from "react";
import { Spinner } from "@/components/spinner";
import type { PaymentSettings } from "@/lib/shop";
import { savePaymentSettings } from "../../actions";
import { inputClass, primaryButton } from "../../ui";

const box = "space-y-4 rounded-2xl border border-line bg-white p-4 sm:p-6";

export function SettingsForm({ settings }: { settings: PaymentSettings }) {
  const [state, action, saving] = useActionState(savePaymentSettings, undefined);
  const field = (name: keyof PaymentSettings, label: string, placeholder = "", mono = false) => (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-ink">{label}</span>
      <input name={name} defaultValue={settings[name]} maxLength={200} placeholder={placeholder} className={`${inputClass} ${mono ? "font-mono" : ""}`} />
    </label>
  );

  return (
    <form action={action} className="space-y-5">
      <section className={box}>
        <h2 className="font-bold text-ink">Lipa Number (mobile money)</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {field("lipa_number", "Lipa Number", "e.g. 123456", true)}
          {field("lipa_name", "Registered name", "As customers see it when paying")}
        </div>
        {field("lipa_note", "Which networks? (optional)", "e.g. M-Pesa, Mixx by Yas, Airtel Money")}
      </section>

      <section className={box}>
        <h2 className="font-bold text-ink">Bank account</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {field("bank_name", "Bank", "e.g. CRDB Bank")}
          {field("bank_branch", "Branch (optional)", "e.g. Kijitonyama")}
          {field("bank_account_name", "Account name", "e.g. MTG General Store and Logistics")}
          {field("bank_account_number", "Account number", "", true)}
        </div>
      </section>

      {state?.error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-800">{state.error}</p>}
      {state?.ok && !saving && <p role="status" className="rounded-xl bg-leaf-50 p-3 text-sm font-semibold text-leaf-700">{state.ok}</p>}

      <button type="submit" disabled={saving} className={primaryButton}>
        {saving ? <><Spinner /> Saving…</> : "Save payment details"}
      </button>
    </form>
  );
}
