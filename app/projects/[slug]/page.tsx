import { isProjectWebsite } from "@/lib/project-website"
import { existsSync } from "node:fs"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft, ArrowRight, ArrowUpRight, Cpu } from "lucide-react"

import { ProjectMediaCarousel } from "@/components/projects/project-media-carousel"
import Markdown from "@/components/Markdown"
import { SiteFooter } from "@/components/site/site-footer"
import { SiteNavigation } from "@/components/site/site-navigation"

import { resolveProjectImagePath } from "@/lib/project-media-path"
import {
  getAdditionalMarkdown,
  getAllProjectSlugs,
  getProjectMedia,
  getProjectPosts,
  loadMarkdown,
  loadMeta,
  loadPost,
} from "@/lib/projects"
import { projects as DATA } from "../_data"

export const dynamic = "error"
export const dynamicParams = false

const WIDE_RAIL = "site-rail mx-auto w-full lg:w-[calc(100%_-_48px)] 2xl:w-[calc(100%_-_80px)]"

export async function generateStaticParams(): Promise<Array<{ slug: string }>> {
  const contentSlugs = await getAllProjectSlugs()
  const dataSlugs = DATA.map((project) => project.slug)
  const unique = Array.from(new Set([...contentSlugs, ...dataSlugs]))
  return unique.map((slug) => ({ slug }))
}

type RouteParams = { slug: string }

