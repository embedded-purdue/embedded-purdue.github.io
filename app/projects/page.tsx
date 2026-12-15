import { existsSync } from "node:fs"
import { join } from "node:path"
import { resolveProjectImagePath } from "@/lib/project-media-path"
import { SiteFooter } from "@/components/site/site-footer"
import { SiteNavigation } from "@/components/site/site-navigation"
import { projects as RAW } from "./_data"
import type { Project } from "./_data"
import ProjectsGridClient from "./_ProjectsGridClient"

export const dynamic = "error"
export const revalidate = false

const WIDE_RAIL = "site-rail mx-auto w-full lg:w-[calc(100%_-_48px)] 2xl:w-[calc(100%_-_80px)]"

type SafeProject = Omit<Project, "icon">

function hasCover(slug: string, source?: string) {
  const path = resolveProjectImagePath(slug, source)
  return /^https?:/.test(path) || existsSync(join(process.cwd(), "public", path))
}

function sanitizeProjects(): SafeProject[] {
  return RAW.map((project) => ({
    slug: project.slug,
    title: project.title,
    description: project.description,
    image: hasCover(project.slug, project.image) ? project.image : undefined,
    images: project.images?.filter(source => hasCover(project.slug, source)),
    status: project.status,
    technologies: Array.isArray(project.technologies) ? project.technologies : [],
    pm: project.pm,
    pms: project.pms,
    semester: project.semester,
    readmeUrl: project.readmeUrl,
  }))
}

export default function ProjectsPage() {
  const projects = sanitizeProjects()
  return (
    <div className="min-h-screen bg-[#0c0c0b] text-[#f3efe6]">
      <SiteNavigation />

      <main data-site-main>
        <section className="bg-[#0c0c0b]">
          <div className={`${WIDE_RAIL} lg:border-x lg:border-white/[0.06]`}>
            <ProjectsGridClient projects={projects} />
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}
