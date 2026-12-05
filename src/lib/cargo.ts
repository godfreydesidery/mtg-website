// Air cargo requests (the Air Cargo Order and Air Cargo Freight forms):
// shared types, reference numbers, weight sums and form checks.
// Used by the website forms, their server action and the admin panel.

export type CargoKind = "order" | "freight";
export type CargoStatus = "new" | "in_progress" | "done" | "cancelled";

export const CARGO_STATUSES: { value: CargoStatus; label: string }[] = [
  { value: "new", label: "New" },
  { value: "in_progress", label: "In progress" },
  { value: "done", label: "Done" },
  { value: "cancelled", label: "Cancelled" },
];

/** One thing the customer wants MTG to buy and bring. */
export type OrderItem = { name: string; qty: number; link: string; photos: string[] };

/** One line of cargo to ship. Sizes in cm, weight in kg for ONE piece. */
export type FreightItem = { description: string; pieces: number; length: number; width: number; height: number; weight: number };

export type CargoRequest = {
  id: number;
  kind: CargoKind;
  status: CargoStatus;
  name: string;
  phone: string;
  email: string;
  locale: "en" | "sw";
  from_place: string | null;
  to_place: string | null;
  items: (OrderItem | FreightItem)[];
  photos: string[];
  notes: string;
  admin_notes: string;
  created_at: string;
};

export const CARGO_COLUMNS =
  "id, kind, status, name, phone, email, locale, from_place, to_place, items, photos, notes, admin_notes, created_at";

export const CARGO_PHOTO_BUCKET = "cargo-photos";
export const MAX_ITEMS = 30;
export const MAX_PHOTOS_PER_ITEM = 3;

/** "AO-1001" for an order, "AF-1001" for freight. */
export function cargoReference(kind: CargoKind, id: number) {
  return `${kind === "order" ? "AO" : "AF"}-${id}`;
}

/** Turns "AO-1001", "ao1001" or "1001" into 1001 (for the admin search box). */
export function idFromReference(text: string) {
  const match = text.trim().match(/^(?:a[of][-\s]?)?(\d+)$/i);
  return match ? Number(match[1]) : null;
}

// Airlines charge the higher of the real weight and the "volume weight"
// (length × width × height in cm ÷ 6000), so bulky light cargo costs more.
export const VOLUME_DIVISOR = 6000;

export function freightTotals(items: Pick<FreightItem, "pieces" | "length" | "width" | "height" | "weight">[]) {
  let pieces = 0;
  let actual = 0;
  let volume = 0;
  for (const item of items) {
    const n = Number(item.pieces) || 0;
    pieces += n;
    actual += n * (Number(item.weight) || 0);
    volume += (n * (Number(item.length) || 0) * (Number(item.width) || 0) * (Number(item.height) || 0)) / VOLUME_DIVISOR;
  }
  return { pieces, actual, volume, chargeable: Math.max(actual, volume) };
}

const kg = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
export const formatKg = (value: number) => `${kg.format(value)} kg`;

/** WhatsApp number from what the customer typed: "0712 345 678" → "255712345678". */
export function whatsappNumber(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) return `255${digits.slice(1)}`;
  if (digits.length === 9) return `255${digits}`;
  return digits;
}

// ---------------------------------------------------------------------------
// Form checks. The server action runs these; the database checks again.
// Each problem is a key into the form's error messages (t.cargo.errors).
// ---------------------------------------------------------------------------
export type CargoError =
  | "name"
  | "phone"
  | "email"
  | "items"
  | "route"
  | "notes"
  | "photos"
  | "rateLimit"
  | "notConfigured"
  | "generic";

export type CargoSubmission = {
  kind: CargoKind;
  name: string;
  phone: string;
  email: string;
  locale: "en" | "sw";
  from: string | null;
  to: string | null;
  items: OrderItem[] | FreightItem[];
  photos: string[];
  notes: string;
};

const PHOTO_PATH = /^incoming\/[0-9a-f-]{36}\.jpg$/;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const text = (value: unknown, max: number) => String(value ?? "").trim().slice(0, max);

function positive(value: unknown, max: number, whole = false) {
  const n = Number(String(value ?? "").replace(",", "."));
  if (!Number.isFinite(n) || n <= 0 || n > max) return null;
  return whole ? (Number.isInteger(n) ? n : null) : Math.round(n * 100) / 100;
}

function parseJsonArray(raw: unknown): unknown[] {
  try {
    const value = JSON.parse(String(raw ?? "[]"));
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function checkOrderItems(raw: unknown[]): OrderItem[] | null {
  const items: OrderItem[] = [];
  for (const row of raw) {
    const r = (row ?? {}) as Record<string, unknown>;
    const name = text(r.name, 200);
    const link = text(r.link, 500);
    const photos = Array.isArray(r.photos) ? r.photos.filter((p): p is string => typeof p === "string") : [];
    if (!name && !link && photos.length === 0) continue; // empty row
    const qty = positive(r.qty, 100000, true);
    if (!name || !qty) return null;
    if (link && !/^https?:\/\/\S+$/i.test(link)) return null;
    if (photos.length > MAX_PHOTOS_PER_ITEM || photos.some((p) => !PHOTO_PATH.test(p))) return null;
    items.push({ name, qty, link, photos });
  }
  return items;
}

function checkFreightItems(raw: unknown[]): FreightItem[] | null {
  const items: FreightItem[] = [];
  for (const row of raw) {
    const r = (row ?? {}) as Record<string, unknown>;
    const description = text(r.description, 200);
    const filled = [r.pieces, r.length, r.width, r.height, r.weight].some((v) => String(v ?? "").trim() !== "");
    if (!description && !filled) continue; // empty row
    const pieces = positive(r.pieces, 100000, true);
    const length = positive(r.length, 1000);
    const width = positive(r.width, 1000);
    const height = positive(r.height, 1000);
    const weight = positive(r.weight, 10000);
    if (!description || !pieces || !length || !width || !height || !weight) return null;
    items.push({ description, pieces, length, width, height, weight });
  }
  return items;
}

/** Reads and checks a submitted form. Returns the clean data, or which part is wrong. */
export function checkSubmission(kind: CargoKind, formData: FormData): { data: CargoSubmission } | { error: CargoError } {
  const name = text(formData.get("name"), 120);
  const phone = text(formData.get("phone"), 30);
  const email = text(formData.get("email"), 200).toLowerCase();
  const notes = String(formData.get("notes") ?? "").trim();

  if (name.length < 2) return { error: "name" };
  if (!/^\+?[\d\s()-]{7,20}$/.test(phone) || phone.replace(/\D/g, "").length < 7) return { error: "phone" };
  if (!EMAIL.test(email)) return { error: "email" };
  if (notes.length > 2000) return { error: "notes" };

  const raw = parseJsonArray(formData.get("items"));
  const items = kind === "order" ? checkOrderItems(raw) : checkFreightItems(raw);
  if (!items || items.length === 0 || items.length > MAX_ITEMS) return { error: "items" };

  let from: string | null = null;
  let to: string | null = null;
  if (kind === "freight") {
    from = text(formData.get("from"), 120);
    to = text(formData.get("to"), 120);
    if (from.length < 2 || to.length < 2) return { error: "route" };
  }

  const photos = kind === "order" ? (items as OrderItem[]).flatMap((i) => i.photos) : [];

  return {
    data: {
      kind,
      name,
      phone,
      email,
      locale: formData.get("locale") === "sw" ? "sw" : "en",
      from,
      to,
      items,
      photos,
      notes,
    },
  };
}
