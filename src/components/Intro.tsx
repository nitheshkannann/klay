import { useEffect, useState } from 'react'
import { site } from '../config/site'

const KEY = 'intro-seen'
const OUT = 4300   // ms: the scene lifts away

/** Should the intro play? Once per session, never with reduced motion or when deep-linking to a section. */
export const shouldPlayIntro = () => {
  try {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false
    if (location.hash && location.hash !== '#top') return false
    return !sessionStorage.getItem(KEY)
  } catch { return false }
}

const INK = '#0c0b1d'   // the hand-drawn line colour
const line = { stroke: INK, strokeWidth: 4, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }

/**
 * Launch intro in a hand-drawn cartoon style: a night street, a wobbly indigo building whose windows click on, then the
 * KLAY neon sign over the shopfront buzzes and flickers to life, red light spills from the awning lamps onto the street,
 * a car rolls in with its headlight cutting across, and the camera pushes in on the sign before the scene lifts away.
 * Lines "boil" (re-drawn every few frames) like hand animation. Colours are intro-only; plays once per session.
 */
export default function Intro() {
  const [phase, setPhase] = useState<'in' | 'out' | 'done'>(shouldPlayIntro() ? 'in' : 'done')

  useEffect(() => {
    if (phase === 'done') { document.documentElement.classList.remove('intro-on'); return }
    document.documentElement.classList.add('intro-on')
    const t1 = setTimeout(() => { setPhase('out'); document.documentElement.classList.remove('intro-on') }, OUT)
    const t2 = setTimeout(() => { setPhase('done'); try { sessionStorage.setItem(KEY, '1') } catch { /* private mode */ } }, OUT + 800)
    const skip = () => { clearTimeout(t1); setPhase('out'); document.documentElement.classList.remove('intro-on'); setTimeout(() => setPhase('done'), 600) }
    window.addEventListener('keydown', skip, { once: true })
    return () => { clearTimeout(t1); clearTimeout(t2); window.removeEventListener('keydown', skip); document.documentElement.classList.remove('intro-on') }
  }, [phase === 'done']) // eslint-disable-line react-hooks/exhaustive-deps

  if (phase === 'done') return null
  return (
    <div aria-hidden className={`intro theme-dark-scope fixed inset-0 z-[100] overflow-hidden bg-[#140f24] ${phase === 'out' ? 'intro-out' : ''}`}>
      <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
        <defs>
          {/* line boil: a little turbulence that changes every few frames, so every outline jitters like hand-drawn animation */}
          <filter id="boil" x="-5%" y="-5%" width="110%" height="110%">
            <feTurbulence type="fractalNoise" baseFrequency="0.022" numOctaves="2" seed="1" result="n">
              <animate attributeName="seed" values="1;7;3;9" dur="0.48s" calcMode="discrete" repeatCount="indefinite" />
            </feTurbulence>
            <feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G" />
          </filter>
          <filter id="neon" x="-30%" y="-80%" width="160%" height="260%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="6" result="b1" />
            <feGaussianBlur in="SourceGraphic" stdDeviation="18" result="b2" />
            <feMerge><feMergeNode in="b2" /><feMergeNode in="b1" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2b1430" /><stop offset="1" stopColor="#1d1a4a" /></linearGradient>
          <linearGradient id="cone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ff1d1d" /><stop offset="1" stopColor="#ff1d1d" stopOpacity="0.92" /></linearGradient>
          <linearGradient id="beam" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#f2d36b" stopOpacity="0.95" /><stop offset="1" stopColor="#f2d36b" stopOpacity="0.55" /></linearGradient>
        </defs>

        <g className="scene">
          <rect width="1600" height="900" fill="url(#sky)" />
          <g filter="url(#boil)">
            {/* neighbouring buildings */}
            <path d="M0 210 L330 196 L338 780 L0 784Z" fill="#202457" {...line} />
            <path d="M40 300 h70 v90 h-70z M170 296 h70 v92 h-70z M42 470 h70 v92 h-70z M172 468 h68 v90 h-68z" fill="#151a46" {...line} />
            <path d="M1270 190 L1600 200 L1600 784 L1262 780Z" fill="#202457" {...line} />
            <path d="M1330 290 h72 v92 h-72z M1460 296 h72 v90 h-72z M1332 470 h70 v92 h-70z M1462 474 h70 v90 h-70z" fill="#151a46" {...line} />
            {/* street */}
            <path d="M-10 772 L1610 768 L1610 910 L-10 910Z" fill="#1a1c45" {...line} />
            <path d="M-10 800 L1610 796" fill="none" {...line} strokeWidth={3} />

            {/* the building */}
            <path d="M470 180 L1132 170 L1128 776 L476 780Z" fill="#2c3080" {...line} />
            <path d="M452 180 L1150 168 L1146 140 L458 150Z" fill="#262a6e" {...line} />
            {/* roof clutter */}
            <path d="M560 150 L562 112 L600 110 L602 148 M600 112 L640 96 M920 146 L918 70 L962 66 L966 144 M930 66 L934 50 L952 50 L954 66 M700 150 L712 122 L760 120 L770 148" fill="#262a6e" {...line} />
            <path d="M1030 142 L1032 100 M1032 100 L1010 86 M1032 100 L1058 84" fill="none" {...line} />
            {/* bricks */}
            <path d="M520 260 h40 M540 276 h30 M1040 250 h44 M1060 266 h30 M700 420 h40 M720 436 h30 M980 410 h46 M1000 426 h34 M510 440 h36 M1060 440 h40" fill="none" {...line} strokeWidth={3} />
            {/* upper windows */}
            {[[580, 220], [880, 216], [580, 340], [880, 336]].map(([x, y], i) => (
              <g key={i} className={`win win-${i}`}>
                <path d={`M${x} ${y} L${x + 150} ${y - 2} L${x + 152} ${y + 96} L${x + 2} ${y + 98}Z`} className="win-pane" {...line} />
                <path d={`M${x + 76} ${y} L${x + 77} ${y + 97} M${x + 1} ${y + 48} L${x + 151} ${y + 46}`} fill="none" {...line} strokeWidth={3} />
                <path d={`M${x - 8} ${y + 104} L${x + 160} ${y + 101}`} fill="none" {...line} strokeWidth={5} />
              </g>
            ))}

            {/* shop sign board (the logo lives here) */}
            <path d="M520 470 Q560 448 600 462 Q640 438 680 460 L920 458 Q960 436 1000 456 Q1040 446 1082 466 L1084 552 L518 556Z" fill="#232768" {...line} />
            {/* awning rail + lamps */}
            <path d="M500 556 L1104 552 L1102 570 L502 574Z" fill="#1f235c" {...line} />
            {[560, 660, 760, 860, 960, 1050].map((x) => <path key={x} d={`M${x - 10} 574 L${x + 10} 574 L${x} 590Z`} fill="#ff6a6a" {...line} strokeWidth={3} />)}
            {/* shopfront */}
            <path d="M520 590 L1084 588 L1086 772 L518 774Z" fill="#232768" {...line} />
            <path d="M548 612 h180 v140 h-180z M752 612 h170 v140 h-170z" fill="#151a46" {...line} />
            <path d="M578 612 v140 M608 612 v140 M638 612 v140 M668 612 v140 M698 612 v140 M548 646 h180 M548 680 h180 M548 714 h180 M782 612 v140 M812 612 v140 M842 612 v140 M872 612 v140 M902 612 v140 M752 646 h170 M752 680 h170 M752 714 h170" fill="none" {...line} strokeWidth={2.5} />
            <path d="M948 606 L1062 604 L1064 772 L950 774Z" fill="#1b1f52" {...line} />
            <circle cx="1046" cy="690" r="5" fill={INK} />
          </g>

          {/* red light pouring from the awning lamps (drawn over the shopfront, like the reference) */}
          <g className="cones" filter="url(#boil)">
            <path d="M500 590 L1104 586 L1250 790 L1300 830 L330 836 L380 790Z" fill="url(#cone)" />
            <path d="M560 590 L545 640 L600 600 L640 646 L660 592 L690 642 L760 594 L790 646 L860 592 L880 644 L960 592 L980 644 L1050 590 L1060 640 L1104 588Z" fill="#2c3080" opacity="0.55" />
          </g>

          {/* neon sign: unlit tubes first, then it buzzes to life */}
          <text x="800" y="540" textAnchor="middle" className="font-pixel" fontSize="66" fill="none" stroke="#4a1830" strokeWidth="3">{site.brandName}</text>
          <g className="neon">
            <text x="800" y="540" textAnchor="middle" className="font-pixel" fontSize="66" fill="#ff3b3b" filter="url(#neon)">{site.brandName}</text>
            <text x="800" y="540" textAnchor="middle" className="font-pixel" fontSize="66" fill="#ffd9d9" opacity="0.65">{site.brandName}</text>
          </g>
          {/* vertical neon on the corner */}
          <g className="neon-open" filter="url(#neon)">
            <text x="1180" y="330" className="font-pixel" fontSize="34" fill="#ff3b3b" style={{ writingMode: 'vertical-rl' as const }}>OPEN</text>
          </g>

          {/* the car rolls in with its headlight on */}
          <g className="car">
            <g filter="url(#boil)">
              <path d="M300 812 C320 760 360 740 420 736 L520 700 C560 688 660 686 720 700 L790 740 C840 744 880 756 890 790 L892 830 L300 834Z" fill="#d7d6e0" {...line} />
              <path d="M520 708 C560 698 640 696 700 708 L750 742 L500 744Z" fill="#9aa0c8" {...line} strokeWidth={3} />
              <path d="M612 702 L606 744" fill="none" {...line} strokeWidth={3} />
              <path d="M640 718 C650 704 672 704 678 718 C690 716 700 726 694 740 L640 742Z" fill="#3b46b0" {...line} strokeWidth={3} />
              <circle cx="410" cy="834" r="40" fill="#2a2a3a" {...line} /><circle cx="410" cy="834" r="16" fill="#8e8ea6" {...line} strokeWidth={3} />
              <circle cx="780" cy="834" r="40" fill="#2a2a3a" {...line} /><circle cx="780" cy="834" r="16" fill="#8e8ea6" {...line} strokeWidth={3} />
              <path d="M872 772 C890 770 900 784 892 800 C880 806 866 798 868 784Z" fill="#fff6c8" {...line} strokeWidth={3} />
            </g>
            <path className="beam" d="M884 780 L1360 650 L1440 900 L1300 920 L888 800Z" fill="url(#beam)" />
          </g>
        </g>
      </svg>
      <span className="sr-only-text">{site.brandName}</span>
    </div>
  )
}
