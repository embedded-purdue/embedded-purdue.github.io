"use client"

import type { ChangeEvent } from "react"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Pause, Play, ArrowRight, ArrowUpRight, ChevronDown, Search, X } from "lucide-react"

import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { resolveProjectImagePath } from "@/lib/project-media-path"
import { allStatuses, collectSemesters, collectTechs } from "./_data"
import type { Project as DataProject } from "./_data"

type Project = Omit<DataProject, "description" | "image" | "icon"> & {
  description?: string
  image?: string
}

const STATUS_ORDER: Record<string, number> = { Active: 0, Planned: 1, Completed: 2 }

const TRIGGER_CLS =
  "group flex h-11 w-full items-center gap-2 border-0 border-b border-white/[0.16] bg-transparent px-0 font-mono text-[0.65rem] uppercase tracking-[0.1em] text-[#cbc7bf] outline-none transition-colors hover:border-[#daa000]/45 hover:text-[#e6e0d5] focus-visible:border-[#daa000]/70 data-[state=open]:border-[#daa000] data-[state=open]:text-[#f2c34f] xl:w-44"
const TRIGGER_LABEL_CLS = "min-w-0 flex-1 truncate text-left"
const MENU_CLS =
  "min-w-[var(--radix-dropdown-menu-trigger-width)] rounded-none border-white/[0.16] bg-[#10100e] p-1 text-[#d8d4cd] shadow-[0_16px_40px_rgba(0,0,0,.4)] motion-reduce:animate-none"
const MENU_ITEM_CLS =
  "min-h-11 cursor-pointer rounded-none py-2.5 text-sm focus:bg-[#daa000]/[0.1] focus:text-[#f2c34f] data-[state=checked]:text-[#f2c34f]"