export default async function ProjectDetailPage({
  params,
  searchParams,
}: {
  params: Promise<RouteParams>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  void searchParams
  const { slug } = await params

  const meta = await loadMeta(slug)
  const fallback = DATA.find((project) => project.slug === slug)
  if (!meta && !fallback) return notFound()

  const title = meta?.title && meta.title !== slug ? meta.title : fallback?.title ?? slug
  const website = fallback?.websiteUrl?.trim()
  const summary = (meta?.summary ?? fallback?.description) || undefined
  const notes = (await loadMarkdown(slug))?.replace(/^# .+\r?\n+/, "").trim()
  const content = notes && notes.toLowerCase() !== slug && notes !== "This page is currently being developed. Check back later for more information!" ? notes : null
  const extraPages = await getAdditionalMarkdown(slug)

  const postsMeta = await getProjectPosts(slug)
  const posts = await Promise.all(
    postsMeta.map(async (postMeta) => {
      const data = await loadPost(slug, postMeta.slug)
      return data
        ? {
            slug: postMeta.slug,
            title:
              (typeof data.meta.title === "string" && data.meta.title.trim()) ||
              postMeta.title ||
              postMeta.slug.replace(/[-_]/g, " "),
            date:
              (typeof data.meta.date === "string" && data.meta.date.trim()) ||
              postMeta.date ||
              undefined,
            content: data.content,
          }
        : null
    })
  )

  const postsClean = posts.filter(Boolean) as Array<{
    slug: string
    title: string
    date?: string
    content: string
  }>

  const media = await getProjectMedia(slug)
  const mediaCount = media.videos.length + media.docs.length + media.files.length
  const listedImages = (fallback?.images?.length ? fallback.images : fallback?.image ? [fallback.image] : [])
    .filter((image) => image !== "/projects/logo.png")
    .map((image) => resolveProjectImagePath(slug, image))
  const carouselImages = Array.from(new Set([...listedImages, ...media.images]))
    .filter((src) => !src.startsWith("/") || existsSync(`public${src}`))
  const Icon = fallback?.icon ?? Cpu
  const technologies = meta?.tags?.length ? meta.tags : fallback?.technologies ?? []
  const next = DATA[(DATA.findIndex((project) => project.slug === slug) + 1) % DATA.length]
  const label = "font-mono text-[0.68rem] uppercase tracking-[0.14em]"

  return (
    <div className="min-h-screen bg-[#0c0c0b] text-[#f3efe6]">
      <SiteNavigation />
      <main data-site-main>
        <section className="border-b border-white/10 bg-black">
          <div className={`${WIDE_RAIL} lg:border-x lg:border-white/10`}>
            <nav aria-label="Project navigation" className={`${label} flex items-center justify-between border-b border-white/10 px-5 py-5 text-[#ccc7bc] sm:px-10`}>
              <Link href="/projects" className="flex items-center gap-2 hover:text-[#f2c34f]"><ArrowLeft size={16} /> All projects</Link>
              {next && <Link href={`/projects/${next.slug}`} className="flex items-center gap-2 hover:text-[#f2c34f]">Next project <ArrowRight size={16} /></Link>}
            </nav>
            <div className="grid lg:grid-cols-2">
              <div className="flex min-w-0 flex-col justify-center px-5 py-9 sm:px-10 lg:min-h-[480px] lg:py-14 xl:px-14">
                <div className={`${label} flex items-center gap-4 text-[#f2c34f]`}>
                  <span className="flex items-center gap-2"><span className="size-2 rounded-full bg-current" />{fallback?.status ?? "Documented"}</span>
                  <span className="border-l border-white/25 pl-4 text-[#c6c1b8]">{fallback?.semester ?? meta?.semester}</span>
                </div>
                <h1 className="mt-6 text-balance text-[clamp(2.35rem,5.3vw,5.6rem)] font-medium leading-[1.02] tracking-[-0.06em] [overflow-wrap:anywhere]">{title}</h1>
                {summary && <p className="mt-5 max-w-xl text-base leading-relaxed text-[#c2bfb9] xl:text-lg">{summary}</p>}
                {website && isProjectWebsite(website) && (
                  <a
                    href={website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-6 inline-flex min-h-11 w-fit items-center gap-3 rounded-sm bg-[#f2c34f] px-5 text-sm font-medium text-black transition-colors hover:bg-[#ffda7a] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                  >
                    Visit project website
                    <ArrowUpRight size={17} aria-hidden="true" />
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                )}
                {!!fallback?.pms?.length && (
                  <div className="mt-8 border-t border-white/15 pt-5">
                    <p className={`${label} text-[#aaa59b]`}>Project {fallback.pms.length === 1 ? "lead" : "leads"}</p>
                    <p className="mt-2">{fallback.pms.join(", ")}</p>
                  </div>
                )}
              </div>
              <div className="relative aspect-[4/3] overflow-hidden bg-[#141411] lg:aspect-auto">
                {carouselImages.length ? <ProjectMediaCarousel key={slug} title={title} images={carouselImages} /> : (
                  <div className="absolute inset-0 grid place-items-center bg-[radial-gradient(#ffffff20_1px,transparent_1px)] bg-[size:20px_20px]">
                    <Icon aria-hidden="true" className="size-1/2 text-[#e5b747]" strokeWidth={0.8} />
                  </div>
                )}
              </div>
            </div>
            {!!technologies.length && (
              <div className="flex flex-wrap items-center gap-2 border-t border-white/10 px-5 py-6 sm:px-10">
                <h2 className={`${label} mr-5 w-full text-[#b9b4aa] sm:w-auto`}>Technologies</h2>
                {technologies.map((tech) => <span key={tech} className="rounded-sm border border-white/15 bg-white/5 px-3 py-1.5 text-sm text-[#dedbd4]">{tech}</span>)}
              </div>
            )}
          </div>
        </section>

        {content && (
          <section className="border-b border-white/10">
            <div className={`${WIDE_RAIL} grid gap-6 px-5 py-10 sm:px-10 lg:grid-cols-4 lg:border-x lg:border-white/10 lg:py-16`}>
              <h2 className={`${label} pt-2 text-[#f2c34f]`}>Project notes</h2>
              <article data-site-markdown className="min-w-0 max-w-[72ch] lg:col-span-3">
                <Markdown className="prose prose-invert max-w-none break-words" imageBase={`/projects/${slug}`}>
                  {content}
                </Markdown>
              </article>
            </div>
          </section>
        )}

        {!!extraPages.length && (
          <section className="border-b border-white/[0.08] bg-black">
            <div className={`${WIDE_RAIL} lg:border-x lg:border-white/[0.06]`}>
              <div className="border-b border-white/[0.08] px-5 py-9 sm:px-8 sm:py-10 lg:px-12 lg:py-12 xl:px-16">
                <p className="font-mono text-[0.57rem] uppercase tracking-[0.17em] text-[#f2c34f]">Additional documentation</p>
              </div>
              <div className="divide-y divide-white/[0.08]">
                {extraPages.map((page, index) => (
                  <article key={`${page.file}-${index}`} className="grid lg:grid-cols-12">
                    <div className="border-b border-white/[0.08] px-5 py-9 sm:px-8 sm:py-10 lg:col-span-3 lg:border-b-0 lg:border-r lg:px-10 lg:py-12">
                      <span className="font-mono text-[0.54rem] uppercase tracking-[0.15em] text-[#918e8a]">D-{String(index + 1).padStart(2, "0")}</span>
                      <h2 className="mt-3 text-2xl font-medium tracking-[-0.04em] text-[#e5dfd5]">{page.title}</h2>
                    </div>
                    <div data-site-markdown className="px-5 py-11 sm:px-8 sm:py-12 lg:col-span-9 lg:px-12 lg:py-16 xl:px-16">
                      <Markdown className="prose prose-invert max-w-none break-words" imageBase={`/projects/${slug}`}>
                        {page.content}
                      </Markdown>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>
        )}

        {!!postsClean.length && (
          <section className="border-b border-white/[0.08] bg-[#0c0c0b]">
            <div className={`${WIDE_RAIL} lg:border-x lg:border-white/[0.06]`}>
              <div className="border-b border-white/[0.08] px-5 py-9 sm:px-8 sm:py-10 lg:px-12 lg:py-12 xl:px-16">
                <p className="font-mono text-[0.57rem] uppercase tracking-[0.17em] text-[#f2c34f]">Build log</p>
              </div>
              <div className="divide-y divide-white/[0.08]">
                {postsClean.map((post, index) => (
                  <article key={post.slug} id={`post-${post.slug}`} className="grid lg:grid-cols-12">
                    <div className="px-5 py-9 sm:px-8 sm:py-10 lg:col-span-3 lg:border-r lg:border-white/[0.08] lg:px-10 lg:py-12">
                      <span className="font-mono text-[0.54rem] uppercase tracking-[0.15em] text-[#918e8a]">L-{String(index + 1).padStart(2, "0")}</span>
                      <h3 className="mt-3 text-2xl font-medium tracking-[-0.04em] text-[#e5dfd5]">{post.title}</h3>
                      {post.date && (
                        <p className="mt-3 font-mono text-[0.52rem] uppercase tracking-[0.13em] text-[#95918c]">
                          {new Date(post.date).toLocaleDateString()}
                        </p>
                      )}
                    </div>
                    <div data-site-markdown className="px-5 py-11 sm:px-8 sm:py-12 lg:col-span-9 lg:px-12 lg:py-16 xl:px-16">
                      <Markdown className="prose prose-invert max-w-none break-words" imageBase={`/projects/${slug}`}>
                        {post.content}
                      </Markdown>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>
        )}

        {mediaCount > 0 && (
          <section className="bg-black">
            <div className={`${WIDE_RAIL} lg:border-x lg:border-white/[0.06]`}>
              <div className="flex items-end justify-between gap-6 border-b border-white/[0.08] px-5 py-9 sm:px-8 sm:py-10 lg:px-12 lg:py-12 xl:px-16">
                <div>
                  <p className="font-mono text-[0.57rem] uppercase tracking-[0.17em] text-[#f2c34f]">Media</p>
                  <h2 className="mt-2 text-[clamp(2.4rem,3.8vw,4rem)] font-medium tracking-[-0.055em] text-[#e8e2d8]">Project artifacts</h2>
                </div>
                <span className="font-mono text-[0.54rem] uppercase tracking-[0.14em] text-[#8f8c87]">{mediaCount} {mediaCount === 1 ? "item" : "items"}</span>
              </div>

              {!!media.videos.length && (
                <div className="grid gap-px border-t border-white/[0.08] bg-white/[0.08] lg:grid-cols-2">
                  {media.videos.map((src, index) => {
                    const lower = src.toLowerCase()
                    const isFile = lower.endsWith(".mp4") || lower.endsWith(".webm")
                    return (
                      <div key={`${src}-${index}`} className="bg-black">
                        {isFile ? (
                          <video src={src} controls className="aspect-video w-full bg-black" preload="metadata" />
                        ) : (
                          <iframe
                            src={src}
                            title={`Video ${index + 1}`}
                            className="aspect-video w-full bg-black"
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                          />
                        )}
                      </div>
                    )
                  })}
                </div>
              )}

              {!!media.docs.length && (
                <div className="divide-y divide-white/[0.08] border-t border-white/[0.08]">
                  {media.docs.map((src, index) => {
                    const isPdf = src.toLowerCase().endsWith(".pdf")
                    return (
                      <div key={`${src}-${index}`} className="bg-black">
                        {isPdf ? (
                          <iframe src={`${src}#view=FitH`} title={`Document ${index + 1}`} className="h-[680px] w-full" loading="lazy" />
                        ) : (
                          <div className="flex items-center justify-between gap-4 px-5 py-4 sm:px-8 lg:px-12">
                            <span className="truncate text-sm text-[#afaca5]">{src}</span>
                            <a href={src} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 font-mono text-[0.56rem] uppercase tracking-[0.14em] text-[#b18b25] hover:text-[#f2c34f]">
                              Open <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </a>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}

              {!!media.files.length && (
                <div className="divide-y divide-white/[0.08] border-t border-white/[0.08]">
                  {media.files.map((file, index) => {
                    const renderCsv = () => {
                      if (!file.content) return null
                      const rows = file.content
                        .split(/\r?\n/)
                        .slice(0, 20)
                        .map((row) => row.split(","))
                      if (!rows.length) return null
                      const header = rows[0]
                      const body = rows.slice(1)
                      return (
                        <div className="overflow-x-auto">
                          <table className="min-w-full text-sm text-[#b8b5ae]">
                            <thead className="bg-white/[0.025]">
                              <tr>
                                {header.map((heading, headingIndex) => (
                                  <th key={headingIndex} className="border border-white/[0.08] px-3 py-2 text-left font-medium text-[#d1cbc0]">
                                    {heading}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {body.map((row, rowIndex) => (
                                <tr key={rowIndex}>
                                  {row.map((cell, cellIndex) => (
                                    <td key={cellIndex} className="border border-white/[0.08] px-3 py-2">
                                      {cell}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )
                    }

                    return (
                      <div key={`${file.url}-${index}`} className="bg-black">
                        <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-4 sm:px-8 lg:px-12">
                          <div className="truncate font-mono text-[0.56rem] uppercase tracking-[0.13em] text-[#a8a49e]">{file.name}</div>
                          <a href={file.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 font-mono text-[0.54rem] uppercase tracking-[0.13em] text-[#b18b25] hover:text-[#f2c34f]">
                            Open <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                          </a>
                        </div>

                        {file.kind === "html" ? (
                          <iframe src={file.url} title={file.name} className="h-[560px] w-full bg-white" loading="lazy" />
                        ) : file.kind === "code" && file.content ? (
                          <pre className="overflow-x-auto bg-[#090908] p-5 text-xs leading-relaxed text-[#c4bfb8] sm:p-8">{file.content}</pre>
                        ) : file.kind === "data" && file.ext === ".csv" ? (
                          <div className="p-5 sm:p-8">{renderCsv()}</div>
                        ) : null}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </section>
        )}
      </main>

      <SiteFooter />
    </div>
  )
}
