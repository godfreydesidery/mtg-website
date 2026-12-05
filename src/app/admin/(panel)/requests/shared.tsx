import { CARGO_STATUSES, freightTotals, formatKg, type CargoRequest, type CargoStatus, type FreightItem, type OrderItem } from "@/lib/cargo";

const STATUS_STYLE: Record<CargoStatus, string> = {
  new: "bg-leaf-600 text-white",
  in_progress: "bg-amber-100 text-amber-900",
  done: "bg-navy-50 text-navy-800",
  cancelled: "bg-red-50 text-red-700",
};

export function StatusBadge({ status }: { status: CargoStatus }) {
  const label = CARGO_STATUSES.find((s) => s.value === status)?.label ?? status;
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${STATUS_STYLE[status]}`}>{label}</span>;
}

export function KindBadge({ kind }: { kind: CargoRequest["kind"] }) {
  return (
    <span className="rounded-full border border-line px-2 py-0.5 text-[11px] font-semibold text-ink">
      {kind === "order" ? "Order" : "Freight"}
    </span>
  );
}

export { formatWhen } from "../../format";

/** One line about what was asked for, for the list. */
export function summary(request: CargoRequest) {
  if (request.kind === "order") {
    const items = request.items as OrderItem[];
    const first = items.slice(0, 2).map((i) => `${i.name} ×${i.qty}`).join(", ");
    return `${items.length} item${items.length === 1 ? "" : "s"}: ${first}${items.length > 2 ? ", …" : ""}`;
  }
  const totals = freightTotals(request.items as FreightItem[]);
  return `${request.from_place} → ${request.to_place} · ${totals.pieces} pcs · ${formatKg(totals.chargeable)} chargeable`;
}
