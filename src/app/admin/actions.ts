"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { refresh, updateTag } from "next/cache";
import { requireAdmin } from "@/lib/admin";
import { createSessionClient } from "@/lib/supabase/server";
import { isSupabaseConfigured, PHOTO_BUCKET } from "@/lib/supabase/env";
import { slugify } from "@/lib/slug";
import { ORDER_COLUMNS, ORDER_STATUSES, orderReference, type OrderStatus, type ShopOrder } from "@/lib/shop";
import { CARGO_PHOTO_BUCKET, CARGO_STATUSES } from "@/lib/cargo";
import { isSlideColor } from "@/lib/slides";
import { paymentConfirmedCustomer } from "@/lib/shop-emails";
import { emailSettings, sendEmail } from "@/lib/email";

export type FormState = { error?: string; ok?: string } | undefined;

// ---------------------------------------------------------------------------
// Login
// ---------------------------------------------------------------------------
export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!isSupabaseConfigured) return { error: "The database is not connected yet. See README.md." };

  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password." };

  const supabase = await createSessionClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    console.error(`Admin login failed for ${email}: [${error.code ?? error.status}] ${error.message}`);
    return { error: loginErrorMessage(error.code, error.message) };
  }
  redirect("/admin");
}

// Supabase's reason for a failed login, in plain words, so a set-up problem
// (unconfirmed email, email login turned off) isn't mistaken for a typo.
function loginErrorMessage(code: string | undefined, message: string) {
  switch (code) {
    case "invalid_credentials":
      return "Wrong email or password.";
    case "email_not_confirmed":
      return "This email is not confirmed yet. Confirm it in Supabase (Authentication → Users).";
    case "email_provider_disabled":
      return "Email login is turned off in Supabase (Authentication → Sign In / Providers → Email).";
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return "Too many attempts. Wait a few minutes and try again.";
    default:
      return `Login failed: ${message}`;
  }
}

const MIN_PASSWORD = 8;

/** The logged-in admin changes their own password. The current one is asked for, so an unlocked phone isn't enough. */
export async function changePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, email } = await requireAdmin();
  const current = String(formData.get("current_password") ?? "");
  const next = String(formData.get("new_password") ?? "");
  if (!current) return { error: "Enter your current password." };
  if (next.length < MIN_PASSWORD) return { error: `The new password must have at least ${MIN_PASSWORD} characters.` };
  if (next !== String(formData.get("confirm_password") ?? "")) return { error: "The two new passwords are not the same." };
  if (next === current) return { error: "Choose a new password that is different from the current one." };

  // Logging in again checks the current password, and gives the fresh session
  // Supabase wants when "Secure password change" is on.
  const { error: loginError } = await supabase.auth.signInWithPassword({ email, password: current });
  if (loginError) {
    return { error: loginError.code === "invalid_credentials" ? "The current password is wrong." : loginErrorMessage(loginError.code, loginError.message) };
  }

  const { error } = await supabase.auth.updateUser({ password: next, current_password: current });
  if (error) {
    console.error(`Password change failed: [${error.code ?? error.status}] ${error.message}`);
    return { error: error.code === "weak_password" ? `Choose a stronger password. ${error.message}` : `Could not change the password: ${error.message}` };
  }

  // Anyone logged in elsewhere with the old password has to log in again.
  const { error: signOutError } = await supabase.auth.signOut({ scope: "others" });
  if (signOutError) {
    console.error(`Could not log out other devices: ${signOutError.message}`);
    return { ok: "Password changed, but your other devices could not be logged out." };
  }
  return { ok: "Password changed. Use the new one next time you log in." };
}

export async function signOut() {
  const supabase = await createSessionClient();
  await supabase.auth.signOut();
  redirect("/admin/login");
}

// ---------------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------------
function parseImages(raw: FormDataEntryValue | null): string[] {
  try {
    const value = JSON.parse(String(raw ?? "[]"));
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string").slice(0, 8) : [];
  } catch {
    return [];
  }
}