function resolveProjectHref(project: Project): { href: string; external: boolean } {
  const url = project.readmeUrl?.trim()
  if (url && /^https?:\/\//i.test(url)) return { href: url, external: true }
  if (url && url.startsWith("/content/")) return { href: `/projects/${project.slug}`, external: false }
  if (url && url.startsWith("/projects/")) return { href: url, external: false }
  return { href: `/projects/${project.slug}`, external: false }
}

function encodeTechs(techs: string[]) {
  return techs.join(",")
}

function decodeTechs(raw: string) {
  return raw ? raw.split(",").filter(Boolean) : []
}

function statusClass(status: string) {
  if (status === "Active") return "border-[#daa000]/50 bg-[#171409]/95 text-[#edc458]"
  return "border-white/[0.2] bg-[#0c0c0b]/90 text-[#c9c5be]"
}

function ProjectCover({ source, title }: { source: string; title: string }) {
  const [failedSource, setFailedSource] = useState<string | null>(null)
  const isPlaceholder = source === "/projects/logo.png" || source === failedSource

  return isPlaceholder ? (
    <div className="absolute inset-0 grid place-items-center bg-[linear-gradient(rgba(218,160,0,.055)_1px,transparent_1px),linear-gradient(90deg,rgba(218,160,0,.055)_1px,transparent_1px)] bg-[size:32px_32px]">
      <img src="/logo.svg" alt="" className="h-auto w-40 max-w-[48%] opacity-65" loading="lazy" decoding="async" />
    </div>
  ) : (
    <img
      src={source}
      alt={`${title} project`}
      className="absolute inset-0 h-full w-full object-cover opacity-[0.95] transition-opacity duration-300 ease-out group-hover:opacity-100"
      loading="lazy"
      decoding="async"
      onError={() => setFailedSource(source)}
    />
  )
}

function TechCheckboxDropdown({
  allTechs,
  selectedTechs,
  onChange,
}: {
  allTechs: string[]
  selectedTechs: string[]
  onChange: (next: string[]) => void
}) {
  function toggle(tech: string) {
    onChange(
      selectedTechs.includes(tech)
        ? selectedTechs.filter((selected) => selected !== tech)
        : [...selectedTechs, tech]
    )
  }

  const label =
    selectedTechs.length === 0
      ? "All technologies"
      : selectedTechs.length === 1
        ? selectedTechs[0]
        : `${selectedTechs.length} technologies`

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className={TRIGGER_CLS} aria-label={`Filter technologies: ${label}`}>
          <span className={TRIGGER_LABEL_CLS}>{label}</span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 transition-transform group-data-[state=open]:rotate-180" aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" collisionPadding={16} className={`${MENU_CLS} w-64 max-h-80`}>
        {selectedTechs.length > 0 && (
          <DropdownMenuItem onSelect={() => onChange([])} className={`${MENU_ITEM_CLS} border-b border-white/[0.1]`}>
            <X className="h-3 w-3" aria-hidden="true" />
            Clear selection
          </DropdownMenuItem>
        )}
        {allTechs.map((tech) => (
          <DropdownMenuCheckboxItem
            key={tech}
            checked={selectedTechs.includes(tech)}
            onCheckedChange={() => toggle(tech)}
            onSelect={(event) => event.preventDefault()}
            className={MENU_ITEM_CLS}
          >
            {tech}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function SelectDropdown({
  value,
  options,
  placeholder,
  onChange,
}: {
  value: string
  options: string[]
  placeholder: string
  onChange: (value: string) => void
}) {
  const label = value === "all" ? placeholder : value

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className={TRIGGER_CLS} aria-label={`${placeholder}: ${label}`}>
          <span className={TRIGGER_LABEL_CLS}>{label}</span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 transition-transform group-data-[state=open]:rotate-180" aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" collisionPadding={16} className={MENU_CLS}>
        <DropdownMenuRadioGroup value={value} onValueChange={onChange}>
          <DropdownMenuRadioItem value="all" className={MENU_ITEM_CLS}>{placeholder}</DropdownMenuRadioItem>
          {options.map((option) => (
            <DropdownMenuRadioItem key={option} value={option} className={MENU_ITEM_CLS}>{option}</DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function ProjectBench({ projects }: { projects: Project[] }) {
  const surface = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; scroll: number; moved: boolean } | null>(null)
  const [paused, setPaused] = useState(false)
  const [overflow, setOverflow] = useState(false)
  const [reduced, setReduced] = useState(false)
  const interacting = useRef(false)
  const resumeAt = useRef(0)
  const delay = () => {
    resumeAt.current = performance.now() + 2500
  }

  useEffect(() => {
    const node = surface.current!
    const track = node.firstElementChild as HTMLElement
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)")
    const update = () => setReduced(motion.matches)
    update()
    motion.addEventListener("change", update)
    const resize = new ResizeObserver(() => setOverflow(track.offsetWidth > node.clientWidth))
    resize.observe(node)
    resize.observe(track)
    return () => {
      resize.disconnect()
      motion.removeEventListener("change", update)
    }
  }, [])

  useEffect(() => {
    const node = surface.current!
    node.scrollTo({ left: 0, behavior: "instant" })
  }, [projects])

  const loop = overflow && !reduced
  useEffect(() => {
    if (!loop || paused) return
    const node = surface.current!
    let frame = 0
    let last = performance.now()
    let remainder = 0
    const tick = (now: number) => {
      const elapsed = Math.min(64, now - last)
      last = now
      if (
        !interacting.current &&
        now >= resumeAt.current &&
        !node.querySelector(":focus-visible") &&
        !node.matches(":focus-visible")
      ) {
        // Carry fractional pixels across frames so speed is independent of refresh rate.
        remainder += elapsed * 0.022
        const pixels = Math.floor(remainder)
        if (pixels) {
          remainder -= pixels
          const width = node.firstElementChild!.getBoundingClientRect().width
          node.scrollTo({ left: (node.scrollLeft + pixels) % width, behavior: "instant" })
        }
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [loop, paused])

  const pan = (direction: number) => {
    const node = surface.current
    if (!node) return
    delay()
    const step = direction * node.clientWidth * 0.8
    if (loop) {
      const width = node.firstElementChild!.getBoundingClientRect().width
      if (node.scrollLeft + step < 0) node.scrollLeft += width
      else if (node.scrollLeft >= width) node.scrollLeft -= width
    }
    node.scrollBy({ left: step, behavior: reduced ? "instant" : "smooth" })
  }

  return (
    <div className="bg-[#151614]">
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-2 font-mono text-[10px] uppercase tracking-widest text-stone-300 sm:px-10">
        Drag to explore
        <div className="flex">
          {loop && (
            <button
              type="button"
              aria-label={paused ? "Play carousel" : "Pause carousel"}
              className="grid size-10 place-items-center border border-white/15 hover:text-amber-300"
              onClick={() => setPaused((value) => !value)}
            >
              {paused ? <Play size={15} /> : <Pause size={15} />}
            </button>
          )}
          {[-1, 1].map((direction) => (
            <button
              key={direction}
              aria-label={direction === 1 ? "Next projects" : "Previous projects"}
              className="grid size-10 place-items-center border border-white/15 hover:text-amber-300"
              onClick={() => pan(direction)}
            >
              <ArrowRight size={16} className={direction === -1 ? "rotate-180" : ""} />
            </button>
          ))}
        </div>
      </div>
      <div
        ref={surface}
        role="region"
        aria-label="Scrollable project workbench"
        tabIndex={0}
        className="flex cursor-grab select-none overflow-x-auto overscroll-x-contain active:cursor-grabbing [scrollbar-width:none]"
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse") interacting.current = true
        }}
        onPointerLeave={() => {
          interacting.current = false
        }}
        onPointerUp={(event) => {
          if (event.pointerType !== "mouse") interacting.current = false
          delay()
        }}
        onWheel={delay}
        onDragStart={(event) => event.preventDefault()}
        onPointerDown={(event) => {
          interacting.current = true
          drag.current = null
          if (event.pointerType === "mouse" && event.button === 0)
            drag.current = { x: event.clientX, scroll: event.currentTarget.scrollLeft, moved: false }
        }}
        onPointerMove={(event) => {
          const start = drag.current
          if (!start || event.buttons !== 1 || (Math.abs(event.clientX - start.x) < 5 && !start.moved)) return
          start.moved = true
          event.currentTarget.setPointerCapture(event.pointerId)
          event.currentTarget.scrollTo({ left: start.scroll + start.x - event.clientX, behavior: "instant" })
        }}
        onPointerCancel={() => {
          interacting.current = false
          delay()
          drag.current = null
        }}
        onClickCapture={(event) => {
          if (event.detail && drag.current?.moved) event.preventDefault()
          drag.current = null
        }}
      >
        {(loop ? [0, 1] : [0]).map((copy) => (
          <div
            key={copy}
            aria-hidden={copy === 1 || undefined}
            className="grid shrink-0 w-max min-w-full grid-flow-col auto-cols-[min(72vw,310px)] justify-start gap-x-10 gap-y-9 px-5 pt-8 pb-14 sm:pt-12 sm:pb-20"
            style={{
              gridTemplateRows: projects.length > 3 ? "auto auto" : "auto",
              backgroundImage: "radial-gradient(#393b36 1px,transparent 1px)",
              backgroundSize: "18px 18px",
            }}
          >
            {projects.map((project, index) => {
              const { href, external } = resolveProjectHref(project)
              return (
                <a
                  key={project.slug}
                  tabIndex={copy ? -1 : undefined}
                  href={href}
                  target={external ? "_blank" : undefined}
                  rel={external ? "noopener noreferrer" : undefined}
                  className="group relative block border border-stone-300 bg-[#ede9dd] p-2 text-stone-900 shadow-[0_12px_20px_#0007] transition-transform hover:z-10 hover:!rotate-0 hover:scale-[1.03] focus-visible:outline-amber-300"
                  style={{
                    rotate: [-3, 2, 2, -1, -2, 3][index % 6] + "deg",
                    top: Math.floor(index / 2) % 2 ? 24 : 0,
                  }}
                >
                  <div className="relative aspect-[1.9] overflow-hidden bg-black">
                    <ProjectCover
                      source={resolveProjectImagePath(project.slug, project.images?.[0] || project.image)}
                      title={project.title}
                    />
                  </div>
                  <div className="flex items-center gap-3 px-1 pb-1 pt-3">
                    <span className="bg-[#f4c64d] px-2 py-1 font-mono text-xs">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="truncate text-lg font-semibold tracking-tight">
                      {project.title.split(" (")[0]}
                    </span>
                    <ArrowUpRight size={16} className="ml-auto shrink-0" />
                  </div>
                </a>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}

function ProjectIndex({ projects }: { projects: Project[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="font-mono text-xs uppercase tracking-wider text-amber-300">
          <tr>
            {["Project", "Semester", "Lead", "Technologies", "Status"].map((label) => (
              <th key={label} className="p-5">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {projects.map((project) => {
            const { href, external } = resolveProjectHref(project)
            return (
              <tr key={project.slug} className="border-t border-white/10 text-stone-300 hover:bg-white/5">
                <td className="min-w-48 p-5 font-medium text-white">
                  <a
                    href={href}
                    target={external ? "_blank" : undefined}
                    rel="noopener noreferrer"
                    className="hover:text-amber-300"
                  >
                    {project.title} ↗
                  </a>
                </td>
                <td className="p-5">{project.semester || "—"}</td>
                <td className="p-5">{project.pms?.join(", ") || project.pm || "—"}</td>
                <td className="p-5">{project.technologies.join(", ")}</td>
                <td className="p-5">{project.status === "Planned" ? "—" : project.status}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export default function ProjectsGridClient({ projects }: { projects: Project[] }) {
  const [view, setView] = useState("Workbench")
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const selectedStatus = allStatuses.find((status) => status === searchParams.get("status")) ?? "all"
  const selectedTechs = useMemo(() => decodeTechs(searchParams.get("techs") ?? ""), [searchParams])
  const selectedSemester = searchParams.get("semester") ?? "all"
  const urlQuery = searchParams.get("q") ?? ""
  const [query, setQuery] = useState(urlQuery)
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    setQuery(urlQuery)
  }, [urlQuery])

  useEffect(
    () => () => {
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current)
    },
    []
  )

  const allTechs = useMemo(() => collectTechs(projects), [projects])
  const allSemesters = useMemo(() => collectSemesters(projects), [projects])

  const filtered = useMemo(() => {
    const normalizedQuery = query.toLowerCase()
    const results = projects.filter((project) => {
      const statusMatches = selectedStatus === "all" || project.status === selectedStatus
      const techMatches =
        selectedTechs.length === 0 || selectedTechs.every((tech) => project.technologies.includes(tech))
      const semesterMatches = selectedSemester === "all" || project.semester === selectedSemester
      const queryMatches =
        !normalizedQuery ||
        project.title.toLowerCase().includes(normalizedQuery) ||
        project.description?.toLowerCase().includes(normalizedQuery) ||
        project.technologies.some((tech) => tech.toLowerCase().includes(normalizedQuery))

      return statusMatches && techMatches && semesterMatches && queryMatches
    })

    const noFilters =
      selectedStatus === "all" &&
      selectedTechs.length === 0 &&
      selectedSemester === "all" &&
      !normalizedQuery

    return results.sort((a, b) => {
      if (noFilters) {
        const statusDifference = (STATUS_ORDER[a.status] ?? 99) - (STATUS_ORDER[b.status] ?? 99)
        if (statusDifference !== 0) return statusDifference
      }
      return a.title.localeCompare(b.title)
    })
  }, [projects, query, selectedSemester, selectedStatus, selectedTechs])

  const hrefWith = useCallback(
    (status: string, techs: string[], semester: string, search: string) => {
      const params = new URLSearchParams()
      if (status !== "all") params.set("status", status)
      if (techs.length) params.set("techs", encodeTechs(techs))
      if (semester !== "all") params.set("semester", semester)
      if (search) params.set("q", search)
      const serialized = params.toString()
      return serialized ? `${pathname}?${serialized}` : pathname
    },
    [pathname]
  )

  const navigate = useCallback(
    (status: string, techs: string[], semester: string, search: string) => {
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current)
      router.push(hrefWith(status, techs, semester, search), { scroll: false })
    },
    [hrefWith, router]
  )

  function handleSelect(param: "status" | "semester", value: string) {
    if (param === "status") navigate(value, selectedTechs, selectedSemester, query)
    else navigate(selectedStatus, selectedTechs, value, query)
  }

  function handleSearchChange(event: ChangeEvent<HTMLInputElement>) {
    const nextQuery = event.target.value
    setQuery(nextQuery)
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current)
    searchTimerRef.current = setTimeout(() => {
      router.replace(hrefWith(selectedStatus, selectedTechs, selectedSemester, nextQuery), { scroll: false })
    }, 220)
  }

  const hasFilters =
    selectedStatus !== "all" || selectedTechs.length > 0 || selectedSemester !== "all" || Boolean(query)

  function clearFilters() {
    setQuery("")
    navigate("all", [], "all", "")
  }

  return (
    <>
      <div className="border-b border-white/[0.08] px-5 py-5 sm:px-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-5">
          <h1 className="text-5xl font-medium tracking-[-.06em] sm:text-7xl">Projects<span className="text-[#f4c64d]">.</span></h1>
          <div role="group" aria-label="Project view" className="flex border border-white/20">
            {["Workbench", "Gallery", "Index"].map(mode => (
              <button key={mode} aria-pressed={view === mode} onClick={() => setView(mode)}
                className="min-h-11 px-3 font-mono text-xs uppercase tracking-wider hover:text-amber-300 aria-pressed:bg-[#f4c64d] aria-pressed:text-black sm:px-5">
                {mode}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-5 xl:flex-row xl:items-end">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-0 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9a9690]" aria-hidden="true" />
            <input
              value={query}
              onChange={handleSearchChange}
              aria-label="Search projects"
              autoComplete="off"
              spellCheck={false}
              placeholder="Search projects, systems, technologies…"
              className="h-11 w-full border-0 border-b border-white/[0.16] bg-transparent py-2 pl-7 pr-4 text-sm text-[#e5dfd4] outline-none transition-colors placeholder:text-[#b4afa8] focus:border-[#daa000]/70"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3 xl:flex xl:gap-6">
            <SelectDropdown
              value={selectedStatus}
              options={[...allStatuses]}
              placeholder="All statuses"
              onChange={(value) => handleSelect("status", value)}
            />
            <TechCheckboxDropdown
              allTechs={allTechs}
              selectedTechs={selectedTechs}
              onChange={(techs) => navigate(selectedStatus, techs, selectedSemester, query)}
            />
            <SelectDropdown
              value={selectedSemester}
              options={allSemesters}
              placeholder="All semesters"
              onChange={(value) => handleSelect("semester", value)}
            />
          </div>
        </div>

        <div className="mt-5 flex min-h-5 flex-wrap items-center justify-between gap-3 font-mono text-[0.625rem] uppercase tracking-[0.13em]">
          <span role="status" className="text-[#b6b1ab]">
            {filtered.length} project{filtered.length === 1 ? "" : "s"}{hasFilters ? " matching filters" : " in archive"}
          </span>
          {hasFilters && (
            <button type="button" onClick={clearFilters} className="inline-flex min-h-8 items-center gap-2 uppercase tracking-[0.13em] text-[#ccc7bf] transition-colors hover:text-[#f2c34f]">
              <X className="h-3 w-3" aria-hidden="true" />
              Clear all
            </button>
          )}
        </div>
      </div>

      {!filtered.length ? (
        <div className="px-5 py-20 text-center sm:px-8 lg:px-12 lg:py-24">
          <p className="font-mono text-[0.58rem] uppercase tracking-[0.17em] text-[#94908b]">No matching systems</p>
          <h2 className="mt-3 text-3xl font-medium tracking-[-0.05em] text-[#ded8cd]">Nothing fits those filters</h2>
          <button type="button" onClick={clearFilters} className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm text-[#d8aa27] transition-colors hover:text-[#f2c34f]">
            Reset project archive
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : view === "Workbench" ? (
        <ProjectBench projects={filtered} />
      ) : view === "Index" ? (
        <ProjectIndex projects={filtered} />
      ) : (
        <div className="grid auto-rows-fr gap-px bg-white/[0.08] md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((project) => {
            const image = resolveProjectImagePath(project.slug, project.images?.[0] || project.image)
            const { href, external } = resolveProjectHref(project)

            const inner = (
              <article className="group flex h-full min-h-[440px] flex-col bg-[#0c0c0b] transition-colors hover:bg-[#11110f]">
                <div className="relative h-[210px] shrink-0 overflow-hidden border-b border-white/[0.08] bg-black">
                  <ProjectCover source={image} title={project.title} />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/10" />
                  <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-3 p-4">
                    {project.status !== "Planned" && (
                      <span className={`border px-2.5 py-1 font-mono text-[0.625rem] uppercase tracking-[0.12em] ${statusClass(project.status)}`}>
                        {project.status}
                      </span>
                    )}
                    {project.semester && (
                      <span className="ml-auto bg-black/85 px-2.5 py-1 font-mono text-[0.625rem] uppercase tracking-[0.1em] text-[#ccc7bf]">
                        {project.semester}
                      </span>
                    )}
                  </div>
                  <ArrowUpRight className="absolute bottom-4 right-4 h-5 w-5 text-[#d6d2cb] transition-transform group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:text-[#f2c34f]" aria-hidden="true" />
                </div>

                <div className="flex flex-1 flex-col px-5 py-6 sm:px-7 sm:py-7">
                  <p className="font-mono text-[0.625rem] uppercase tracking-[0.14em] text-[#b6b1ab]">Project / {project.slug}</p>
                  <h2 className="mt-2.5 text-[1.65rem] font-medium leading-[1.02] tracking-[-0.05em] text-[#e9e4da]">
                    {project.title}
                  </h2>
                  {project.description && (
                    <p className="mt-4 line-clamp-3 text-sm leading-6 text-[#beb9b1]">
                      {project.description}
                    </p>
                  )}

                  {!!project.technologies.length && (
                    <div className="mt-auto pt-6">
                      <div className="flex flex-wrap gap-x-3 gap-y-2 border-t border-white/[0.1] pt-4">
                        {project.technologies.slice(0, 5).map((technology) => (
                          <span key={`${project.slug}-${technology}`} className="font-mono text-[0.625rem] uppercase tracking-[0.1em] text-[#b6b1ab]">
                            {technology}
                          </span>
                        ))}
                        {project.technologies.length > 5 && (
                          <span className="font-mono text-[0.625rem] uppercase tracking-[0.1em] text-[#b6b1ab]">
                            +{project.technologies.length - 5}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </article>
            )

            return external ? (
              <a
                key={project.slug}
                href={href}
                aria-label={`View ${project.title}`}
                target="_blank"
                rel="noopener noreferrer"
                data-site-lift="card"
                className="block h-full no-underline"
              >
                {inner}
              </a>
            ) : (
              <Link
                key={project.slug}
                href={href}
                aria-label={`View ${project.title}`}
                prefetch={false}
                data-site-lift="card"
                className="block h-full no-underline"
              >
                {inner}
              </Link>
            )
          })}
        </div>
      )}
    </>
  )
}
