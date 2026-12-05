"use server";

import { createPublicClient } from "@/lib/supabase/public";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { cargoReference, checkSubmission, type CargoError, type CargoKind } from "@/lib/cargo";

export type CargoFormState = { ok: true; reference: string } | { ok: false; error: CargoError } | undefined;

/** Saves an Air Cargo Order or Air Cargo Freight request and returns its reference number. */
export async function submitCargoRequest(_prev: CargoFormState, formData: FormData): Promise<CargoFormState> {
  const kind = formData.get("kind") as CargoKind;
  if (kind !== "order" && kind !== "freight") return { ok: false, error: "generic" };

  // Hidden field that people never see. Bots fill it in; they get a polite answer and nothing is saved.
  if (String(formData.get("website") ?? "").trim()) return { ok: true, reference: cargoReference(kind, 0) };

  const checked = checkSubmission(kind, formData);
  if ("error" in checked) return { ok: false, error: checked.error };
  if (!isSupabaseConfigured) return { ok: false, error: "notConfigured" };

  const d = checked.data;
  const { data: id, error } = await createPublicClient().rpc("submit_cargo_request", {
    p_kind: d.kind,
    p_name: d.name,
    p_phone: d.phone,
    p_email: d.email,
    p_locale: d.locale,
    p_from: d.from,
    p_to: d.to,
    p_items: d.items,
    p_notes: d.notes,
    p_photos: d.photos,
  });

  if (error || typeof id !== "number") {
    console.error(`Could not save ${kind} request: ${error?.message ?? "no id returned"}`);
    return { ok: false, error: error?.message.includes("too many requests") ? "rateLimit" : "generic" };
  }
  return { ok: true, reference: cargoReference(kind, id) };
}
