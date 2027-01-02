// Shop orders (cart checkout with manual payment): shared types, order
// numbers and form checks. Used by the cart page, its server actions, the
// order page, the emails and the admin panel.

export type OrderStatus = "awaiting_payment" | "payment_submitted" | "paid" | "delivered" | "cancelled";
export type Delivery = "pickup" | "delivery";
export type PaymentMethod = "lipa" | "bank";

export const ORDER_STATUSES: { value: OrderStatus; label: string }[] = [
  { value: "awaiting_payment", label: "Awaiting payment" },
  { value: "payment_submitted", label: "Payment to check" },
  { value: "paid", label: "Paid" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
];

/** A line of an order, priced when the order was placed. */
export type OrderLine = { product_id: string; slug: string; name: string; price: number; qty: number };

/** What the customer's order page can see (no admin notes). */
export type PublicOrder = {
  id: number;
  status: OrderStatus;
  name: string;
  phone: string;
  email: string;
  locale: "en" | "sw";
  delivery: Delivery;
  address: string;
  notes: string;
  payment_method: PaymentMethod;
  payment_reference: string;
  items: OrderLine[];
  total: number;
  created_at: string;
};

export type ShopOrder = PublicOrder & { token: string; admin_notes: string; paid_at: string | null };

export const ORDER_COLUMNS =
  "id, token, status, name, phone, email, locale, delivery, address, notes, payment_method, payment_reference, items, total, admin_notes, paid_at, created_at";

export type PaymentSettings = {
  lipa_number: string;
  lipa_name: string;
  lipa_note: string;
  bank_name: string;
  bank_account_name: string;
  bank_account_number: string;
  bank_branch: string;
};

export const EMPTY_PAYMENT_SETTINGS: PaymentSettings = {
  lipa_number: "",
  lipa_name: "",
  lipa_note: "",
  bank_name: "",
  bank_account_name: "",
  bank_account_number: "",
  bank_branch: "",
};

export const hasLipa = (s: PaymentSettings) => Boolean(s.lipa_number.trim());
export const hasBank = (s: PaymentSettings) => Boolean(s.bank_account_number.trim());

/** WhatsApp number from what the customer typed: "0712 345 678" → "255712345678". */
export function whatsappNumber(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) return `255${digits.slice(1)}`;
  if (digits.length === 9) return `255${digits}`;
  return digits;
}

/** "MTG-1001". */
export const orderReference = (id: number) => `MTG-${id}`;

export const MAX_CART_LINES = 50;
export const MAX_QTY = 1000;

// ---------------------------------------------------------------------------
// Checkout form checks. The server action runs these; the database checks again.
// Each problem is a key into the checkout's error messages (t.checkout.errors).
// ---------------------------------------------------------------------------
export type CheckoutError =
  | "name"
  | "phone"
  | "email"
  | "address"
  | "notes"
  | "cart"
  | "unavailable"
  | "rateLimit"
  | "notConfigured"
  | "generic";

export type CheckoutData = {
  name: string;
  phone: string;
  email: string;
  locale: "en" | "sw";
  delivery: Delivery;
  address: string;
  notes: string;
  paymentMethod: PaymentMethod;
  items: { product_id: string; qty: number }[];
};

const UUID = /^[0-9a-f-]{36}$/;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const text = (value: unknown, max: number) => String(value ?? "").trim().slice(0, max);

export function checkCheckout(formData: FormData): { data: CheckoutData } | { error: CheckoutError } {
  const name = text(formData.get("name"), 120);
  const phone = text(formData.get("phone"), 30);
  const email = text(formData.get("email"), 200).toLowerCase();
  const delivery: Delivery = formData.get("delivery") === "delivery" ? "delivery" : "pickup";
  const address = delivery === "delivery" ? text(formData.get("address"), 500) : "";
  const notes = String(formData.get("notes") ?? "").trim();
  const paymentMethod: PaymentMethod = formData.get("payment_method") === "bank" ? "bank" : "lipa";

  if (name.length < 2) return { error: "name" };
  if (!/^\+?[\d\s()-]{7,20}$/.test(phone) || phone.replace(/\D/g, "").length < 7) return { error: "phone" };
  if (!EMAIL.test(email)) return { error: "email" };
  if (delivery === "delivery" && address.length < 5) return { error: "address" };
  if (notes.length > 2000) return { error: "notes" };

  let raw: unknown;
  try {
    raw = JSON.parse(String(formData.get("items") ?? "[]"));
  } catch {
    return { error: "cart" };
  }
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_CART_LINES) return { error: "cart" };
  const items: CheckoutData["items"] = [];
  for (const row of raw) {
    const r = (row ?? {}) as Record<string, unknown>;
    const qty = Number(r.qty);
    if (typeof r.product_id !== "string" || !UUID.test(r.product_id)) return { error: "cart" };
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) return { error: "cart" };
    items.push({ product_id: r.product_id, qty });
  }

  return {
    data: { name, phone, email, locale: formData.get("locale") === "sw" ? "sw" : "en", delivery, address, notes, paymentMethod, items },
  };
}
