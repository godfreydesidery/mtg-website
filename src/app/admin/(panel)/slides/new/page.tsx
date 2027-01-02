import type { Metadata } from "next";
import { requireAdmin } from "@/lib/admin";
import { SlideForm } from "../slide-form";

export const metadata: Metadata = { title: "Add slide" };

export default async function NewSlidePage() {
  await requireAdmin();
  return (
    <>
      <h1 className="mb-5 text-2xl font-black text-ink">Add slide</h1>
      <SlideForm />
    </>
  );
}
