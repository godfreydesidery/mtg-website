import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "./supabase/public";
import { isSupabaseConfigured } from "./supabase/env";
import { SLIDE_COLUMNS, slideStatus, todayInDar, type PromoSlide } from "./slides";

/**
 * The owner's slides to show today, newest first. Refreshed the moment the admin saves,
 * and every hour so slides start and end on their dates.
 */
export async function getLiveSlides(): Promise<PromoSlide[]> {
  "use cache";
  cacheTag("slides");
  if (!isSupabaseConfigured) {
    cacheLife("hours");
    return [];
  }
  const { data, error } = await createPublicClient()
    .from("mtg_slides")
    .select(SLIDE_COLUMNS)
    .eq("is_active", true)
    .order("id", { ascending: false });
  if (error) {
    // The home page still has its automatic slides.
    console.error(`Could not load slides: ${error.message}`);
    cacheLife("minutes");
    return [];
  }
  cacheLife("hours");
  const today = todayInDar();
  return (data as PromoSlide[]).filter((s) => slideStatus(s, today) === "live");
}