export async function saveProduct(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireAdmin();

  const id = String(formData.get("id") ?? "") || null;
  const name = String(formData.get("name") ?? "").trim();
  const priceRaw = String(formData.get("price") ?? "").replace(/[^\d]/g, "");
  const oldPriceRaw = String(formData.get("old_price") ?? "").replace(/[^\d]/g, "");
  const categoryRaw = String(formData.get("category_id") ?? "");
  const images = parseImages(formData.get("images"));

  if (!name) return { error: "Enter the product name." };
  if (images.length === 0) return { error: "Add at least one photo." };

  const fields = {
    name,
    price: priceRaw ? Number(priceRaw) : null,
    old_price: oldPriceRaw ? Number(oldPriceRaw) : null,
    category_id: categoryRaw ? Number(categoryRaw) : null,
    description: String(formData.get("description") ?? "").trim(),
    description_sw: String(formData.get("description_sw") ?? "").trim() || null,
    images,
    in_stock: formData.get("in_stock") === "on",
    is_featured: formData.get("is_featured") === "on",
    is_visible: formData.get("is_visible") === "on",
  };

  if (id) {
    const { data: old } = await supabase.from("products").select("images").eq("id", id).single();
    const { error } = await supabase.from("products").update(fields).eq("id", id);
    if (error) return { error: `Could not save: ${error.message}` };

    const removed = (old?.images ?? []).filter((path: string) => !images.includes(path));
    if (removed.length) await supabase.storage.from(PHOTO_BUCKET).remove(removed);
  } else {
    const base = slugify(name) || "product";
    const { data: taken } = await supabase.from("products").select("slug").like("slug", `${base}%`);
    const takenSet = new Set((taken ?? []).map((row) => row.slug));
    let slug = base;
    for (let n = 2; takenSet.has(slug); n++) slug = `${base}-${n}`;

    const { error } = await supabase.from("products").insert({ ...fields, slug });
    if (error) return { error: `Could not save: ${error.message}` };
  }

  updateTag("products");
  redirect("/admin?saved=1");
}

export async function setProductVisible(id: string, visible: boolean) {
  const { supabase } = await requireAdmin();
  await supabase.from("products").update({ is_visible: visible }).eq("id", id);
  updateTag("products");
  refresh();
}

export async function deleteProduct(id: string) {
  const { supabase } = await requireAdmin();
  const { data } = await supabase.from("products").delete().eq("id", id).select("images").single();
  if (data?.images?.length) await supabase.storage.from(PHOTO_BUCKET).remove(data.images);
  updateTag("products");
  refresh();
}

// ---------------------------------------------------------------------------
// Home page slides
// ---------------------------------------------------------------------------
const SLIDE_PHOTO = /^slides\/[0-9a-f-]{36}\.jpg$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export async function saveSlide(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireAdmin();
  const text = (name: string, max: number) => String(formData.get(name) ?? "").trim().slice(0, max);
  const date = (name: string) => (DATE.test(text(name, 10)) ? text(name, 10) : null);

  const id = Number(formData.get("id")) || null;
  const photo = text("photo", 100) || null;
  const color = text("color", 20);
  const fields = {
    section: formData.get("section") === "new" ? "new" : "sale",
    kicker: text("kicker", 60),
    kicker_sw: text("kicker_sw", 60),
    title: text("title", 80),
    title_sw: text("title_sw", 80),
    body: text("body", 160),
    body_sw: text("body_sw", 160),
    photo,
    color: isSlideColor(color) ? color : "red",
    starts_on: date("starts_on"),
    ends_on: date("ends_on"),
    is_active: formData.get("is_active") === "on",
  };
  if (!fields.title) return { error: "Enter the English title." };
  if (photo && !SLIDE_PHOTO.test(photo)) return { error: "Add the photo again." };
  if (fields.starts_on && fields.ends_on && fields.ends_on < fields.starts_on) {
    return { error: "The last day is before the first day." };
  }

  if (id) {
    const { data: old } = await supabase.from("mtg_slides").select("photo").eq("id", id).maybeSingle();
    if (!old) return { error: "This slide was deleted. Add it again." };
    const { error } = await supabase.from("mtg_slides").update(fields).eq("id", id);
    if (error) return { error: `Could not save: ${error.message}` };
    if (old.photo && old.photo !== photo) await supabase.storage.from(PHOTO_BUCKET).remove([old.photo]);
  } else {
    const { error } = await supabase.from("mtg_slides").insert(fields);
    if (error) return { error: `Could not save: ${error.message}` };
  }
  updateTag("slides");
  redirect("/admin/slides?saved=1");
}

export async function setSlideActive(id: number, is_active: boolean): Promise<FormState> {
  const { supabase } = await requireAdmin();
  const { error } = await supabase.from("mtg_slides").update({ is_active }).eq("id", id);
  if (error) return { error: `Could not save: ${error.message}` };
  updateTag("slides");
  refresh();
}

