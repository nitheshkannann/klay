import * as THREE from 'three'
import { contact } from '../config/contact'
import { site } from '../config/site'

export const TEX_W = 1600
export const TEX_H = 1000
export const BUTTON_RECT = { x: 80, y: 868, w: 700, h: 100 }

const SANS = '"Inter Full", system-ui, sans-serif'
const PIXEL = '"Press Start 2P", monospace'

function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath()
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r)
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath()
}

/** Draws the laptop's "website". Palette: #0B0B0C / #FFFFFF / #A1A1AA / #292929 / lime (button only). */
export async function createScreenTexture(maxAnisotropy: number) {
  await Promise.all([
    document.fonts.load(`16px ${PIXEL}`),
    document.fonts.load(`800 40px ${SANS}`),
    document.fonts.load(`500 40px ${SANS}`),
  ])
  const cv = document.createElement('canvas')
  cv.width = TEX_W; cv.height = TEX_H
  const c = cv.getContext('2d')!
  const spaced = (s: string) => { (c as any).letterSpacing = s }

  c.fillStyle = '#0B0B0C'; c.fillRect(0, 0, TEX_W, TEX_H)

  // browser chrome
  c.strokeStyle = '#292929'; c.lineWidth = 2
  c.beginPath(); c.moveTo(0, 84); c.lineTo(TEX_W, 84); c.stroke()
  ;[50, 82, 114].forEach((x) => { c.beginPath(); c.arc(x, 42, 9, 0, Math.PI * 2); c.stroke() })
  rr(c, 400, 18, 800, 48, 24); c.stroke()
  c.fillStyle = '#A1A1AA'; c.font = `500 26px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'middle'
  c.fillText(contact.website, 800, 43)

  // site nav
  c.textAlign = 'left'; c.textBaseline = 'alphabetic'
  c.fillStyle = '#FFFFFF'; c.font = `28px ${PIXEL}`; c.fillText(site.brandName, 80, 138)
  c.fillStyle = '#A1A1AA'; c.font = `500 28px ${SANS}`; c.textAlign = 'right'
  c.fillText('Home', 1380, 136); c.fillText('Contact', 1520, 136)
  c.beginPath(); c.moveTo(0, 170); c.lineTo(TEX_W, 170); c.stroke()

  // hero copy
  c.textAlign = 'left'; c.fillStyle = '#FFFFFF'; c.font = `800 140px ${SANS}`; spaced('-4px')
  c.fillText(contact.heading[0], 76, 330); c.fillText(contact.heading[1], 76, 465)
  spaced('0px')
  c.fillStyle = '#A1A1AA'; c.font = `500 40px ${SANS}`; c.fillText(contact.subheading, 80, 535)

  // contact details
  c.font = `600 24px ${SANS}`; spaced('5px')
  c.fillText('PHONE', 80, 600); c.fillText('EMAIL', 80, 748)
  spaced('0px')
  c.fillStyle = '#FFFFFF'; c.font = `800 88px ${SANS}`; c.fillText(contact.phone, 78, 688)
  c.font = `700 52px ${SANS}`; c.fillText(contact.email, 80, 810)

  // CTA (the only lime on the screen)
  const b = BUTTON_RECT
  c.fillStyle = '#C6F432'; rr(c, b.x, b.y, b.w, b.h, 16); c.fill()
  c.fillStyle = '#0B0B0C'; c.font = `700 38px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'middle'
  c.fillText(contact.ctaLabel, b.x + b.w / 2, b.y + b.h / 2 + 2)

  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = maxAnisotropy
  return tex
}
