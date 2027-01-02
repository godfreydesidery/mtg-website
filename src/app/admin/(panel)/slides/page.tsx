import type { Metadata } from "next";
import Link from "@/components/app-link";
import { requireAdmin } from "@/lib/admin";
import { SLIDE_COLUMNS, slideStatus, todayInDar, type PromoSlide } from "@/lib/slides";
import { primaryButton } from "../../ui";
import { SlideList } from "./slide-list";

export const metadata: Metadata = { title: "Slides" };

export default async function AdminSlidesPage(props: PageProps<"/admin/slides">) {
  const [{ saved }, { supabase }] = await Promise.all([props.searchParams, requireAdmin()]);
  const { data, error } = await supabase.from("mtg_slides").select(SLIDE_COLUMNS).order("id", { ascending: false });
  const today = todayInDar();
  const slides = ((data ?? []) as PromoSlide[]).map((slide) => ({ slide, status: slideStatus(slide, today) }));

  return (
    <>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-xl">
          <h1 className="text-2xl font-black text-ink">Slides</h1>
          <p className="text-sm text-muted">
            Offers and holidays at the top of Sale and New arrivals on the home page. Your slides come first. With fewer than three, the website adds slides from your products.
          </p>
        </div>
        <Link href="/admin/slides/new" className={primaryButton}>+ Add slide</Link>
      </div>
      {saved && <p role="status" className="mb-4 rounded-xl bg-leaf-50 p-3 text-sm font-semibold text-leaf-700">Saved.</p>}
      {error && (
        <p className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">
          Could not load the slides. If this page is new, the database still needs its update (see README.md). {error.message}
        </p>
      )}
      <SlideList slides={slides} />
    </>
  );
}
