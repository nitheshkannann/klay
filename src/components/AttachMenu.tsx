import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Image as ImageIcon, Link as LinkIcon, Paperclip, Plus, X } from 'lucide-react'

export type Attachments = { files: File[]; links: string[] }
export const noAttachments: Attachments = { files: [], links: [] }

const MAX_FILES = 5
const MAX_MB = 10

type Props = { value: Attachments; onChange: (a: Attachments) => void }

/**
 * "+ Attach" control that morphs from a round button into a small menu:
 * Upload image · Upload file · Add link. Neutral colours only (lime is reserved for buttons).
 */
export default function AttachMenu({ value, onChange }: Props) {
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<'menu' | 'link'>('menu')
  const [url, setUrl] = useState('')
  const [note, setNote] = useState('')
  const root = useRef<HTMLDivElement>(null)
  const imgIn = useRef<HTMLInputElement>(null)
  const fileIn = useRef<HTMLInputElement>(null)
  const linkIn = useRef<HTMLInputElement>(null)

  const close = () => { setOpen(false); setMode('menu'); setUrl('') }

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) close() }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    document.addEventListener('pointerdown', onDown); document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open])

  useEffect(() => { if (mode === 'link' && open) setTimeout(() => linkIn.current?.focus(), 220) }, [mode, open])

  const addFiles = (list: FileList | null) => {
    if (!list) return
    const room = MAX_FILES - value.files.length
    const ok: File[] = []; let msg = ''
    for (const f of Array.from(list)) {
      if (f.size > MAX_MB * 1024 * 1024) msg = `${f.name} is larger than ${MAX_MB} MB.`
      else if (ok.length >= room) msg = `You can attach up to ${MAX_FILES} files.`
      else ok.push(f)
    }
    setNote(msg); if (ok.length) onChange({ ...value, files: [...value.files, ...ok] })
    close()
  }
  const addLink = () => {
    let u = url.trim(); if (!u) return
    if (!/^https?:\/\//i.test(u)) u = `https://${u}`
    try { const p = new URL(u); if (!p.hostname.includes('.')) throw 0 } catch { setNote('Please enter a valid link.'); return }
    setNote(''); onChange({ ...value, links: [...value.links, u] }); close()
  }

  const item = 'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-ink transition-colors hover:bg-ink/10 focus-visible:bg-ink/10 focus-visible:outline-none'
  const size = !open ? { w: '2.75rem', h: '2.75rem', r: '1.375rem' } : mode === 'menu' ? { w: '13rem', h: '11.75rem', r: '1rem' } : { w: 'min(100%, 20rem)', h: '8.25rem', r: '1rem' }

  return (
    <div>
      <div className="relative h-11" ref={root}>
        <div
          className="absolute left-0 top-0 z-20 overflow-hidden border border-line bg-midnight transition-[width,height,border-radius,border-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
          style={{ width: size.w, height: size.h, borderRadius: size.r, borderColor: open ? 'color-mix(in srgb, var(--c-fg) 35%, transparent)' : undefined }}
        >
          <button type="button" onClick={() => (open ? close() : setOpen(true))} aria-expanded={open} aria-haspopup="menu"
            aria-label={open ? 'Close attachment menu' : 'Add attachment'}
            className="flex h-11 w-full items-center gap-3 px-[0.8rem] text-sm text-ink focus-visible:outline-none">
            <Plus size={18} aria-hidden className={`shrink-0 transition-transform duration-300 motion-reduce:transition-none ${open ? 'rotate-[135deg]' : ''}`} />
            <span className={`whitespace-nowrap transition-opacity duration-200 ${open ? 'opacity-100' : 'opacity-0'}`}>Attach</span>
          </button>

          <div className={`px-1.5 transition-opacity duration-200 ${open ? 'opacity-100 delay-100' : 'pointer-events-none opacity-0'}`} role="menu" hidden={!open || mode !== 'menu'}>
            <MenuItem cls={item} icon={<ImageIcon size={16} />} onClick={() => imgIn.current?.click()}>Upload image</MenuItem>
            <MenuItem cls={item} icon={<Paperclip size={16} />} onClick={() => fileIn.current?.click()}>Upload file</MenuItem>
            <MenuItem cls={item} icon={<LinkIcon size={16} />} onClick={() => setMode('link')}>Add link here</MenuItem>
          </div>

          {open && mode === 'link' && (
            <div className="space-y-3 px-3 pb-3 pt-1">
              <input ref={linkIn} type="url" inputMode="url" value={url} placeholder="https://example.com" aria-label="Link URL"
                onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addLink() } }}
                className="w-full rounded-lg border border-line bg-transparent px-3 py-2.5 text-sm text-ink placeholder:text-muted/60 focus:border-ink focus:outline-none" />
              <div className="flex gap-2">
                <button type="button" onClick={addLink} className="rounded-lg bg-ink px-4 py-2 text-xs font-semibold uppercase tracking-wider text-midnight transition-opacity hover:opacity-90">Add</button>
                <button type="button" onClick={() => setMode('menu')} className="rounded-lg px-3 py-2 text-xs uppercase tracking-wider text-muted transition-colors hover:text-ink">Back</button>
              </div>
            </div>
          )}
        </div>
        <input ref={imgIn} type="file" accept="image/*" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = '' }} />
        <input ref={fileIn} type="file" accept=".pdf,.doc,.docx,.txt,.csv,.xls,.xlsx,.ppt,.pptx,.zip,.md" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = '' }} />
      </div>

      {(value.files.length > 0 || value.links.length > 0) && (
        <ul className="mt-3 flex flex-wrap gap-2" aria-label="Attachments">
          {value.files.map((f, i) => (
            <Chip key={`f${i}${f.name}`} icon={f.type.startsWith('image/') ? <ImageIcon size={14} /> : <Paperclip size={14} />} label={f.name}
              onRemove={() => onChange({ ...value, files: value.files.filter((_, j) => j !== i) })} />
          ))}
          {value.links.map((l, i) => (
            <Chip key={`l${i}${l}`} icon={<LinkIcon size={14} />} label={l.replace(/^https?:\/\//, '')}
              onRemove={() => onChange({ ...value, links: value.links.filter((_, j) => j !== i) })} />
          ))}
        </ul>
      )}
      {note && <p role="alert" className="mt-2 text-sm text-ink/80">{note}</p>}
    </div>
  )
}

function MenuItem({ cls, icon, onClick, children }: { cls: string; icon: ReactNode; onClick: () => void; children: ReactNode }) {
  return <button type="button" role="menuitem" onClick={onClick} className={cls}><span className="text-muted">{icon}</span>{children}</button>
}

function Chip({ icon, label, onRemove }: { icon: ReactNode; label: string; onRemove: () => void }) {
  return (
    <li className="flex max-w-full items-center gap-2 rounded-full border border-line py-1.5 pl-3 pr-1.5 text-sm text-ink">
      <span className="text-muted">{icon}</span>
      <span className="max-w-[14rem] truncate">{label}</span>
      <button type="button" onClick={onRemove} aria-label={`Remove ${label}`} className="rounded-full p-1 text-muted transition-colors hover:bg-ink/10 hover:text-ink"><X size={14} /></button>
    </li>
  )
}
