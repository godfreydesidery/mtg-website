import { analyticsEnabled, GA_ID } from "@/lib/analytics";

// An order page's address is its key: anyone who has it sees the customer's name, phone
// and address. Google's tag checks window["ga-disable-<id>"] before it sends anything, so
// this answers "yes" on those pages, and after them until the next full page load
// (Google would otherwise get the order's address as the previous page).
const setup = `
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
Object.defineProperty(window, "ga-disable-${GA_ID}", {
  get: function () { return window.__privatePageSeen === true || /^\\/(en|sw)\\/orders\\//.test(location.pathname); }
});
gtag("js", new Date());
gtag("config", "${GA_ID}");
`;

/** Google tag for the public website (the admin panel has its own layout, without it). */
export function GoogleAnalytics() {
  if (!analyticsEnabled) return null;
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: setup }} />
      <script async src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} />
    </>
  );
}
