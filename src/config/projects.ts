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
  { name: 'Marina', category: 'Web Application',
    description: 'A 3D ocean that reacts to how you feel. Marina reads your expression through the webcam and changes the sky, water and light to match, and you can talk to her: GPT-4o mini writes the reply and ElevenLabs speaks it.',
    stack: ['React', 'Three.js', 'Face-API.js', 'GPT-4o mini', 'ElevenLabs'],
    image: '/projects/marina.webp', url: 'https://speakwithmarina.netlify.app/' },
  { name: '3D Educational Maze', category: 'Game',
    description: 'A first-person browser maze that teaches pathfinding. Switch between BFS, DFS, Dijkstra, A* and Greedy to see each route drawn on the minimap while you dodge enemies on the way out. Built at a hackathon on an open-source labyrinth engine.',
    stack: ['JavaScript', 'Raycasting', 'Pathfinding algorithms', 'Python'],
    image: '/projects/3d-educational-maze.webp', url: 'https://3deducationalmazegame.netlify.app/' },
  { name: 'Emma', category: 'AI Agent',
    description: 'Our own multilingual voice agent for businesses. Emma talks with customers in English, Tamil, Hindi, Malayalam or Telugu, works out what they need and notes their preferences. Every call is stored with its recording and transcript.',
    stack: ['Voice AI', '5 languages', 'Speech-to-text', 'Call recordings'],
    image: '/projects/emma.webp' },
]