export async function deleteSlide(id: number): Promise<FormState> {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.from("mtg_slides").delete().eq("id", id).select("photo").maybeSingle();
  if (error) return { error: `Could not delete: ${error.message}` };
  if (data?.photo) await supabase.storage.from(PHOTO_BUCKET).remove([data.photo]);
  updateTag("slides");
  refresh();
}

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------
export async function addCategory(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireAdmin();
  const name = String(formData.get("name") ?? "").trim();
  const name_sw = String(formData.get("name_sw") ?? "").trim() || null;
  const slug = slugify(name);
  if (!slug) return { error: "Enter the English category name." };

  const { error } = await supabase.from("categories").insert({ name, name_sw, slug });
  if (error) return { error: error.code === "23505" ? "That category already exists." : error.message };
  updateTag("categories");
  refresh();
  return { ok: `Added "${name}".` };
}

export async function renameCategory(id: number, name: string, nameSw: string): Promise<FormState> {
  const { supabase } = await requireAdmin();
  const clean = name.trim();
  if (!clean) return { error: "The English name cannot be empty." };
  // The web address (slug) stays the same so shared links keep working.
  const { error } = await supabase
    .from("categories")
    .update({ name: clean, name_sw: nameSw.trim() || null })
    .eq("id", id);
  if (error) return { error: error.code === "23505" ? "That name is already used." : error.message };
  updateTag("categories");
  refresh();
  return { ok: "Renamed." };
}

export async function deleteCategory(id: number) {
  const { supabase } = await requireAdmin();
  // Products in this category stay, just without a category.
  await supabase.from("categories").delete().eq("id", id);
  updateTag("categories");
  updateTag("products");
  refresh();
}

// ---------------------------------------------------------------------------
// Air cargo requests (from the website's Air Cargo Order and Air Cargo Freight forms)
// ---------------------------------------------------------------------------
export async function updateCargoRequest(id: number, _prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireAdmin();
  const status = String(formData.get("status") ?? "");
  if (!CARGO_STATUSES.some((s) => s.value === status)) return { error: "Choose a status." };
  const admin_notes = String(formData.get("admin_notes") ?? "").trim().slice(0, 5000);

  const { error } = await supabase.from("mtg_cargo_requests").update({ status, admin_notes }).eq("id", id);
  if (error) return { error: `Could not save: ${error.message}` };
  refresh();
  return { ok: "Saved." };
}

export async function deleteCargoRequest(id: number) {
  const { supabase } = await requireAdmin();
  const { data } = await supabase.from("mtg_cargo_requests").delete().eq("id", id).select("photos").single();
  if (data?.photos?.length) await supabase.storage.from(CARGO_PHOTO_BUCKET).remove(data.photos);
  redirect("/admin/requests?deleted=1");
}

// ---------------------------------------------------------------------------
// Shop orders and payment settings
// ---------------------------------------------------------------------------
export async function updateOrder(id: number, _prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireAdmin();
  const status = String(formData.get("status") ?? "") as OrderStatus;
  if (!ORDER_STATUSES.some((s) => s.value === status)) return { error: "Choose a status." };
  const admin_notes = String(formData.get("admin_notes") ?? "").trim().slice(0, 5000);

  const { data: before } = await supabase.from("shop_orders").select("status, paid_at").eq("id", id).single();
  if (!before) return { error: "This order no longer exists." };
  const nowPaid = status === "paid" && before.status !== "paid" && before.status !== "delivered";

  const { data: order, error } = await supabase
    .from("shop_orders")
    .update({ status, admin_notes, ...(nowPaid && !before.paid_at ? { paid_at: new Date().toISOString() } : {}) })
    .eq("id", id)
    .select(ORDER_COLUMNS)
    .single();
  if (error || !order) return { error: `Could not save: ${error?.message ?? "not found"}` };

  // Marking an order paid tells the customer by email.
  if (nowPaid) {
    after(() => sendEmail(paymentConfirmedCustomer(order as ShopOrder, emailSettings.to), `payment confirmation for ${orderReference(id)}`));
  }
  refresh();
  return { ok: nowPaid && emailSettings.enabled ? "Saved. The customer is being emailed that their payment is confirmed." : "Saved." };
}

export async function deleteOrder(id: number) {
  const { supabase } = await requireAdmin();
  await supabase.from("shop_orders").delete().eq("id", id);
  redirect("/admin/orders?deleted=1");
}

const SETTING_FIELDS = ["lipa_number", "lipa_name", "lipa_note", "bank_name", "bank_account_name", "bank_account_number", "bank_branch"] as const;

export async function savePaymentSettings(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireAdmin();
  const fields = Object.fromEntries(SETTING_FIELDS.map((f) => [f, String(formData.get(f) ?? "").trim().slice(0, 200)]));
  const { error } = await supabase.from("payment_settings").update(fields).eq("id", 1);
  if (error) return { error: `Could not save: ${error.message}` };
  updateTag("payment-settings");
  refresh();
  return { ok: "Saved. Checkout and new order emails now show these details." };
}
