// Builds the Emma product brief PDF.  Run:  node brief/build.mjs
// 1. fill in LINKS below (video + voice samples) when you have them, 2. run, 3. the PDF lands in brief/.
import { readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, join } from 'node:path'

const LINKS = {
  video: '',                       // e.g. 'https://youtu.be/…'
  voices: { English: '', Tamil: '', Hindi: '', Malayalam: '', Telugu: '' },
}

const here = dirname(fileURLToPath(import.meta.url))
const out = join(here, 'KLAY-Emma-Voice-Agent-Brief.pdf')
const html = join(here, 'emma-brief.html')

const mark = readFileSync(join(here, '..', 'public', 'brand', 'klay-mark.svg'), 'utf8').replace('<svg ', '<svg aria-label="KLAY logo" ')
const icon = (d, size = '9mm', stroke = 'currentColor') => `<svg class="ic" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${stroke}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`
const I = {
  mic: icon('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/>', '10mm', '#fff'),
  rec: icon('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.5" fill="currentColor"/>'),
  txt: icon('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/>'),
  pref: icon('<path d="M20 7h-9M14 17H5"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/>'),
  play: icon('<path d="M8 5v14l11-7z" fill="#fff" stroke="#fff"/>', '5mm', '#fff'),
  wave: icon('<path d="M3 12h2M7 8v8M11 5v14M15 9v6M19 11v2"/>', '6mm', '#fff'),
}
// a voice waveform for the cover (deterministic)
const bars = Array.from({ length: 92 }, (_, i) => {
  const t = i / 91, env = Math.sin(Math.PI * t) ** 0.8
  const h = Math.max(1.5, (0.18 + 0.82 * Math.abs(Math.sin(i * 0.61) * Math.cos(i * 0.23 + 1.3))) * env * 46)
  return `<rect x="${i * 4}" y="${25 - h / 2}" width="2" height="${h}" rx="1" fill="${i % 11 === 5 ? '#ffffff' : '#4a4a4d'}"/>`
}).join('')
const wave = `<svg class="wave" viewBox="0 0 366 50" preserveAspectRatio="none">${bars}</svg>`

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
const linkOr = (url, fallback) => (url ? `<a href="${esc(url)}">${esc(url)}</a>` : fallback)
const voices = Object.entries(LINKS.voices).map(([lang, url]) => `<div class="v"><b>${lang}</b><span>${url ? `<a href="${esc(url)}" style="color:#fff">Listen →</a>` : 'Sample coming soon'}</span></div>`).join('')
const anyVoice = Object.values(LINKS.voices).some(Boolean)
const date = new Date().toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })

let page = readFileSync(join(here, 'emma-brief.template.html'), 'utf8')
const fill = { MARK: mark, WAVE: wave, MIC: I.mic, IC_REC: I.rec, IC_TXT: I.txt, IC_PREF: I.pref, PLAY: I.play, WAVE_IC: I.wave, DATE: date,
  VIDEO: linkOr(LINKS.video, 'A walkthrough video of Emma will be linked here.'), VIDEO_STATE: LINKS.video ? 'Watch' : 'Link coming soon',
  VOICE_STATE: anyVoice ? 'Listen' : 'Links coming soon', VOICES: voices }
for (const [k, v] of Object.entries(fill)) page = page.split(`{{${k}}}`).join(v)
writeFileSync(html, page)

const browsers = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe']
const exe = browsers.find((b) => { try { readFileSync(b, { flag: 'r' }); return true } catch { return false } })
if (!exe) throw new Error('Edge or Chrome is needed to print the PDF')
execFileSync(exe, ['--headless=new', '--disable-gpu', '--no-pdf-header-footer', '--run-all-compositor-stages-before-draw', '--virtual-time-budget=4000',
  `--print-to-pdf=${out}`, pathToFileURL(html).href], { stdio: 'ignore' })
console.log('PDF written:', out)
