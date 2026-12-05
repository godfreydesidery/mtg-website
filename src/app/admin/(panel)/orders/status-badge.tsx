import { ORDER_STATUSES, type OrderStatus } from "@/lib/shop";

const STYLE: Record<OrderStatus, string> = {
  awaiting_payment: "bg-amber-100 text-amber-900",
  payment_submitted: "bg-leaf-600 text-white",
  paid: "bg-navy-700 text-white",
  delivered: "bg-navy-50 text-navy-800",
  cancelled: "bg-red-50 text-red-700",
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${STYLE[status]}`}>
      {ORDER_STATUSES.find((s) => s.value === status)?.label ?? status}
    </span>
  );
}
