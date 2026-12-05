import type { Metadata } from "next";
import Link from "@/components/app-link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { whatsappNumber } from "@/lib/cargo";
import { formatPrice, site } from "@/lib/site";
import { ORDER_COLUMNS, orderReference, type ShopOrder } from "@/lib/shop";
import { MailIcon, PhoneIcon, WhatsAppIcon } from "@/components/icons";
import { secondaryButton } from "../../../ui";
import { formatWhen } from "../../../format";
import { OrderStatusBadge } from "../status-badge";
import { OrderControls } from "./order-controls";

export const metadata: Metadata = { title: "Order" };

const box = "rounded-2xl border border-line bg-white p-4 sm:p-6";

const replyText = {
  en: {
    whatsapp: (name: string, ref: string) => `Hello ${name}, this is MTG about your order ${ref}.`,
    subject: (ref: string) => `Your MTG order ${ref}`,
  },
  sw: {
    whatsapp: (name: string, ref: string) => `Habari ${name}, ni MTG kuhusu oda yako ${ref}.`,
    subject: (ref: string) => `Oda yako ya MTG ${ref}`,
  },
};

export default async function AdminOrderPage(props: PageProps<"/admin/orders/[id]">) {
  const { supabase } = await requireAdmin();
  const { id } = await props.params;
  if (!/^\d+$/.test(id)) notFound();

  const { data } = await supabase.from("shop_orders").select(ORDER_COLUMNS).eq("id", Number(id)).maybeSingle();
  if (!data) notFound();
  const order = data as ShopOrder;
  const ref = orderReference(order.id);
  const reply = replyText[order.locale] ?? replyText.en;
  const customerLink = `${site.url}/${order.locale}/orders/${order.token}`;

  const contact = [
    { icon: <WhatsAppIcon className="size-4" />, label: "WhatsApp", href: `https://wa.me/${whatsappNumber(order.phone)}?text=${encodeURIComponent(reply.whatsapp(order.name.split(" ")[0], ref))}` },
    { icon: <PhoneIcon className="size-4" />, label: "Call", href: `tel:${order.phone.replace(/[^\d+]/g, "")}` },
    { icon: <MailIcon className="size-4" />, label: "Email", href: `mailto:${order.email}?subject=${encodeURIComponent(reply.subject(ref))}` },
  ];

  return (
    <>
      <Link href="/admin/orders" className="text-sm font-semibold text-navy-600 hover:underline">← All orders</Link>
      <div className="mb-5 mt-2 flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-black text-ink">{ref}</h1>
        <OrderStatusBadge status={order.status} />
        <span className="text-xl font-extrabold text-navy-700">{formatPrice(order.total)}</span>
        <span className="w-full text-sm text-muted">
          Placed {formatWhen(order.created_at)} · {order.locale === "sw" ? "in Swahili" : "in English"}
          {order.paid_at && <> · paid {formatWhen(order.paid_at)}</>}
        </span>
      </div>

      <div className="space-y-4">
        <section className={`${box} ${order.status === "payment_submitted" ? "border-leaf-500 ring-2 ring-leaf-100" : ""}`}>
          <h2 className="font-bold text-ink">Payment</h2>
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
            <div><dt className="text-muted">Method</dt><dd className="font-semibold text-ink">{order.payment_method === "lipa" ? "Lipa Number" : "Bank"}</dd></div>
            <div><dt className="text-muted">Amount</dt><dd className="font-semibold text-ink">{formatPrice(order.total)}</dd></div>
            <div>
              <dt className="text-muted">Transaction ID from customer</dt>
              <dd className="font-mono text-base font-bold text-ink">{order.payment_reference || <span className="font-sans text-sm font-normal text-muted">Not sent yet</span>}</dd>
            </div>
          </dl>
          {order.status === "payment_submitted" && (
            <p className="mt-3 rounded-xl bg-leaf-50 p-3 text-sm text-leaf-700">
              Find this transaction ID and amount in your {order.payment_method === "lipa" ? "Lipa Number" : "bank"} statement. If it’s there, set the status to <strong>Paid</strong> below.
            </p>
          )}
        </section>

        <section className={box}>
          <h2 className="font-bold text-ink">Customer</h2>
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
            <div><dt className="text-muted">Name</dt><dd className="font-semibold text-ink">{order.name}</dd></div>
            <div><dt className="text-muted">Phone</dt><dd className="font-semibold text-ink">{order.phone}</dd></div>
            <div><dt className="text-muted">Email</dt><dd className="break-all font-semibold text-ink">{order.email}</dd></div>
          </dl>
          <p className="mt-3 text-sm">
            <span className="text-muted">{order.delivery === "pickup" ? "Picks up at the shop" : "Deliver to: "}</span>
            {order.delivery === "delivery" && <strong className="text-ink">{order.address}</strong>}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {contact.map((c) => (
              <a key={c.label} href={c.href} target={c.label === "WhatsApp" ? "_blank" : undefined} rel="noreferrer" className={secondaryButton}>
                {c.icon} {c.label}
              </a>
            ))}
          </div>
        </section>

        <section className={box}>
          <h2 className="font-bold text-ink">Items</h2>
          <ul className="mt-3 divide-y divide-line">
            {order.items.map((item) => (
              <li key={item.product_id} className="flex items-start justify-between gap-3 py-2.5 text-sm">
                <span>
                  <Link href={`/admin/products/${item.product_id}`} className="font-semibold text-ink hover:underline">{item.name}</Link>
                  <span className="block text-muted">{item.qty} × {formatPrice(item.price)}</span>
                </span>
                <span className="shrink-0 font-semibold text-ink">{formatPrice(item.price * item.qty)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex items-center justify-between border-t border-line pt-3">
            <span className="font-semibold text-ink">Total (delivery not included)</span>
            <span className="text-lg font-extrabold text-navy-700">{formatPrice(order.total)}</span>
          </div>
          <p className="mt-1 text-xs text-muted">Prices as they were when the order was placed.</p>
        </section>

        {order.notes && (
          <section className={box}>
            <h2 className="font-bold text-ink">Customer’s note</h2>
            <p className="mt-2 whitespace-pre-line text-sm text-ink">{order.notes}</p>
          </section>
        )}

        <OrderControls id={order.id} status={order.status} adminNotes={order.admin_notes} reference={ref} customerLink={customerLink} />
      </div>
    </>
  );
}
