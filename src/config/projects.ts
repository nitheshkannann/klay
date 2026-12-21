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
  { name: 'Sri Suriya Computers', category: 'Website',
    description: 'Website for a Chennai printer repair, sales and toner-refilling business: an interactive 3D printer in the hero, services, a priced toner catalogue, customer testimonials and a service-booking form.',
    stack: ['React', 'Vite', '3D model-viewer', 'Netlify'],
    image: '/projects/sri-suriya-computers.webp', url: 'https://srisuriyacomputers.netlify.app/' },
  { name: 'Xeno CRM', category: 'AI Application',
    description: 'AI-native marketing CRM: an AI agent plans segments and writes campaigns with Gemini, using RAG over past campaign results stored in pgvector. Campaigns go out by email, SMS and WhatsApp through BullMQ queues on Redis.',
    stack: ['Gemini + RAG', 'BullMQ + Redis', 'PostgreSQL + pgvector', 'Hono', 'React'],
    image: '/projects/xeno-crm.webp', url: 'https://xeno-crm-frontend-phi.vercel.app/' },
  { name: 'Project Name', category: 'Web Application', stack: ['React', 'TypeScript', 'Node.js'], placeholder: true,
    description: 'Short description of the problem, the solution and the result. Replace with real project details.' },
  { name: 'Project Name', category: 'Mobile Application', stack: ['React Native', 'TypeScript'], placeholder: true,
    description: 'Short description of the problem, the solution and the result. Replace with real project details.' },
  { name: 'Project Name', category: 'AI Agent', stack: ['Python', 'Tool use', 'Automation'], placeholder: true,
    description: 'Short description of the problem, the solution and the result. Replace with real project details.' },
]
