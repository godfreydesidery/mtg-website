// Emails for shop orders. Pure functions (no sending here); sending is in email.ts.
//   orderPlacedMtg         to MTG: new order (Reply-To: customer)
//   orderPlacedCustomer    to the customer: what they ordered, how to pay, link to their order page
//   paymentSubmittedMtg    to MTG: the customer sent a transaction ID, check it and mark the order paid
//   paymentConfirmedCustomer  to the customer: MTG marked the order paid

import { dictionaries } from "./i18n";
import { formatPrice, site } from "./site";
import { hasBank, hasLipa, orderReference, type PaymentSettings, type PublicOrder } from "./shop";
import { cell, esc, GREEN, layout, MUTED, NAVY, oneLine, referenceBox, sectionTitle, table, type Email } from "./email-layout";

export type EmailOrder = PublicOrder & { token: string };

const TAGLINE = "General Store";
const tsh = (n: number) => formatPrice(n);

/** The customer's private order page. */
export const orderUrl = (o: Pick<EmailOrder, "locale" | "token">) => `${site.url}/${o.locale}/orders/${o.token}`;
const adminUrl = (o: Pick<EmailOrder, "id">) => `${site.url}/admin/orders/${o.id}`;

const button = (href: string, label: string) =>
  `<p style="margin:24px 0 0;"><a href="${esc(href)}" style="display:inline-block;background:${GREEN};color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 20px;border-radius:8px;">${esc(label)}</a></p>`;

function itemsTable(o: EmailOrder, totalLabel: string) {
  const rows = o.items
    .map(
      (i) =>
        `<tr>${cell(`${esc(i.name)}<br><span style="color:${MUTED};font-size:13px;">${i.qty} × ${tsh(i.price)}</span>`)}${cell(tsh(i.price * i.qty), "text-align:right;white-space:nowrap;")}</tr>`,
    )
    .join("");
  return table(
    "",
    rows + `<tr>${cell(`<strong>${esc(totalLabel)}</strong>`)}${cell(`<strong style="color:${NAVY};">${tsh(o.total)}</strong>`, "text-align:right;white-space:nowrap;")}</tr>`,
  );
}

const itemsText = (o: EmailOrder, totalLabel: string) =>
  o.items.map((i) => `- ${oneLine(i.name)}: ${i.qty} × ${tsh(i.price)} = ${tsh(i.price * i.qty)}`).join("\n") + `\n${totalLabel}: ${tsh(o.total)}`;

const customerName = (o: EmailOrder) => oneLine(o.name).split(" ")[0].slice(0, 40);

// ---------------------------------------------------------------------------
// To MTG
// ---------------------------------------------------------------------------
function mtgCommon(o: EmailOrder) {
  const rows = [
    ["Name", esc(o.name)],
    ["Phone", `<a href="tel:${esc(o.phone.replace(/[^\d+]/g, ""))}" style="color:${NAVY};">${esc(o.phone)}</a>`],
    ["Email", `<a href="mailto:${esc(o.email)}" style="color:${NAVY};">${esc(o.email)}</a>`],
    ["Delivery", o.delivery === "pickup" ? "Pickup at the shop" : `Deliver to: ${esc(o.address)}`],
    ["Pays by", o.payment_method === "lipa" ? "Lipa Number" : "Bank"],
  ]
    .map(([k, v]) => `<tr>${cell(`<span style="color:${MUTED};">${k}</span>`, "width:90px;")}${cell(v)}</tr>`)
    .join("");
  const html =
    sectionTitle("Customer") +
    table("", rows) +
    sectionTitle("Items") +
    itemsTable(o, "Total") +
    (o.notes ? sectionTitle("Customer’s note") + `<p style="margin:0;white-space:pre-line;">${esc(o.notes)}</p>` : "");
  const text = [
    `Name: ${oneLine(o.name)}`,
    `Phone: ${oneLine(o.phone)}`,
    `Email: ${o.email}`,
    `Delivery: ${o.delivery === "pickup" ? "pickup at the shop" : oneLine(o.address)}`,
    `Pays by: ${o.payment_method === "lipa" ? "Lipa Number" : "Bank"}`,
    "",
    itemsText(o, "Total"),
    o.notes ? `\nNote:\n${o.notes}` : "",
  ].join("\n");
  return { html, text };
}

