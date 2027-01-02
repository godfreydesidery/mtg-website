"use client";

import { startTransition, useActionState, useState } from "react";
import Link from "@/components/app-link";
import { SlideCard } from "@/components/slideshow";
import { Spinner } from "@/components/spinner";
import { resizePhoto } from "@/lib/resize-photo";
import { SLIDE_COLORS, SLIDE_SECTIONS, slideColorClass, type PromoSlide, type SlideColor } from "@/lib/slides";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { PHOTO_BUCKET, photoUrl } from "@/lib/supabase/env";
import { saveSlide } from "../../actions";
import { inputClass, primaryButton, secondaryButton } from "../../ui";

const box = "space-y-4 rounded-2xl border border-line bg-white p-4 sm:p-6";
const labelText = "mb-1 block text-sm font-semibold text-ink";

type Words = "kicker" | "kicker_sw" | "title" | "title_sw" | "body" | "body_sw";

export function SlideForm({ slide }: { slide?: PromoSlide }) {
  const [state, action, saving] = useActionState(saveSlide, undefined);
  const [words, setWords] = useState<Record<Words, string>>({
    kicker: slide?.kicker ?? "",
    kicker_sw: slide?.kicker_sw ?? "",
    title: slide?.title ?? "",
    title_sw: slide?.title_sw ?? "",
    body: slide?.body ?? "",
    body_sw: slide?.body_sw ?? "",
  });
  const [color, setColor] = useState<string>(slide?.color ?? "red");
  const [photo, setPhoto] = useState(slide?.photo ?? "");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  // New, unsaved uploads are deleted straight away; the saved photo is deleted when you save.
  const dropUnsaved = () => {
    if (photo && photo !== slide?.photo) createBrowserSupabase().storage.from(PHOTO_BUCKET).remove([photo]);
  };

  async function onFile(input: HTMLInputElement) {
    const file = input.files?.[0];
    if (!file) return;
    setUploadError("");
    setUploading(true);
    try {
      const path = `slides/${crypto.randomUUID()}.jpg`;
      const { error } = await createBrowserSupabase()
        .storage.from(PHOTO_BUCKET)
        .upload(path, await resizePhoto(file), { contentType: "image/jpeg", cacheControl: "31536000" });
      if (error) throw error;
      dropUnsaved();
      setPhoto(path);
    } catch (e) {
      setUploadError(`Upload failed: ${e instanceof Error ? e.message : "please try again"}`);
    } finally {
      setUploading(false);
      input.value = "";
    }
  }

  const field = (name: Words, label: string, max: number, placeholder: string, required = false) => (
    <label className="block">
      <span className={labelText}>{label}</span>
      <input
        name={name}
        value={words[name]}
        onChange={(e) => setWords({ ...words, [name]: e.target.value })}
        maxLength={max}
        required={required}
        placeholder={placeholder}
        className={inputClass}
      />
    </label>
  );

  return (
    <form
      // Not action={action}: React would then empty the dates and choices when saving fails.
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="space-y-5"
    >
      {slide && <input type="hidden" name="id" value={slide.id} />}
      <input type="hidden" name="photo" value={photo} />

      <section aria-label="Preview">
        <p className={labelText}>Preview</p>
        <div className="overflow-hidden">
          <SlideCard
            slide={{
              kicker: words.kicker,
              title: words.title || "Your title",
              text: words.body,
              photo: photo ? photoUrl(photo) : undefined,
              className: slideColorClass(color),
            }}
            button="Shop now"
          />
        </div>
        <p className="mt-1 text-xs text-muted">
          <code>{"{percent}"}</code> becomes your biggest discount on the website, e.g. 50.{!photo && " Without a photo, one of your products is shown."}
        </p>
      </section>

      <section className={box}>
        <h2 className="font-bold text-ink">Words</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {field("title", "Title (English) *", 80, "e.g. Eid Mubarak offers", true)}
          {field("title_sw", "Kichwa (Kiswahili), optional", 80, "mf. Ofa za Eid Mubarak")}
          {field("kicker", "Small line above the title, optional", 60, "e.g. Eid Mubarak")}
          {field("kicker_sw", "Mstari mdogo juu (Kiswahili), optional", 60, "mf. Eid Mubarak")}
          {field("body", "Text under the title, optional", 160, "e.g. Save up to {percent}% this week.")}
          {field("body_sw", "Maelezo (Kiswahili), optional", 160, "mf. Okoa hadi {percent}% wiki hii.")}
        </div>
        <p className="text-xs text-muted">If the Swahili is empty, the English is shown.</p>
      </section>

      <section className={box}>
        <h2 className="font-bold text-ink">Look</h2>
        <fieldset>
          <legend className={labelText}>Colour</legend>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(SLIDE_COLORS) as SlideColor[]).map((c) => (
              <label key={c} className="flex cursor-pointer items-center gap-2 rounded-lg border border-line px-2.5 py-2 text-sm font-medium text-ink has-[:checked]:border-navy-700 has-[:checked]:ring-2 has-[:checked]:ring-navy-100">
                <input type="radio" name="color" value={c} checked={color === c} onChange={() => setColor(c)} className="sr-only" />
                <span className={`size-5 rounded ${SLIDE_COLORS[c].className}`} aria-hidden="true" /> {SLIDE_COLORS[c].label}
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <p className={labelText}>Photo, optional</p>
          <div className="flex flex-wrap items-center gap-3">
            <label className={`${secondaryButton} cursor-pointer`}>
              {uploading ? <><Spinner /> Uploading…</> : photo ? "Change photo" : "Add photo"}
              <input type="file" accept="image/*" disabled={uploading} className="sr-only" onChange={(e) => onFile(e.currentTarget)} />
            </label>
            {photo && !uploading && (
              <button type="button" onClick={() => { dropUnsaved(); setPhoto(""); }} className="text-sm font-semibold text-red-700 hover:underline">Remove photo</button>
            )}
          </div>
          {uploadError && <p role="alert" className="mt-2 text-sm font-medium text-red-700">{uploadError}</p>}
        </div>
      </section>

      <section className={box}>
        <h2 className="font-bold text-ink">Where and when</h2>
        <label className="block">
          <span className={labelText}>Show above</span>
          <select name="section" defaultValue={slide?.section ?? "sale"} className={inputClass}>
            {SLIDE_SECTIONS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className={labelText}>First day, optional</span>
            <input type="date" name="starts_on" defaultValue={slide?.starts_on ?? ""} className={inputClass} />
          </label>
          <label className="block">
            <span className={labelText}>Last day, optional</span>
            <input type="date" name="ends_on" defaultValue={slide?.ends_on ?? ""} className={inputClass} />
          </label>
        </div>
        <p className="text-xs text-muted">Sale slides only show while at least one product has an old price higher than its price.</p>
        <label className="flex items-center gap-3 text-[15px] font-medium text-ink">
          <input type="checkbox" name="is_active" defaultChecked={slide?.is_active ?? true} className="size-5 accent-leaf-600" />
          Show on the website
        </label>
      </section>

      {state?.error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-800">{state.error}</p>}

      <div className="flex gap-3">
        <button type="submit" disabled={saving || uploading} className={primaryButton}>{saving ? <><Spinner /> Saving…</> : "Save slide"}</button>
        <Link href="/admin/slides" className={`${secondaryButton} h-12 px-5`}>Cancel</Link>
      </div>
    </form>
  );
}
