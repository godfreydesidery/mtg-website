"use client";

import { useActionState, useTransition } from "react";
import { Spinner } from "@/components/spinner";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/shop";
import { deleteOrder, updateOrder } from "../../../actions";
import { dangerButton, inputClass, primaryButton } from "../../../ui";

/** Status, MTG's own notes, the customer's order link, and delete. */
export function OrderControls({
  id,
  status,
  adminNotes,
  reference,
  customerLink,
}: {
  id: number;
  status: OrderStatus;
  adminNotes: string;
  reference: string;
  customerLink: string;
}) {
  const [state, action, saving] = useActionState(updateOrder.bind(null, id), undefined);
  const [deleting, startDelete] = useTransition();

  const remove = () => {
    if (confirm(`Delete order ${reference} permanently?\n\nTip: set the status to "Cancelled" instead to keep a record.`)) {
      startDelete(() => deleteOrder(id));
    }
  };

  return (
    <section className="rounded-2xl border border-line bg-white p-4 sm:p-6">
      <h2 className="font-bold text-ink">Follow-up</h2>
      <form action={action} className="mt-3 space-y-4">
        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-ink">Status</legend>
          <div className="flex flex-wrap gap-2">
            {ORDER_STATUSES.map((s) => (
              <label
                key={s.value}
                className="cursor-pointer rounded-xl border border-line px-3.5 py-2 text-sm font-semibold text-ink has-[:checked]:border-navy-700 has-[:checked]:bg-navy-700 has-[:checked]:text-white"
              >
                <input type="radio" name="status" value={s.value} defaultChecked={s.value === status} className="sr-only" />
                {s.label}
              </label>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted">Setting <strong>Paid</strong> emails the customer that their payment is confirmed.</p>
        </fieldset>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-ink">Notes for MTG (the customer never sees these)</span>
          <textarea
            name="admin_notes"
            rows={3}
            defaultValue={adminNotes}
            maxLength={5000}
            placeholder="e.g. Delivery TSh 5,000 agreed on WhatsApp. Sent with boda on 7 Dec."
            className={`${inputClass} h-auto py-3`}
          />
        </label>
        {state?.error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-800">{state.error}</p>}
        {state?.ok && !saving && <p role="status" className="text-sm font-semibold text-leaf-700">{state.ok}</p>}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button type="submit" disabled={saving} className={primaryButton}>
            {saving ? <><Spinner /> Saving…</> : "Save"}
          </button>
          <button type="button" onClick={remove} disabled={deleting} className={dangerButton}>
            {deleting ? <><Spinner /> Deleting…</> : "Delete order"}
          </button>
        </div>
      </form>
      <p className="mt-5 border-t border-line pt-4 text-xs text-muted">
        Customer’s order page (private link, also in their email):{" "}
        <a href={customerLink} target="_blank" rel="noreferrer" className="break-all font-semibold text-navy-600 hover:underline">{customerLink}</a>
      </p>
    </section>
  );
}
