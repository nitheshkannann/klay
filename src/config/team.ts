/** Add / remove members by editing this array. Links render only when filled in. `image` = path under /public. */
export type Member = { name: string; role: string; bio: string; image?: string; linkedin?: string; github?: string; portfolio?: string }
export const teamIntro = {
  heading: 'THE PEOPLE BEHIND THE BUILD.',
  text: 'A team of developers, creators and problem-solvers working together to build meaningful technology.',
}
export const team: Member[] = [
  { name: 'Team Member Name', role: 'Designation', bio: 'A short introduction about this team member goes here.' },
  { name: 'Team Member Name', role: 'Designation', bio: 'A short introduction about this team member goes here.' },
  { name: 'Team Member Name', role: 'Designation', bio: 'A short introduction about this team member goes here.' },
  { name: 'Team Member Name', role: 'Designation', bio: 'A short introduction about this team member goes here.' },
]
