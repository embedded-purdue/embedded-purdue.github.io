import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { field, formatters, primary } from "./shared";

export type Block = [number, number];
const minute = 60000;
const dayLength = 1440 * minute;
const clock = (m: number) =>
  String(Math.floor(m / 60)).padStart(2, "0") +
  ":" +
  String(m % 60).padStart(2, "0");
const minutes = (value: string) =>
  Number(value.split(":")[0]) * 60 + Number(value.split(":")[1]);

// Treat a local date as a grid coordinate. Only resolved UTC instants leave the editor.
function timeline(zone: string) {
  const local = new Intl.DateTimeFormat("sv-SE", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const wall = (t: number) =>
    Date.parse(local.format(t).replace(" ", "T") + "Z");
  const date = (t: number) => Math.floor(wall(t) / dayLength) * dayLength;
  function resolve(value: number) {
    const matches = new Set<number>();
    for (const probe of [value - dayLength, value, value + dayLength]) {
      const time = value + probe - wall(probe);
      if (wall(time) === value) matches.add(time);
    }
    return matches.size === 1 ? [...matches][0] : NaN;
  }
  return { wall, date, resolve };
}

export function Availability({
  zone,
  first,
  last,
  blocks,
  change,
}: {
  zone: string;
  first: number;
  last: number;
  blocks: Block[];
  change: (blocks: Block[]) => void;
}) {
  const local = useMemo(() => timeline(zone), [zone]);
  const f = useMemo(() => formatters("UTC"), []);
  const start = local.date(first);
  const final = local.date(last - minute);
  const [day, setDay] = useState(start);
  const [from, setFrom] = useState("09:00");
  const [to, setTo] = useState("12:00");
  const [overnight, setOvernight] = useState(false);
  const [message, setMessage] = useState("");
  const [drag, setDrag] = useState<{
    date: number;
    origin: number;
    at: number;
  }>();
  const scroll = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (scroll.current) scroll.current.scrollTop = 8 * 60;
  }, []);
  const week =
    start + Math.floor((day - start) / (7 * dayLength)) * 7 * dayLength;
  const dates = Array.from(
    { length: 7 },
    (_, i) => week + i * dayLength,
  ).filter((d) => d <= final);
  function add(date: number, a: number, b: number) {
    const left = local.resolve(date + a * minute),
      right = local.resolve(date + b * minute);
    if (!Number.isFinite(left) || !Number.isFinite(right))
      return setMessage(
        "One endpoint is skipped or repeated during a clock change. Pick a different time or switch to UTC.",
      );
    if (right <= left)
      return setMessage(
        "End must follow start. For overnight availability, select Next day.",
      );
    if (left <= Math.max(Date.now(), first) || right > last)
      return setMessage("Choose future times within the next 14 days.");
    const merged: Block[] = [];
    const next: Block = [left, right];
    for (const item of [...blocks, next].sort((a, b) => a[0] - b[0])) {
      const prev = merged.at(-1);
      if (prev && prev[1] >= item[0]) prev[1] = Math.max(prev[1], item[1]);
      else merged.push([...item]);
    }
    if (merged.length > 672)
      return setMessage("Please combine some blocks before adding more.");
    change(merged);
    setMessage(
      "Added " +
        f.day(date) +
        " · " +
        clock(a) +
        " – " +
        clock(b % 1440) +
        (b >= 1440 ? " next day" : ""),
    );
  }
  function choose(d: number) {
    setDay(d);
    setMessage("");
  }
  function position(e: React.PointerEvent<HTMLDivElement>) {
    return Math.min(
      1425,
      Math.max(
        0,
        Math.floor(
          (e.clientY - e.currentTarget.getBoundingClientRect().top) / 15,
        ) * 15,
      ),
    );
  }
  const ranges = blocks.map(([a, b]) => [local.wall(a), local.wall(b)]);
  return (
    <div className="mt-5 grid gap-4">
      <div className="flex items-center justify-between">
        <button
          aria-label="Previous week"
          disabled={week === start}
          className="disabled:opacity-25"
          onClick={() => choose(week - 7 * dayLength)}
        >
          <ChevronLeft />
        </button>
        <strong>
          {f.day(week)} – {f.day(dates[dates.length - 1])}
        </strong>
        <button
          aria-label="Next week"
          disabled={week + 7 * dayLength > final}
          className="disabled:opacity-25"
          onClick={() => choose(week + 7 * dayLength)}
        >
          <ChevronRight />
        </button>
      </div>
      <div className="border border-white/10 text-xs">
        <div
          className="grid bg-[#171715] pl-10"
          style={{ gridTemplateColumns: "repeat(7,minmax(0,1fr))" }}
        >
          {dates.map((date) => (
            <button
              key={date}
              aria-pressed={date === day}
              aria-label={f.day(date)}
              className={
                "grid gap-1 py-2 " +
                (date === day ? "bg-[#daa000] text-black" : "hover:bg-white/10")
              }
              onClick={() => choose(date)}
            >
              {f.weekday(date)}
              <strong className="text-base">{f.date(date)}</strong>
            </button>
          ))}
        </div>
        <div ref={scroll} className="h-[360px] overflow-y-auto">
          <div
            className="grid h-[1440px] select-none"
            style={{
              gridTemplateColumns: "40px repeat(7,minmax(0,1fr))",
              backgroundImage:
                "repeating-linear-gradient(to bottom,#ffffff22 0 1px,transparent 1px 30px,#ffffff0b 30px 31px,transparent 31px 60px)",
            }}
          >
            <div>
              {Array.from({ length: 24 }, (_, i) => (
                <div
                  key={i}
                  className="h-[60px] pt-1 text-center font-mono text-[10px] text-[#aaa]"
                >
                  {clock(i * 60)}
                </div>
              ))}
            </div>
            {dates.map((date) => {
              const limits = (a: number, b: number) => ({
                top: Math.max(0, a),
                height: Math.min(b, 1440) - Math.max(0, a),
              });
              const drawn = drag?.date === date ? drag : undefined;
              return (
                <div
                  key={date}
                  aria-hidden="true"
                  className={
                    "relative cursor-crosshair touch-pan-y border-l border-white/10 " +
                    (date === day ? "bg-[#daa000]/5" : "")
                  }
                  onPointerDown={(e) => {
                    if (e.button !== 0 || !e.isPrimary) return;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    const at = position(e);
                    setDrag({ date, origin: at, at });
                  }}
                  onPointerMove={(e) => {
                    if (drawn) setDrag({ ...drawn, at: position(e) });
                  }}
                  onPointerCancel={() => setDrag(undefined)}
                  onPointerUp={(e) => {
                    if (!drawn) return;
                    const at = position(e);
                    const a = Math.min(drawn.origin, at),
                      b =
                        Math.max(drawn.origin, at) +
                        (drawn.origin === at ? 60 : 0);
                    setDrag(undefined);
                    choose(date);
                    setFrom(clock(a));
                    setTo(clock(b % 1440));
                    setOvernight(b >= 1440);
                    if (drawn.origin !== at) add(date, a, b);
                  }}
                >
                  {date === start && (
                    <div
                      className="absolute inset-x-0 top-0 pointer-events-none bg-black/65"
                      style={{ height: (local.wall(first) - date) / minute }}
                    />
                  )}
                  {date === final && (
                    <div
                      className="absolute inset-x-0 bottom-0 pointer-events-none bg-black/65"
                      style={{
                        height: Math.max(
                          0,
                          1440 - (local.wall(last) - date) / minute,
                        ),
                      }}
                    />
                  )}
                  {ranges.map(([a, b], i) => {
                    const top = (a - date) / minute,
                      end = (b - date) / minute;
                    if (end <= 0 || top >= 1440) return null;
                    return (
                      <div
                        key={i}
                        className="pointer-events-none absolute inset-x-px overflow-hidden rounded-sm bg-[#daa000] text-center text-[10px] font-semibold text-black"
                        style={limits(top, end)}
                      >
                        {clock(Math.max(0, top))}
                        <br />
                        {clock(Math.min(1440, end))}
                      </div>
                    );
                  })}
                  {drawn && (
                    <div
                      className="absolute inset-x-0 bg-amber-200/60"
                      style={limits(
                        Math.min(drawn.at, drawn.origin),
                        Math.max(drawn.at, drawn.origin) + 1,
                      )}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <form
        className="grid gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          add(day, minutes(from), minutes(to) + (overnight ? 1440 : 0));
        }}
      >
        <p className="font-medium">{f.day(day)} · Exact times</p>
        <div className="grid grid-cols-2 gap-3">
          <label className="grid min-w-0 gap-1 text-sm">
            Start
            <input
              type="time"
              className={field + " min-w-0 [color-scheme:dark]"}
              required
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </label>
          <label className="grid min-w-0 gap-1 text-sm">
            End
            <input
              type="time"
              className={field + " min-w-0 [color-scheme:dark]"}
              required
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={overnight}
              onChange={(e) => setOvernight(e.target.checked)}
            />
            Next day
          </label>
          <button className={primary}>Add block</button>
        </div>
        <p role="status" className="text-sm text-[#efce81]">
          {message}
        </p>
      </form>
    </div>
  );
}
