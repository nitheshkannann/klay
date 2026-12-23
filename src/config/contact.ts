/** ALL contact details live here. Replace the placeholders. */
/** Example project descriptions typed into the form's empty message box. Edit freely. */
export const messageExamples = [
  'I want to build a website for my business…',
  'I need a mobile app for my customers…',
  'We want to add an AI assistant to our product…',
  'Can you automate our manual reporting?…',
]

export const contact = {
  // Shown on the laptop screen in the Why Us animation
  heading: ["LET'S BUILD", 'SOMETHING.'],
  subheading: "Have an idea? Let's make it happen.",
  ctaLabel: 'START A CONVERSATION →',

  phone: '+91 80642 76267',   // also what LET'S TALK in the navbar calls
  /** Customer support lines, shown in the Contact section and the footer */
  support: ['+91 82489 83517', '+91 93445 03223'],
  email: 'connectwithklay@gmail.com',
  website: 'www.klay.digital',
  location: 'India',
  linkedin: '',  // e.g. 'https://www.linkedin.com/company/yourcompany' — empty = link hidden
  github: '',    // e.g. 'https://github.com/yourcompany'

  /**
   * Inquiry form backend. Leave empty until a backend / email service exists:
   * the form then validates, but tells the visitor honestly that nothing was sent
   * and offers a pre-filled email instead. Set to a POST endpoint that accepts JSON
   * (see src/services/inquiry.ts) to enable real submissions.
   */
  // The website is served by Cloudflare Pages, the API by Netlify (netlify/functions). Locally it is the dev server's /api.
  formEndpoint: `${import.meta.env.VITE_API_URL ?? (import.meta.env.PROD ? 'https://klay-digital.netlify.app' : '')}/api/inquiries`,

  get phoneHref() { return `tel:${this.phone.replace(/\s/g, '')}` },
  telHref(n: string) { return `tel:${n.replace(/\s/g, '')}` },
  get mailHref() { return `mailto:${this.email}` },
}
