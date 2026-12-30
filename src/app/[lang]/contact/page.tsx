import type { Metadata } from "next";
import { site, whatsappLink } from "@/lib/site";
import { getI18n } from "@/lib/locale";
import { pageAlternates } from "@/lib/seo";
import { MailIcon, PhoneIcon, PinIcon, WhatsAppIcon } from "@/components/icons";
import { PageTransition } from "@/components/page-transition";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return {
    title: t.contact.title,
    description: t.contact.metaDescription,
    alternates: pageAlternates(locale, "/contact"),
  };
}

export default async function ContactPage() {
  const { locale, t } = await getI18n();
  const c = t.contact;
  const items = [
    { icon: <WhatsAppIcon />, label: c.whatsapp, value: site.phoneDisplay, href: whatsappLink(t.msg.hello) },
    { icon: <PhoneIcon />, label: c.call, value: site.phoneDisplay, href: `tel:${site.phone}` },
    { icon: <MailIcon />, label: c.email, value: site.email, href: `mailto:${site.email}` },
    { icon: <PinIcon />, label: c.location, value: t.address, href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(site.mapQuery)}&hl=${locale}` },
  ];

  return (
    <PageTransition>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:py-12">
        <h1 className="text-2xl font-black tracking-tight text-ink sm:text-3xl">{c.title}</h1>
        <p className="mt-2 max-w-xl text-muted">{c.intro}</p>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_1.3fr]">
          <div className="grid gap-3">
          <ul className="grid gap-3">
            {items.map((item) => (
              <li key={item.label}>
                <a href={item.href} className="flex items-center gap-4 rounded-2xl border border-line bg-white p-4 hover:border-leaf-500">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-leaf-50 text-leaf-600">{item.icon}</span>
                  <span>
                    <span className="block text-xs font-bold uppercase tracking-wider text-muted">{item.label}</span>
                    <span className="block font-semibold text-ink">{item.value}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
          <section aria-labelledby="company-title" className="rounded-2xl border border-line bg-white p-4">
            <h2 id="company-title" className="text-xs font-bold uppercase tracking-wider text-muted">{c.company}</h2>
            <p className="mt-1 font-bold text-ink">{site.legalName}</p>
            <dl className="mt-1 space-y-0.5 text-sm text-ink">
              <div><dt className="inline text-muted">{t.footer.regNo}: </dt><dd className="inline">{site.registrationNo}</dd></div>
              <div><dt className="inline text-muted">{t.footer.registeredOffice}: </dt><dd className="inline">{site.registeredOffice}</dd></div>
              <div><dt className="inline text-muted">{c.email}: </dt><dd className="inline">{site.email}</dd></div>
            </dl>
          </section>
          </div>
          <iframe
            title={c.mapTitle}
            src={`https://www.google.com/maps?q=${encodeURIComponent(site.mapQuery)}&hl=${locale}&output=embed`}
            className="h-80 w-full rounded-2xl border border-line bg-white lg:h-full lg:min-h-96"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
      </div>
    </PageTransition>
  );
}
