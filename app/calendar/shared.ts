import deployment from "./endpoint.json";

// The web app URL is public. Both calendar forms authenticate inside Apps Script.
const endpoint = process.env.NEXT_PUBLIC_CALENDAR_URL?.trim() || deployment.url;
export const gold = "text-[#daa000]";
export const primary =
  "inline-flex min-h-12 items-center justify-center gap-3 bg-[#daa000] px-6 font-medium text-black transition hover:bg-[#f0b820] disabled:opacity-40";
export const border = "border border-white/15";
export const eyebrow =
  "font-mono text-[11px] tracking-[.14em] uppercase text-[#c6c1b6]";
export const field =
  border +
  " min-h-12 w-full bg-black px-3 text-sm text-white focus:border-[#daa000] outline-none";
export const half = 30 * 60 * 1000;

export async function send(input: unknown) {
  if (!endpoint)
    throw Error(
      "The calendar is not connected yet. Please contact embedded@purdue.edu.",
    );
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=UTF-8" },
    body: JSON.stringify(input),
    credentials: "omit",
    referrerPolicy: "no-referrer",
  });
  if (!response.ok)
    throw Error("The calendar is unavailable. Please try again.");
  const data = await response.json();
  if (typeof data?.error === "string") throw Error(data.error);
  return data;
}

export function formatters(timeZone: string) {
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-US", { ...options, timeZone }).format;
  return {
    day: format({ weekday: "short", month: "short", day: "numeric" }),
    time: format({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" }),
    weekday: format({ weekday: "short" }),
    date: format({ day: "numeric" }),
    month: format({ month: "long", year: "numeric" }),
  };
}
