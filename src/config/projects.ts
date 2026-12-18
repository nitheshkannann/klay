/**
 * Add real projects here. Every field is optional except name/description/category/stack.
 * `image` — path under /public (e.g. '/projects/acme.webp'); without it a neutral placeholder preview is drawn.
 * `url` / `caseStudyUrl` — links only render when filled in.
 * Placeholders are flagged `placeholder: true`; remove that flag for real work.
 */
export type Project = {
  name: string; description: string; category: string; stack: string[]
  image?: string; url?: string; caseStudyUrl?: string; placeholder?: boolean
}
export const projectsIntro = {
  heading: 'SELECTED WORK.',
  text: "A collection of digital products, experiments and solutions we've created.",
  allLabel: 'VIEW ALL PROJECTS',
  allUrl: '#contact', // point at your portfolio page when it exists
}
export const projects: Project[] = [
  { name: 'Project Name', category: 'Web Application', stack: ['React', 'TypeScript', 'Node.js'], placeholder: true,
    description: 'Short description of the problem, the solution and the result. Replace with real project details.' },
  { name: 'Project Name', category: 'AI Application', stack: ['Python', 'LLM APIs', 'React'], placeholder: true,
    description: 'Short description of the problem, the solution and the result. Replace with real project details.' },
  { name: 'Project Name', category: 'Mobile Application', stack: ['React Native', 'TypeScript'], placeholder: true,
    description: 'Short description of the problem, the solution and the result. Replace with real project details.' },
  { name: 'Project Name', category: 'AI Agent', stack: ['Python', 'Tool use', 'Automation'], placeholder: true,
    description: 'Short description of the problem, the solution and the result. Replace with real project details.' },
  { name: 'Project Name', category: 'Website', stack: ['Next.js', 'CMS'], placeholder: true,
    description: 'Short description of the problem, the solution and the result. Replace with real project details.' },
]
