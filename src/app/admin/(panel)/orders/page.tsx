import type { Metadata } from "next";
import Link from "@/components/app-link";
import { requireAdmin } from "@/lib/admin";
import { formatPrice } from "@/lib/site";
import { ORDER_COLUMNS, orderReference, type ShopOrder } from "@/lib/shop";
import { inputClass, secondaryButton } from "../../ui";
import { formatWhen } from "../../format";
import { OrderStatusBadge } from "./status-badge";

export const metadata: Metadata = { title: "Orders" };

const TABS = [
  { value: "open", label: "To do", statuses: ["payment_submitted", "awaiting_payment", "paid"] },
  { value: "check", label: "Payment to check", statuses: ["payment_submitted"] },
  { value: "delivered", label: "Delivered", statuses: ["delivered"] },
  { value: "cancelled", label: "Cancelled", statuses: ["cancelled"] },
  { value: "all", label: "All", statuses: null },
] as const;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim() ?? "";

export default async function AdminOrdersPage(props: PageProps<"/admin/orders">) {
  const { supabase } = await requireAdmin();
  const params = await props.searchParams;
  const tab = TABS.find((s) => s.value === first(params.status)) ?? TABS[0];
  const q = first(params.q);

  let query = supabase.from("shop_orders").select(ORDER_COLUMNS).order("created_at", { ascending: false }).limit(200);
  if (tab.statuses) query = query.in("status", [...tab.statuses]);
  if (q) {
    const id = q.match(/^(?:mtg[-\s]?)?(\d+)$/i)?.[1];
    // Quotes, wildcards and backslashes would change the "or" filter, so they are taken out of the search words.
    const like = `"%${q.replace(/["%*\\]/g, " ").trim()}%"`;
    query = id ? query.eq("id", Number(id)) : query.or(`name.ilike.${like},phone.ilike.${like},email.ilike.${like},payment_reference.ilike.${like}`);
  }
  const [{ data, error }, { data: settings }] = await Promise.all([
    query,
    supabase.from("payment_settings").select("lipa_number, bank_account_number").eq("id", 1).maybeSingle(),
  ]);
  const orders = (data ?? []) as ShopOrder[];
  const noPaymentDetails = !settings?.lipa_number?.trim() && !settings?.bank_account_number?.trim();

  const href = (status: string) => {
    const sp = new URLSearchParams();
    if (status !== "open") sp.set("status", status);
    if (q) sp.set("q", q);
    const s = sp.toString();
    return s ? `/admin/orders?${s}` : "/admin/orders";
  };
  const pill = (active: boolean) =>
    `rounded-full px-3 py-1.5 text-sm font-semibold ${active ? "bg-navy-700 text-white" : "bg-white text-ink ring-1 ring-line hover:ring-navy-600"}`;

  return (
    <>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-ink">Orders</h1>
          <p className="text-sm text-muted">From the website’s cart. Check each payment, then mark the order Paid.</p>
        </div>
        <Link href="/admin/settings" className="text-sm font-semibold text-navy-600 hover:underline">Payment details →</Link>
      </div>

      {noPaymentDetails && (
        <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          <strong>No payment details yet.</strong> Customers are told the details will follow. <Link href="/admin/settings" className="font-semibold underline">Add your Lipa Number or bank account</Link>.
        </p>
      )}

      {first(params.deleted) && <p role="status" className="mb-4 rounded-xl bg-leaf-50 p-3 text-sm font-semibold text-leaf-700">Order deleted.</p>}

      <div className="mb-3 flex flex-wrap gap-2">
        {TABS.map((s) => (
          <Link key={s.value} href={href(s.value)} className={pill(s.value === tab.value)}>{s.label}</Link>
        ))}
      </div>

      <form action="/admin/orders" className="mb-4 flex gap-2">
        {tab.value !== "open" && <input type="hidden" name="status" value={tab.value} />}
        <input type="search" name="q" defaultValue={q} placeholder="Order (MTG-1001), name, phone, email or transaction ID" aria-label="Find an order" className={inputClass} />
        <button className={`${secondaryButton} h-12 px-4`}>Find</button>
      </form>

      {error && <p className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error.message}</p>}

      {orders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-white p-10 text-center">
          <p className="font-semibold text-ink">{q ? "No orders match your search." : "No orders here."}</p>
          <p className="mt-1 text-sm text-muted">New orders from the website appear here straight away.</p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {orders.map((o) => (
            <li key={o.id}>
              <Link
                href={`/admin/orders/${o.id}`}
                className={`block rounded-2xl border bg-white p-4 hover:border-navy-600 ${o.status === "payment_submitted" ? "border-leaf-500" : "border-line"}`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-black text-navy-700">{orderReference(o.id)}</span>
                  <OrderStatusBadge status={o.status} />
                  <span className="font-bold text-ink">{formatPrice(o.total)}</span>
                  <span className="ml-auto text-xs text-muted">{formatWhen(o.created_at)}</span>
                </div>
                <p className="mt-1.5 font-semibold text-ink">
                  {o.name} <span className="font-normal text-muted">· {o.phone}</span>
                </p>
                <p className="truncate text-sm text-muted">
                  {o.items.length} item{o.items.length === 1 ? "" : "s"} · {o.delivery === "pickup" ? "Pickup" : "Delivery"} ·{" "}
                  {o.payment_method === "lipa" ? "Lipa Number" : "Bank"}
                  {o.payment_reference && <> · ID <span className="font-mono">{o.payment_reference}</span></>}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
