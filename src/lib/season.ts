import "server-only";
import { cacheLife } from "next/cache";

/** True from 1 January to 14 February (Dar es Salaam time): the sale shows its Valentine slide. Checked every hour. */
export async function isValentineSeason(): Promise<boolean> {
  "use cache";
  cacheLife("hours");
  const [month, day] = new Intl.DateTimeFormat("en-US", { month: "numeric", day: "numeric", timeZone: "Africa/Dar_es_Salaam" })
    .format(new Date())
    .split("/")
    .map(Number);
  return month === 1 || (month === 2 && day <= 14);
}
