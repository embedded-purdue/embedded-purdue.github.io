"use client";

import { useState, useMemo } from "react";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  LockKeyhole,
} from "lucide-react";
import { z } from "zod";
import { SiteNavigation } from "@/components/site/site-navigation";

import {
  half,
  gold,
  primary,
  border,
  eyebrow,
  field,
  send,
  formatters,
} from "./shared";
import { Availability, type Block } from "./availability";
const access = z.object({
  name: z.string(),
  available: z.array(z.number()).nonempty(),
  supportsBlocks: z.boolean().optional(),
  submitted: z.boolean(),
  windowStart: z.number().optional(),
  windowEnd: z.number().optional(),
});
export default function CalendarPage() {
  const [password, setPassword] = useState("");
  const [session, setSession] = useState<z.infer<typeof access>>();
  const [zone, setZone] = useState("America/Indiana/Indianapolis");

  const [selected, setSelected] = useState<Block[]>([]);
  const [step, setStep] = useState<"choose" | "review" | "sent">("choose");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const f = useMemo(() => formatters(zone), [zone]);
  const label = ([a, b]: Block) =>
    f.day(a) +
    " · " +
    f.time(a) +
    " – " +
    (f.day(a) === f.day(b) ? "" : f.day(b) + " ") +
    f.time(b);
  function reset() {
    setSession(undefined);
    setPassword("");
    setError("");
    setStep("choose");
    setSelected([]);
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
            ...(session.supportsBlocks
              ? { blocks: selected }
              : { times: selected.map(([t]) => t) }),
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
        className="mx-auto max-w-6xl px-4 py-12 sm:px-8 sm:py-20"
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
              Use the personal password from your invitation to share your
              interview availability.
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
                  : !session.supportsBlocks
                    ? "select all 30-minute times that work for you."
                    : "drag down a day to mark your availability, or tap a date and enter exact start and end times. Overlapping blocks are combined."}{" "}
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
                  ? "grid gap-5 lg:grid-cols-[1.8fr_1fr]"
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
                  {session.supportsBlocks ? (
                    <Availability
                      key={zone}
                      zone={zone}
                      first={session.windowStart!}
                      last={session.windowEnd!}
                      blocks={selected}
                      change={setSelected}
                    />
                  ) : (
                    <LegacySlots
                      key={zone}
                      zone={zone}
                      available={session.available}
                      selected={selected}
                      change={setSelected}
                    />
                  )}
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
                    Your selected blocks will appear here.
                  </p>
                )}
                <ul className="max-h-80 overflow-y-auto text-sm">
                  {selected.map((t) => (
                    <li key={t[0]} className="border-t border-white/10 py-3">
                      {label(t)}
                      {step === "choose" && (
                        <button
                          className="ml-2 text-[#daa000]"
                          aria-label={"Remove " + label(t)}
                          onClick={() =>
                            setSelected(selected.filter((v) => v !== t))
                          }
                        >
                          ×
                        </button>
                      )}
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

// Keep the original slot protocol available until the bound script is upgraded.
function LegacySlots({
  zone,
  available,
  selected,
  change,
}: {
  zone: string;
  available: number[];
  selected: Block[];
  change: (value: Block[]) => void;
}) {
  const f = useMemo(() => formatters(zone), [zone]);
  const [date, setDate] = useState(f.day(available[0]));
  const days = [...new Set(available.map(f.day))];
  return (
    <div className="mt-4 grid gap-4">
      <label className="grid gap-2">
        <span className={eyebrow}>Date</span>
        <select
          className={field}
          value={date}
          onChange={(e) => setDate(e.target.value)}
        >
          {days.map((d) => (
            <option key={d}>{d}</option>
          ))}
        </select>
      </label>
      <div className="grid grid-cols-4 gap-2">
        {available
          .filter((t) => f.day(t) === date)
          .map((t) => {
            const active = selected.some(([a]) => a === t);
            const block: Block = [t, t + half];
            return (
              <button
                key={t}
                aria-pressed={active}
                className={
                  "min-h-11 text-sm " +
                  (active ? "bg-[#daa000] text-black" : border)
                }
                onClick={() =>
                  change(
                    active
                      ? selected.filter(([a]) => a !== t)
                      : [...selected, block].sort((a, b) => a[0] - b[0]),
                  )
                }
              >
                {f.time(t)}
              </button>
            );
          })}
      </div>
    </div>
  );
}
