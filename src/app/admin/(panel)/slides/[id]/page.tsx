import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { SLIDE_COLUMNS, type PromoSlide } from "@/lib/slides";
import { SlideForm } from "../slide-form";

export const metadata: Metadata = { title: "Edit slide" };

export default async function EditSlidePage(props: PageProps<"/admin/slides/[id]">) {
  const { supabase } = await requireAdmin();
  const { id } = await props.params;
  if (!/^\d{1,15}$/.test(id)) notFound();
  const { data } = await supabase.from("mtg_slides").select(SLIDE_COLUMNS).eq("id", Number(id)).maybeSingle();
  if (!data) notFound();
  return (
    <>
      <h1 className="mb-5 text-2xl font-black text-ink">Edit slide</h1>
      <SlideForm slide={data as PromoSlide} />
    </>
  );
}
