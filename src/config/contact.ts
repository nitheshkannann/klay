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

  phone: '+91 XXXXXXXXXX',
  email: 'connectwithklay@gmail.com',
  website: 'yourcompany.com',
  location: 'City, Country',
  linkedin: '',  // e.g. 'https://www.linkedin.com/company/yourcompany' — empty = link hidden
  github: '',    // e.g. 'https://github.com/yourcompany'

  /**
   * Inquiry form backend. Leave empty until a backend / email service exists:
   * the form then validates, but tells the visitor honestly that nothing was sent
   * and offers a pre-filled email instead. Set to a POST endpoint that accepts JSON
   * (see src/services/inquiry.ts) to enable real submissions.
   */
  formEndpoint: '/api/inquiries',

  get phoneHref() { return `tel:${this.phone.replace(/\s/g, '')}` },
  get mailHref() { return `mailto:${this.email}` },
}
