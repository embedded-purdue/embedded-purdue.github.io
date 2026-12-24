"use client";

import { useState, useMemo } from "react";
import {
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  LockKeyhole,
} from "lucide-react";
import { z } from "zod";
import { SiteNavigation } from "@/components/site/site-navigation";

import {
  gold,
  primary,
  border,
  eyebrow,
  field,
  half,
  send,
  formatters,
} from "./shared";
const access = z.object({
  name: z.string(),
  available: z.array(z.number()).nonempty(),
  submitted: z.boolean(),
});
export default function CalendarPage() {
  const [password, setPassword] = useState("");
  const [session, setSession] = useState<z.infer<typeof access>>();
  const [zone, setZone] = useState("America/Indiana/Indianapolis");
  const [day, setDay] = useState(0);
  const [selected, setSelected] = useState<number[]>([]);
  const [step, setStep] = useState<"choose" | "review" | "sent">("choose");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const f = useMemo(() => formatters(zone), [zone]);
  const groups = useMemo(() => {
    const byDay = new Map<string, number[]>();
    for (const t of session?.available ?? []) {
      const key = f.day(t);
      if (!byDay.has(key)) byDay.set(key, []);
      byDay.get(key)!.push(t);
    }
    return [...byDay.values()];
  }, [f, session]);
  const current = groups[day] ?? groups[0];
  const week = Math.floor(day / 7) * 7;
  const label = (t: number) =>
    f.day(t) +
    " · " +
    f.time(t) +
    " – " +
    (f.day(t) === f.day(t + half) ? "" : f.day(t + half) + " ") +
    f.time(t + half);
  function reset() {
    setSession(undefined);
    setPassword("");
    setError("");
    setStep("choose");
    setSelected([]);
    setDay(0);
  }
  async function submit() {
    setBusy(true);
    setError("");
    try {
      if (!session) {
        const data = access.parse(
          await send({ action: "open", password: password.trim() }),
        );
        setSession(data);
        setZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
      } else {
        z.object({ sent: z.literal(true) }).parse(
          await send({
            action: "confirm",
            password: password.trim(),
            times: selected,
          }),
        );
        setStep("sent");
        setPassword("");
      }
    } catch (e) {
      setError(
        e instanceof Error && e.constructor === Error
          ? e.message
          : "We couldn’t verify the response. Please retry or contact embedded@purdue.edu.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="min-h-screen bg-[#0c0c0b] text-[#f3efe6]">
      <SiteNavigation />
      <main
        data-site-main
        className="mx-auto max-w-5xl px-4 py-12 sm:px-8 sm:py-20"
      >
        <div className={"flex items-center gap-3 " + eyebrow}>
          <CalendarDays size={18} className={gold} />
          ES@P / Interviews
        </div>
        <h1 className="mt-6 text-4xl font-medium leading-tight tracking-[-.055em] sm:text-6xl">
          {step === "sent"
            ? "Availability sent"
            : step === "review"
              ? "Review your times"
              : "When are you available"}
          <span className={gold}>{step === "choose" ? "?" : "."}</span>
        </h1>
        {!session ? (
          <form
            className="mt-8 grid max-w-md gap-5"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <p className="leading-7 text-[#b6b1aa]">
              Use the personal password from your invitation to share times for
              a 30-minute interview.
            </p>
            <label className="grid gap-2">
              <span className={eyebrow}>Candidate password</span>
              <input
                className={field}
                type="password"
                autoComplete="current-password"
                required
                maxLength={64}
                value={password}
                disabled={busy}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <button className={primary} disabled={busy}>
              {busy ? "Checking…" : "Open calendar"}
              <ArrowRight size={18} />
            </button>
            <p className="flex items-center gap-2 text-sm text-[#aaa69e]">
              <LockKeyhole size={15} />
              Keep your personal password private.
            </p>
          </form>
        ) : step === "sent" ? (
          <section className="mt-8 grid max-w-xl gap-5">
            <CheckCircle2 className={gold} size={36} />
            <p>
              Thanks, {session.name}. We emailed your availability to
              embedded@purdue.edu. The team will follow up to confirm your
              interview.
            </p>
            <button className={primary} onClick={reset}>
              Done
            </button>
          </section>
        ) : (
          <>
            <div className="my-6 flex flex-wrap items-end justify-between gap-4">
              <p className="max-w-md text-[#c6c1b6]">
                {session.name},{" "}
                {step === "review"
                  ? "confirm the times below to email the team. This does not book an interview."
                  : "select every 30-minute slot that works for you over the next two weeks."}{" "}
                {session.submitted &&
                  "Sending again replaces your previous availability."}
              </p>
              <button
                className="text-sm underline underline-offset-4"
                disabled={busy}
                onClick={reset}
              >
                Sign out
              </button>
            </div>
            <div
              className={
                step === "choose"
                  ? "grid gap-5 md:grid-cols-[1.65fr_1fr]"
                  : "max-w-xl"
              }
            >
              {step === "choose" && (
                <section className={border + " min-w-0 bg-black/30 p-4 sm:p-6"}>
                  <label className="grid gap-2">
                    <span className={eyebrow}>Your time zone</span>
                    <select
                      className={field + " min-w-0"}
                      value={zone}
                      onChange={(e) => {
                        setZone(e.target.value);
                        setDay(0);
                      }}
                    >
                      {[
                        ...new Set([
                          zone,
                          "America/Indiana/Indianapolis",
                          "UTC",
                          ...Intl.supportedValuesOf("timeZone"),
                        ]),
                      ].map((z) => (
                        <option key={z} value={z}>
                          {z === "America/Indiana/Indianapolis"
                            ? "Purdue · Eastern time"
                            : z.replaceAll("_", " ")}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="my-5 flex items-center justify-between">
                    <h2 className="text-lg">{f.month(current[0])}</h2>
                    <div className="flex gap-4">
                      <button
                        aria-label="Previous week"
                        className="disabled:opacity-25"
                        disabled={!week}
                        onClick={() => setDay(week - 7)}
                      >
                        <ChevronLeft />
                      </button>
                      <button
                        aria-label="Next week"
                        className="disabled:opacity-25"
                        disabled={week + 7 >= groups.length}
                        onClick={() => setDay(week + 7)}
                      >
                        <ChevronRight />
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-7 gap-1">
                    {groups.slice(week, week + 7).map((times, index) => (
                      <button
                        key={times[0]}
                        aria-label={f.day(times[0])}
                        aria-pressed={day === week + index}
                        onClick={() => setDay(week + index)}
                        className={
                          "grid justify-items-center gap-1 py-3 text-xs " +
                          (day === week + index
                            ? "bg-[#daa000] text-black"
                            : "bg-white/5 hover:bg-white/10")
                        }
                      >
                        {f.weekday(times[0])}
                        <strong className="text-lg">{f.date(times[0])}</strong>
                        <span
                          className={
                            "size-1.5 rounded-full " +
                            (times.some((t) => selected.includes(t))
                              ? "bg-current"
                              : "")
                          }
                        />
                      </button>
                    ))}
                  </div>
                  <p className={eyebrow + " mb-3 mt-6"}>
                    {f.day(current[0])} · Start times
                  </p>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {current.map((t) => {
                      const active = selected.includes(t);
                      return (
                        <button
                          key={t}
                          aria-pressed={active}
                          className={
                            "flex min-h-11 items-center justify-center gap-1 text-xs " +
                            (active
                              ? "bg-[#daa000] text-black"
                              : border + " hover:border-[#daa000]")
                          }
                          onClick={() =>
                            setSelected(
                              active
                                ? selected.filter((v) => v !== t)
                                : [...selected, t].sort((a, b) => a - b),
                            )
                          }
                        >
                          {active && <Check size={13} />}
                          {f.time(t)}
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}
              <aside
                className={
                  border + " grid h-fit min-w-0 gap-5 bg-[#151513] p-5"
                }
              >
                <h2 className="text-xl tracking-tight">
                  Your availability{" "}
                  <span className={gold}>({selected.length})</span>
                </h2>
                <p className="text-sm text-[#bbb6ad]">
                  {zone.replaceAll("_", " ")}
                </p>
                {!selected.length && (
                  <p className="text-sm text-[#bbb6ad]">
                    Pick a start time to add it here. Select it again to remove
                    it.
                  </p>
                )}
                <ul className="max-h-80 overflow-y-auto text-sm">
                  {selected.map((t) => (
                    <li key={t} className="border-t border-white/10 py-3">
                      {label(t)}
                    </li>
                  ))}
                </ul>
                {step === "choose" ? (
                  <button
                    className={primary}
                    disabled={!selected.length}
                    onClick={() => {
                      setStep("review");
                      setError("");
                      window.scrollTo(0, 0);
                    }}
                  >
                    Review times <ArrowRight size={16} />
                  </button>
                ) : (
                  <>
                    <p className="text-sm">To embedded@purdue.edu</p>
                    <button
                      className={primary}
                      disabled={busy}
                      onClick={() => submit()}
                    >
                      {busy ? "Sending…" : "Confirm and send"}
                    </button>
                    <button
                      disabled={busy}
                      onClick={() => {
                        setStep("choose");
                        setError("");
                      }}
                    >
                      Edit times
                    </button>
                  </>
                )}
              </aside>
            </div>
          </>
        )}
        {error && (
          <p className="mt-5 text-red-300" role="alert">
            {error}
          </p>
        )}
      </main>
    </div>
  );
}
