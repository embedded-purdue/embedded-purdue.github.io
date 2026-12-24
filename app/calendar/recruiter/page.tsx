"use client";
import { useState, useMemo, useEffect } from "react";
import { CalendarDays, RefreshCw, ArrowRight } from "lucide-react";
import { z } from "zod";
import { SiteNavigation } from "@/components/site/site-navigation";
import {
  send,
  formatters,
  field,
  border,
  primary,
  eyebrow,
  gold,
  half,
} from "../shared";

const record = z.object({
  notes: z.string(),
  revision: z.number().int(),
  archived: z.boolean(),
});
type Action = "saveNotes" | "archive" | "restore";
const roster = z.object({
  candidates: z.array(
    z.object({
      name: z.string(),
      email: z.string(),
      submitted: z.boolean(),
      times: z.array(
        z
          .union([z.number().int(), z.tuple([z.number(), z.number()])])
          .transform((t): [number, number] =>
            typeof t === "number" ? [t, t + half] : t,
          ),
      ),
      legacy: z.string(),
      ...record.partial().shape,
    }),
  ),
});
type Candidate = z.infer<typeof roster>["candidates"][number];
const eastern = "America/Indiana/Indianapolis";

function Schedule({
  candidate,
  zone,
  now,
}: {
  candidate: Candidate;
  zone: string;
  now: number;
}) {
  const f = useMemo(() => formatters(zone), [zone]);
  const [past, setPast] = useState(false);
  const days = new Map<string, [number, number][]>();
  for (const t of candidate.times) {
    if (t[1] <= now !== past) continue;
    const day = f.day(t[0]);
    if (!days.has(day)) days.set(day, []);
    days.get(day)!.push(t);
  }
  return (
    <section className={border + " min-w-0 bg-[#141413] p-5 sm:p-7"}>
      <h2 className="break-words text-2xl tracking-tight">{candidate.name}</h2>
      <a
        href={"mailto:" + candidate.email}
        className="break-all text-sm text-[#bdb8af] hover:underline"
      >
        {candidate.email}
      </a>
      {!candidate.submitted ? (
        <p className="mt-8 text-[#bbb]">
          Waiting for this candidate to submit availability.
        </p>
      ) : candidate.legacy ? (
        <div className="mt-6">
          <p className={eyebrow}>Original submission · Purdue time</p>
          <p className="mt-3 whitespace-pre-line">{candidate.legacy}</p>
        </div>
      ) : (
        <>
          <div className="mt-6 flex gap-5 border-b border-white/15 text-sm">
            {["Upcoming", "Past"].map((label, i) => (
              <button
                key={label}
                onClick={() => setPast(!!i)}
                aria-pressed={past === !!i}
                className={
                  "pb-3 " +
                  (past === !!i
                    ? "border-b-2 border-[#daa000] text-[#daa000]"
                    : "text-[#aaa]")
                }
              >
                {label} (
                {candidate.times.filter((t) => t[1] <= now === !!i).length})
              </button>
            ))}
          </div>
          <p className="mt-5 text-xs text-[#bdb8af]">
            Availability · {zone.replaceAll("_", " ")} · 24-hour clock
          </p>
          {!days.size && (
            <p className="mt-6">No {past ? "past" : "upcoming"} times.</p>
          )}
          {[...days].map(([date, slots]) => (
            <div key={date} className="mt-6">
              <h3 className={eyebrow}>{date}</h3>
              <ul className="mt-3 flex flex-wrap gap-2">
                {slots.map(([t, end]) => (
                  <li
                    key={t}
                    className="border border-[#daa000]/30 bg-[#daa000]/5 px-3 py-2 font-mono text-sm text-[#f1c75a]"
                  >
                    {f.time(t)} – {f.time(end)}
                    {f.day(end) !== date ? " (" + f.day(end) + ")" : ""}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </>
      )}
    </section>
  );
}

export default function Recruiter() {
  const [archived, setArchived] = useState(false);
  const [drafts, setDrafts] = useState<Map<string, string>>(new Map());
  const [notice, setNotice] = useState("");
  const [key, setKey] = useState("");
  const [people, setPeople] = useState<Candidate[]>();
  const [selected, select] = useState("");
  const [query, search] = useState("");
  const [zone, setZone] = useState(eastern);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  function discard() {
    return !drafts.size || window.confirm("Discard unsaved recruiter notes?");
  }
  function logout() {
    if (!discard()) return;
    setArchived(false);
    setDrafts(new Map());
    setNotice("");
    setPeople(undefined);
    setKey("");
    select("");
    search("");
    setError("");
  }
  async function update(candidate: Candidate, action: Action) {
    const { name, email, revision } = candidate;
    if (
      action === "archive" &&
      !window.confirm(
        "Remove " +
          name +
          " (" +
          email +
          ") from active candidates? This revokes their password and keeps notes and availability in Removed.",
      )
    )
      return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = z.object({ record }).parse(
        await send({
          action,
          password: key.trim(),
          name,
          email,
          revision,
          notes: action === "saveNotes" ? drafts.get(email) : undefined,
        }),
      );
      setPeople((prev) =>
        prev?.map((p) => (p.email === email ? { ...p, ...result.record } : p)),
      );
      setDrafts((prev) => {
        const copy = new Map(prev);
        copy.delete(email);
        return copy;
      });
      setNotice(
        action === "saveNotes"
          ? "Notes saved for " + name + "."
          : action === "archive"
            ? name + " removed. Password revoked."
            : name + " restored. Issue a new password in Google Sheets.",
      );
      if (action !== "saveNotes") {
        select("");
        search("");
      }
    } catch (e) {
      setError(
        e instanceof Error && e.constructor === Error
          ? e.message
          : "Change could not be verified. Refresh and check the candidate record.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function load() {
    if (!discard()) return;
    setNotice("");
    setError("");
    setBusy(true);
    try {
      const { candidates } = roster.parse(
        await send({ action: "recruiter", password: key.trim() }),
      );
      setDrafts(new Map());
      setPeople(
        candidates.sort(
          (a, b) =>
            Number(b.submitted) - Number(a.submitted) ||
            a.name.localeCompare(b.name),
        ),
      );
      setNow(Date.now());
    } catch (e) {
      setPeople(undefined);
      setDrafts(new Map());
      setError(
        e instanceof Error && e.constructor === Error
          ? e.message
          : "Could not load availability. Check the calendar deployment and try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  const active = people?.filter((p) => !p.archived) ?? [];
  const filtered =
    people?.filter(
      (p) =>
        !!p.archived === archived &&
        (p.name + " " + p.email)
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    ) ?? [];
  const person = filtered.find((p) => p.email === selected) ?? filtered[0];
  return (
    <div className="min-h-screen bg-[#0c0c0b] text-[#f3efe6]">
      <SiteNavigation />
      <main
        data-site-main
        className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16"
      >
        <p className={eyebrow + " flex items-center gap-3"}>
          <CalendarDays className={gold} size={18} />
          ES@P / Recruiting
        </p>
        <h1 className="my-7 text-4xl font-medium tracking-[-.055em] sm:text-6xl">
          Candidate availability<span className={gold}>.</span>
        </h1>
        {!people ? (
          <form
            className="grid max-w-md gap-5"
            onSubmit={(e) => {
              e.preventDefault();
              void load();
            }}
          >
            <label className="grid gap-2">
              <span className={eyebrow}>Recruiter password</span>
              <input
                type="password"
                autoComplete="current-password"
                className={field}
                required
                disabled={busy}
                value={key}
                onChange={(e) => setKey(e.target.value)}
              />
            </label>
            <button className={primary} disabled={busy}>
              {busy ? "Checking…" : "View availability"}
              <ArrowRight size={18} />
            </button>
          </form>
        ) : (
          <>
            <div className="mb-6 flex flex-wrap items-center gap-5 text-sm">
              <p className="mr-auto">
                {active.filter((p) => p.submitted).length} of {active.length}{" "}
                candidates responded
              </p>
              <select
                className={field + " max-w-64"}
                aria-label="Display time zone"
                value={zone}
                onChange={(e) => setZone(e.target.value)}
              >
                {[
                  ...new Set([
                    eastern,
                    "UTC",
                    ...Intl.supportedValuesOf("timeZone"),
                  ]),
                ].map((z) => (
                  <option key={z} value={z}>
                    {z === eastern
                      ? "Purdue · Eastern time"
                      : z.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
              <button
                className="flex items-center gap-2"
                disabled={busy}
                onClick={load}
              >
                <RefreshCw size={15} className={busy ? "animate-spin" : ""} />
                Refresh
              </button>
              <button
                className="underline underline-offset-4"
                disabled={busy}
                onClick={logout}
              >
                Sign out
              </button>
            </div>
            {notice && (
              <p role="status" className="mb-4 text-[#daa000]">
                {notice}
              </p>
            )}
            <div className="grid items-start gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
              <aside className={border + " min-w-0"}>
                <div className="flex text-sm">
                  {[false, true].map((value) => (
                    <button
                      key={String(value)}
                      disabled={busy}
                      aria-pressed={archived === value}
                      className={
                        "flex-1 py-3 " +
                        (archived === value
                          ? "bg-[#daa000]/10 text-[#daa000]"
                          : "text-[#bbb]")
                      }
                      onClick={() => {
                        setArchived(value);
                        search("");
                        select("");
                        setNotice("");
                      }}
                    >
                      {value
                        ? "Removed (" + (people.length - active.length) + ")"
                        : "Active (" + active.length + ")"}
                    </button>
                  ))}
                </div>
                <input
                  type="search"
                  className={field}
                  placeholder="Search name or email"
                  aria-label="Search candidates"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
                <div className="max-h-56 overflow-y-auto md:max-h-[65vh]">
                  {filtered.map((p) => (
                    <button
                      key={p.email}
                      aria-pressed={person === p}
                      onClick={() => select(p.email)}
                      className={
                        "grid w-full gap-1 border-l-2 p-4 text-left hover:bg-white/5 " +
                        (person === p
                          ? "border-[#daa000] bg-[#daa000]/10"
                          : "border-transparent")
                      }
                    >
                      <span className="break-words">
                        {p.name}
                        {drafts.has(p.email) ? " • Unsaved" : ""}
                      </span>
                      <span
                        className={
                          "text-xs " + (p.submitted ? gold : "text-[#bbb]")
                        }
                      >
                        {!p.submitted
                          ? "Awaiting response"
                          : p.legacy
                            ? "Submitted"
                            : p.times.filter((t) => t[1] > now).length +
                              " upcoming blocks"}
                      </span>
                    </button>
                  ))}
                  {!person && (
                    <p className="p-4">
                      {query
                        ? "No matches."
                        : archived
                          ? "No removed candidates."
                          : "No active candidates."}
                    </p>
                  )}
                </div>
              </aside>
              {person && (
                <div className="grid min-w-0 gap-4">
                  {person.revision === undefined ? (
                    <p className={border + " p-4"}>
                      Update the Apps Script deployment to enable notes and
                      removal.
                    </p>
                  ) : (
                    <section className={border + " grid gap-3 p-5"}>
                      <label className="grid gap-3">
                        <span className={eyebrow}>
                          Private notes · {person.name}
                        </span>
                        <textarea
                          rows={3}
                          maxLength={4000}
                          disabled={busy}
                          placeholder="Add context for the recruiting team"
                          className={field + " py-3"}
                          value={drafts.get(person.email) ?? person.notes ?? ""}
                          onChange={(e) => {
                            const copy = new Map(drafts);
                            if (e.target.value === person.notes)
                              copy.delete(person.email);
                            else copy.set(person.email, e.target.value);
                            setDrafts(copy);
                            setNotice("");
                          }}
                        />
                      </label>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <button
                          disabled={busy || !drafts.has(person.email)}
                          className={primary}
                          onClick={() => update(person, "saveNotes")}
                        >
                          Save notes
                        </button>
                        <button
                          className="text-sm text-red-300 disabled:opacity-40"
                          disabled={busy || drafts.has(person.email)}
                          onClick={() =>
                            update(person, archived ? "restore" : "archive")
                          }
                        >
                          {archived ? "Restore candidate" : "Remove candidate"}
                        </button>
                      </div>
                    </section>
                  )}
                  <Schedule
                    key={person.email}
                    candidate={person}
                    zone={zone}
                    now={now}
                  />
                </div>
              )}
            </div>
          </>
        )}
        {error && (
          <p role="alert" className="mt-5 text-red-300">
            {error}
          </p>
        )}
      </main>
    </div>
  );
}
