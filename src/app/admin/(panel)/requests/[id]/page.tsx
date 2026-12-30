import type { Metadata } from "next";
import Link from "@/components/app-link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import {
  CARGO_COLUMNS,
  CARGO_PHOTO_BUCKET,
  cargoReference,
  formatKg,
  freightTotals,
  VOLUME_DIVISOR,
  type CargoRequest,
  type FreightItem,
  type OrderItem,
} from "@/lib/cargo";
import { whatsappNumber } from "@/lib/shop";
import { MailIcon, PhoneIcon, WhatsAppIcon } from "@/components/icons";
import { secondaryButton } from "../../../ui";
import { formatWhen, KindBadge, StatusBadge } from "../shared";
import { RequestControls } from "./request-controls";

export const metadata: Metadata = { title: "Request" };

const box = "rounded-2xl border border-line bg-white p-4 sm:p-6";

// Opening lines for replies, in the language the customer used on the website.
const replyText = {
  en: {
    whatsapp: (name: string, ref: string) => `Hello ${name}, this is MTG Logistics about your air cargo request ${ref}.`,
    subject: (ref: string) => `${ref}: your air cargo request – MTG Logistics`,
  },
  sw: {
    whatsapp: (name: string, ref: string) => `Habari ${name}, ni MTG Logistics kuhusu ombi lako la mzigo wa ndege ${ref}.`,
    subject: (ref: string) => `${ref}: ombi lako la mzigo wa ndege – MTG Logistics`,
  },
};

export default async function AdminRequestPage(props: PageProps<"/admin/requests/[id]">) {
  const { supabase } = await requireAdmin();
  const { id } = await props.params;
  if (!/^\d+$/.test(id)) notFound();

  const { data } = await supabase.from("mtg_cargo_requests").select(CARGO_COLUMNS).eq("id", Number(id)).maybeSingle();
  if (!data) notFound();
  const request = data as CargoRequest;
  const ref = cargoReference(request.kind, request.id);
  const reply = replyText[request.locale] ?? replyText.en;

  // The photo bucket is private: each photo gets a link that works for an hour.
  const photoLinks = new Map<string, string>();
  if (request.photos.length) {
    const { data: signed } = await supabase.storage.from(CARGO_PHOTO_BUCKET).createSignedUrls(request.photos, 3600);
    for (const s of signed ?? []) if (s.path && s.signedUrl) photoLinks.set(s.path, s.signedUrl);
  }

  const contact = [
    {
      icon: <WhatsAppIcon className="size-4" />,
      label: "WhatsApp",
      href: `https://wa.me/${whatsappNumber(request.phone)}?text=${encodeURIComponent(reply.whatsapp(request.name.split(" ")[0], ref))}`,
    },
    { icon: <PhoneIcon className="size-4" />, label: "Call", href: `tel:${request.phone.replace(/[^\d+]/g, "")}` },
    {
      icon: <MailIcon className="size-4" />,
      label: "Email",
      href: `mailto:${request.email}?subject=${encodeURIComponent(reply.subject(ref))}`,
    },
  ];

  return (
    <>
      <Link href="/admin/requests" className="text-sm font-semibold text-navy-600 hover:underline">← All requests</Link>
      <div className="mb-5 mt-2 flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-black text-ink">{ref}</h1>
        <KindBadge kind={request.kind} />
        <StatusBadge status={request.status} />
        <span className="w-full text-sm text-muted">
          {request.kind === "order" ? "Air Cargo Order" : "Air Cargo Freight"} · sent {formatWhen(request.created_at)} ·{" "}
          {request.locale === "sw" ? "in Swahili" : "in English"}
        </span>
      </div>

      <div className="space-y-4">
        <section className={box}>
          <h2 className="font-bold text-ink">Customer</h2>
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
            <div><dt className="text-muted">Name</dt><dd className="font-semibold text-ink">{request.name}</dd></div>
            <div><dt className="text-muted">Phone</dt><dd className="font-semibold text-ink">{request.phone}</dd></div>
            <div><dt className="text-muted">Email</dt><dd className="break-all font-semibold text-ink">{request.email}</dd></div>
          </dl>
          <div className="mt-4 flex flex-wrap gap-2">
            {contact.map((c) => (
              <a key={c.label} href={c.href} target={c.label === "WhatsApp" ? "_blank" : undefined} rel="noreferrer" className={secondaryButton}>
                {c.icon} {c.label}
              </a>
            ))}
          </div>
        </section>

        {request.kind === "order" ? (
          <OrderItems items={request.items as OrderItem[]} photoLinks={photoLinks} />
        ) : (
          <FreightItems request={request} />
        )}

        {request.notes && (
          <section className={box}>
            <h2 className="font-bold text-ink">Customer’s note</h2>
            <p className="mt-2 whitespace-pre-line text-sm text-ink">{request.notes}</p>
          </section>
        )}

        <RequestControls id={request.id} status={request.status} adminNotes={request.admin_notes} reference={ref} />
      </div>
    </>
  );
}

