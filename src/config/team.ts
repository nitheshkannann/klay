/** Add / remove members by editing this array. Links render only when filled in. `image` = path under /public. */
export type Member = { name: string; role: string; bio: string; image?: string; linkedin?: string; github?: string; portfolio?: string }
export const teamIntro = {
  heading: 'THE PEOPLE BEHIND THE BUILD.',
  text: 'A team of developers, creators and problem-solvers working together to build meaningful technology.',
}
export const team: Member[] = [
  { name: 'Mugesh Saravanan', role: 'Founder', bio: 'Mugesh works directly with our clients and leads the team, making sure everyone knows what a project needs and keeps it moving.' },
  { name: 'Nithesh Kannan', role: 'CEO & Co-Founder', bio: 'Nithesh develops our websites from start to finish and handles the technical work behind them, from the first line of code to launch.' },
  { name: 'Kishore', role: 'Chief Developer & Co-Founder', bio: 'Kishore handles the technical side of our projects, turning ideas and designs into working products.' },
  { name: 'Suriya', role: 'Chief Developer', bio: 'Suriya handles technical work across our projects and reviews the queries that come in, so clients get a clear answer.' },
  { name: 'Aswin', role: 'Chief Developer', bio: 'Aswin builds and improves the technology behind our projects, and looks into client queries to find the right solution.' },
  { name: 'Gokul', role: 'Chief Developer', bio: 'Gokul works on development and technical problem-solving, and checks incoming queries carefully so that nothing gets missed.' },
]
