import type { Metadata } from "next";
import Link from "@/components/app-link";
import { getI18n } from "@/lib/locale";
import { PageTransition } from "@/components/page-transition";
import { ArrowRightIcon, BagIcon, PlaneIcon, ShipIcon } from "@/components/icons";
import { cargoFormPath, type CargoKind, type CargoMode } from "@/lib/cargo";
import { CargoPageHeader } from "./_components/page-header";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: t.cargo.hub.title,
    description: t.cargo.hub.metaDescription,
    alternates: { languages: { sw: "/sw/cargo", en: "/en/cargo" } },
  };
}

const MODES: CargoMode[] = ["air", "sea"];
const KINDS: CargoKind[] = ["order", "freight"];

/** MTG Logistics: air and sea cargo, each with an order form and a freight form. */
export default async function CargoPage() {
  const { locale, t } = await getI18n();
  const h = t.cargo.hub;

  return (
    <PageTransition>
      <CargoPageHeader locale={locale} t={t} title={h.title} intro={h.intro} />
      <div className="mx-auto max-w-3xl space-y-10 px-4 py-8">
        {MODES.map((mode) => {
          const ModeIcon = mode === "sea" ? ShipIcon : PlaneIcon;
          return (
            <section key={mode} id={mode} aria-labelledby={`${mode}-title`} className="scroll-mt-24">
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-full bg-navy-700 text-white">
                  <ModeIcon className="size-5" />
                </span>
                <div>
                  <h2 id={`${mode}-title`} className="text-xl font-extrabold text-ink">{h[mode].title}</h2>
                  <p className="text-sm text-muted">{h[mode].text}</p>
                </div>
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {KINDS.map((kind) => {
                  const text = t.cargo[mode][kind];
                  return (
                    <Link
                      key={kind}
                      href={`/${locale}${cargoFormPath(mode, kind)}`}
                      className="group flex flex-col rounded-2xl border border-line bg-white p-5 transition hover:border-leaf-500 hover:shadow-lg hover:shadow-navy-900/5 sm:p-6"
                    >
                      <span className="grid size-12 place-items-center rounded-xl bg-leaf-50 text-leaf-600">
                        {kind === "order" ? <BagIcon className="size-7" /> : <ModeIcon className="size-7" />}
                      </span>
                      <h3 className="mt-4 text-lg font-extrabold text-ink">{text.title}</h3>
                      <p className="mt-1 flex-1 text-sm leading-relaxed text-muted">{text.text}</p>
                      <span className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-leaf-700">
                        {text.cta} <ArrowRightIcon className="transition group-hover:translate-x-1" />
                      </span>
                    </Link>
                  );
                })}
              </div>
            </section>
          );
        })}

        <section aria-labelledby="steps-title">
          <h2 id="steps-title" className="text-lg font-extrabold text-ink">{h.stepsTitle}</h2>
          <ol className="mt-4 grid gap-4 sm:grid-cols-3">
            {h.steps.map(([title, text], i) => (
              <li key={title} className="rounded-2xl border border-line bg-white p-4">
                <span className="grid size-8 place-items-center rounded-full bg-navy-700 text-sm font-bold text-white">{i + 1}</span>
                <h3 className="mt-3 font-bold text-ink">{title}</h3>
                <p className="mt-1 text-sm text-muted">{text}</p>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </PageTransition>
  );
}