export function orderPlacedMtg(o: EmailOrder, to: string[]): Email {
  const ref = orderReference(o.id);
  const common = mtgCommon(o);
  const heading = `New order ${ref}: ${tsh(o.total)}`;
  return {
    to,
    replyTo: [o.email],
    subject: `New order ${ref}: ${tsh(o.total)}, ${oneLine(o.name)}`,
    html: layout(
      "en",
      heading,
      `${referenceBox("Shop order, awaiting payment", ref)}${common.html}${button(adminUrl(o), "Open in admin")}
<p style="margin:12px 0 0;font-size:13px;color:${MUTED};">The customer has been sent the payment details. Press Reply to answer them directly.</p>`,
      `Sent by the ${esc(site.name)} website.`,
      TAGLINE,
    ),
    text: `${heading}\n\n${common.text}\n\nOpen in admin: ${adminUrl(o)}`,
  };
}

export function paymentSubmittedMtg(o: EmailOrder, to: string[]): Email {
  const ref = orderReference(o.id);
  const heading = `Payment to check: ${ref}`;
  const method = o.payment_method === "lipa" ? "Lipa Number" : "bank";
  return {
    to,
    replyTo: [o.email],
    subject: `Payment to check: ${ref}, ${tsh(o.total)} by ${method}, ID ${oneLine(o.payment_reference)}`,
    html: layout(
      "en",
      heading,
      `${referenceBox("Transaction ID from the customer", o.payment_reference)}
<p style="margin:0 0 8px;">${esc(o.name)} says they paid <strong>${tsh(o.total)}</strong> by ${method} for order <strong>${esc(ref)}</strong>.</p>
<p style="margin:0;">Check it against your ${method} statement, then mark the order <strong>Paid</strong> in the admin. The customer gets an email when you do.</p>
${button(adminUrl(o), "Open in admin")}`,
      `Sent by the ${esc(site.name)} website.`,
      TAGLINE,
    ),
    text: `${heading}\n\nTransaction ID: ${oneLine(o.payment_reference)}\nAmount: ${tsh(o.total)} by ${method}\nCustomer: ${oneLine(o.name)}, ${oneLine(o.phone)}\n\nCheck it, then mark the order Paid: ${adminUrl(o)}`,
  };
}

// ---------------------------------------------------------------------------
// To the customer (their language)
// ---------------------------------------------------------------------------
function paymentDetails(o: EmailOrder, s: PaymentSettings) {
  const e = dictionaries[o.locale].shopEmail;
  const lipa = hasLipa(s)
    ? { title: e.lipa, rows: [[e.lipa, s.lipa_number], [e.name, s.lipa_name]] }
    : null;
  const bank = hasBank(s)
    ? { title: e.bank, rows: [[e.bank, s.bank_name], [e.accountName, s.bank_account_name], [e.accountNumber, s.bank_account_number], [e.branch, s.bank_branch]] }
    : null;
  // The method they chose first; the other one too, if MTG has filled it in.
  const methods = (o.payment_method === "bank" ? [bank, lipa] : [lipa, bank]).filter((m) => m !== null);
  const ref = orderReference(o.id);
  if (!methods.length) return { html: `<p style="margin:0;">${esc(e.noDetails)}</p>`, text: e.noDetails };

  const html =
    `<p style="margin:0 0 8px;">${esc(e.amount)}: <strong style="font-size:18px;color:${NAVY};">${tsh(o.total)}</strong></p>` +
    methods
      .map(
        (m) =>
          `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0;background:#eef3fa;border-radius:8px;"><tr><td style="padding:12px 16px;">` +
          m.rows
            .filter(([, v]) => v.trim())
            .map(([k, v]) => `<div style="font-size:14px;"><span style="color:${MUTED};">${esc(k)}:</span> <strong>${esc(v)}</strong></div>`)
            .join("") +
          `</td></tr></table>`,
      )
      .join("") +
    `<p style="margin:8px 0 0;">${esc(e.useReference(ref))}</p>`;
  const text =
    `${e.amount}: ${tsh(o.total)}\n` +
    methods.map((m) => m.rows.filter(([, v]) => v.trim()).map(([k, v]) => `${k}: ${v}`).join("\n")).join("\n\n") +
    `\n${e.useReference(ref)}`;
  return { html, text };
}

