import WorkCarousel from '../components/WorkCarousel'
import WorkIndex from '../components/WorkIndex'
import { projects, projectsIntro } from '../config/projects'

/**
 * Work: a pinned 3D scene (posters spin in a carousel, then fly into a flat gallery wall), followed by the pinned project index (list + per-project motion) and the closing stack.
 * Data lives in config/projects.ts.
 */
export default function Projects() {
  return (
    <section id="work" aria-labelledby="work-title" className="border-t border-line bg-midnight">
      <WorkCarousel projects={projects} heading={projectsIntro.heading} text={projectsIntro.text} />
      <WorkIndex projects={projects} ctaLabel={projectsIntro.allLabel} ctaTo={projectsIntro.allUrl.replace('#', '')} />
    </section>
  )
}