function OrderItems({ items, photoLinks }: { items: OrderItem[]; photoLinks: Map<string, string> }) {
  return (
    <section className={box}>
      <h2 className="font-bold text-ink">Items to buy ({items.length})</h2>
      <ol className="mt-3 divide-y divide-line">
        {items.map((item, i) => (
          <li key={i} className="py-3 first:pt-0 last:pb-0">
            <div className="flex items-start justify-between gap-3">
              <p className="font-semibold text-ink">{i + 1}. {item.name}</p>
              <span className="shrink-0 rounded-lg bg-navy-50 px-2.5 py-1 text-sm font-bold text-navy-800">× {item.qty}</span>
            </div>
            {item.link && (
              <a href={item.link} target="_blank" rel="noreferrer noopener" className="mt-1 block break-all text-sm text-navy-600 hover:underline">
                {item.link}
              </a>
            )}
            {item.photos.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {item.photos.map((path) => {
                  const url = photoLinks.get(path);
                  return url ? (
                    <a key={path} href={url} target="_blank" rel="noreferrer" className="block size-24 overflow-hidden rounded-lg border border-line bg-white">
                      {/* eslint-disable-next-line @next/next/no-img-element -- short-lived private link */}
                      <img src={url} alt={`Photo of ${item.name}`} className="size-full object-cover" />
                    </a>
                  ) : (
                    <span key={path} className="grid size-24 place-items-center rounded-lg bg-paper text-xs text-muted">Photo missing</span>
                  );
                })}
              </div>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

function FreightItems({ request }: { request: CargoRequest }) {
  const items = request.items as FreightItem[];
  const totals = freightTotals(items);
  return (
    <section className={box}>
      <h2 className="font-bold text-ink">Cargo</h2>
      <p className="mt-2 text-lg font-bold text-navy-700">
        {request.from_place} <span className="text-muted">→</span> {request.to_place}
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[34rem] text-left text-sm">
          <thead className="text-xs uppercase tracking-wider text-muted">
            <tr>
              <th className="py-2 pr-3 font-semibold">Item</th>
              <th className="py-2 pr-3 text-right font-semibold">Pcs</th>
              <th className="py-2 pr-3 text-right font-semibold">L × W × H (cm)</th>
              <th className="py-2 pr-3 text-right font-semibold">kg / pc</th>
              <th className="py-2 text-right font-semibold">Volume kg</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {items.map((item, i) => (
              <tr key={i}>
                <td className="py-2 pr-3 font-medium text-ink">{item.description}</td>
                <td className="py-2 pr-3 text-right">{item.pieces}</td>
                <td className="py-2 pr-3 text-right">{item.length} × {item.width} × {item.height}</td>
                <td className="py-2 pr-3 text-right">{item.weight}</td>
                <td className="py-2 text-right">{formatKg((item.pieces * item.length * item.width * item.height) / VOLUME_DIVISOR)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Pieces", String(totals.pieces)],
          ["Total weight", formatKg(totals.actual)],
          [`Volume weight (÷${VOLUME_DIVISOR})`, formatKg(totals.volume)],
          ["Chargeable", formatKg(totals.chargeable)],
        ].map(([label, value], n) => (
          <div key={label} className={`rounded-xl p-3 ${n === 3 ? "bg-leaf-50 ring-2 ring-leaf-500" : "bg-paper"}`}>
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="text-lg font-extrabold text-ink">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-xs text-muted">From the customer’s own measurements: check them before quoting.</p>
    </section>
  );
}