export function orderPlacedCustomer(o: EmailOrder, settings: PaymentSettings, replyTo: string[]): Email {
  const t = dictionaries[o.locale];
  const e = t.shopEmail;
  const ref = orderReference(o.id);
  const where = o.delivery === "pickup" ? e.pickup(t.address) : e.delivery(oneLine(o.address));
  const pay = paymentDetails(o, settings);
  const link = orderUrl(o);

  const body = `<p style="margin:0 0 12px;">${esc(e.greeting(customerName(o)))}</p>
<p style="margin:0 0 16px;">${esc(e.placedIntro)}</p>
${referenceBox(e.reference, ref)}
${sectionTitle(e.itemsTitle)}${itemsTable(o, e.total)}
<p style="margin:12px 0 0;font-size:14px;">${esc(where)}</p>
${sectionTitle(e.payTitle)}${pay.html}
<p style="margin:16px 0 0;">${esc(e.afterPay)}</p>
${button(link, e.openOrder)}
<p style="margin:20px 0 0;">${esc(e.questions(site.phoneDisplay))}</p>
<p style="margin:16px 0 0;">${esc(e.signoff)}<br><span style="color:${MUTED};font-size:13px;">${esc(site.name)} · ${esc(t.address)}</span></p>`;

  const text = [
    e.greeting(customerName(o)),
    "",
    e.placedIntro,
    "",
    `${e.reference}: ${ref}`,
    "",
    `${e.itemsTitle}:`,
    itemsText(o, e.total),
    where,
    "",
    `${e.payTitle}:`,
    pay.text,
    "",
    e.afterPay,
    `${e.openOrder}: ${link}`,
    "",
    e.questions(site.phoneDisplay),
    "",
    e.signoff,
    site.name,
    "",
    e.notYou,
  ].join("\n");

  return { to: [o.email], replyTo, subject: e.placedSubject(ref), html: layout(o.locale, e.placedSubject(ref), body, esc(e.notYou), TAGLINE), text };
}

export function paymentConfirmedCustomer(o: EmailOrder, replyTo: string[]): Email {
  const t = dictionaries[o.locale];
  const e = t.shopEmail;
  const ref = orderReference(o.id);
  const next = o.delivery === "pickup" ? e.pickupNext : e.deliveryNext;
  const link = orderUrl(o);

  const body = `<p style="margin:0 0 12px;">${esc(e.greeting(customerName(o)))}</p>
<p style="margin:0 0 16px;">${esc(e.paidIntro)} ${esc(next)}</p>
${referenceBox(e.reference, ref)}
${sectionTitle(e.itemsTitle)}${itemsTable(o, e.total)}
${button(link, e.openOrder)}
<p style="margin:20px 0 0;">${esc(e.questions(site.phoneDisplay))}</p>
<p style="margin:16px 0 0;">${esc(e.signoff)}<br><span style="color:${MUTED};font-size:13px;">${esc(site.name)}</span></p>`;

  const text = [
    e.greeting(customerName(o)),
    "",
    `${e.paidIntro} ${next}`,
    "",
    `${e.reference}: ${ref}`,
    itemsText(o, e.total),
    "",
    `${e.openOrder}: ${link}`,
    "",
    e.questions(site.phoneDisplay),
    "",
    e.signoff,
    site.name,
  ].join("\n");

  return { to: [o.email], replyTo, subject: e.paidSubject(ref), html: layout(o.locale, e.paidSubject(ref), body, esc(e.notYou), TAGLINE), text };
}
