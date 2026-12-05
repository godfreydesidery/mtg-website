"use client";

import { useActionState, useState } from "react";
import { Spinner } from "@/components/spinner";
import { fieldLabel, input, primaryButton } from "@/components/form-ui";
import type { Dictionary } from "@/lib/i18n";
import { submitPaymentReference } from "../actions";

/** Small "Copy" button next to a Lipa Number, account number or order number. */
export function CopyButton({ value, labels }: { value: string; labels: { copy: string; copied: string } }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          // Clipboard blocked: the value is on screen to copy by hand.
        }
      }}
      className="shrink-0 rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-semibold text-navy-700 hover:border-navy-600"
    >
      <span aria-live="polite">{copied ? `✓ ${labels.copied}` : labels.copy}</span>
    </button>
  );
}

/** "Already paid?": the customer types the transaction ID. */
export function PaymentReferenceForm({ token, current, t }: { token: string; current: string; t: Dictionary["order"] }) {
  const [state, action, sending] = useActionState(submitPaymentReference, undefined);
  const error = state && !state.ok ? (state.error === "short" ? t.refError : t.refGeneric) : "";
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="token" value={token} />
      {current && (
        <p className="rounded-xl bg-leaf-50 p-3 text-sm text-leaf-700">
          {t.refShown} <strong className="font-mono">{current}</strong>
          <br />
          <span className="text-muted">{t.changeRef}</span>
        </p>
      )}
      <label className="block">
        <span className={fieldLabel}>{t.transactionId}</span>
        <input
          name="reference"
          required
          minLength={4}
          maxLength={60}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder={t.transactionPlaceholder}
          className={`${input} font-mono uppercase`}
        />
      </label>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-800">{error}</p>}
      {state?.ok && !sending && <p role="status" className="text-sm font-semibold text-leaf-700">✓ {t.refSaved}</p>}
      <button type="submit" disabled={sending} className={`${primaryButton} w-full sm:w-auto`}>
        {sending ? <><Spinner /> {t.sending}</> : t.submitRef}
      </button>
    </form>
  );
}
