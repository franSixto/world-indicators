import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Download, Eye, X } from 'lucide-react'
import { GlassButton } from '@/components/liquid-glass'
import { reducedMotion, type Art } from './data'
import { gsap } from './motion'

// Where the camera rests for each chapter. Past the first one the painting is enlarged,
// so it can travel up to 7% each way without showing an edge.
const CAMERA = [{ scale: 1, xPercent: 0, yPercent: 0 }, ...[[5, 4], [-5, -2], [4, -5], [-4, 5]].map(([xPercent, yPercent]) => ({ scale: 1.15, xPercent, yPercent }))]
const TRAVEL = 1.1

const REST = 2500

/** All that is left while looking at the painting: its credit and the way out, which fade when the pointer rests. */
function Viewer({ art, onClose }: { art: Art; onClose: () => void }) {
  const [resting, setResting] = useState(false)
  const exit = useRef<HTMLButtonElement>(null)
  const asleep = useRef(false)
  const waking = useRef(false)
  const close = useRef(onClose)
  close.current = onClose

  useEffect(() => {
    let timer = 0
    const wake = () => {
      asleep.current = false
      setResting(false)
      clearTimeout(timer)
      timer = window.setTimeout(() => { asleep.current = true; setResting(true) }, REST)
    }
    // The tap that brings the controls back must not press one of them.
    const press = () => { waking.current = asleep.current; wake() }
    const keys = (event: KeyboardEvent) => { if (event.key === 'Escape') close.current(); else wake() }
    const top = scrollY
    const { hash } = location
    scrollTo(0, 0)
    document.documentElement.dataset.viewing = ''
    exit.current?.focus({ preventScroll: true })
    wake()
    // Browsers repeat the last position when something moves under a still pointer; only real movement counts.
    let at = ''
    const move = (event: PointerEvent) => {
      const now = `${event.clientX},${event.clientY}`
      if (now !== at) wake()
      at = now
    }
    addEventListener('pointermove', move)
    addEventListener('pointerdown', press, true)
    addEventListener('keydown', keys)
    return () => {
      clearTimeout(timer)
      delete document.documentElement.dataset.viewing
      // Another section opens at its own top.
      if (location.hash === hash) scrollTo(0, top)
      removeEventListener('pointermove', move)
      removeEventListener('pointerdown', press, true)
      removeEventListener('keydown', keys)
    }
  }, [])

  return createPortal(
    <div className={`fixed inset-0 z-30 flex items-end justify-between gap-4 p-5 text-white transition-opacity sm:p-8 ${resting ? 'cursor-none opacity-0 duration-1000' : 'duration-300'}`}>
      {/* The shade the page keeps under its buttons, so the glass and the credit read the same here. */}
      <div aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-48" style={{ background: 'linear-gradient(180deg, rgba(5,8,16,0), rgba(5,8,16,.72))' }} />
      <p className="on-art text-sm leading-snug">
        <span className="font-medium">{art.title}</span>
        <span className="block text-xs">{art.artist}, {art.year}</span>
      </p>
      <div className="flex shrink-0 gap-2" onClickCapture={(event) => { if (event.detail && waking.current) { event.preventDefault(); event.stopPropagation() } }}>
        <GlassButton asChild><a href={art.large} download={`${art.title}.webp`} aria-label="Download painting as wallpaper"><Download /></a></GlassButton>
        <GlassButton ref={exit} onClick={onClose} aria-label="Back to the data"><X /></GlassButton>
      </div>
    </div>,
    document.body,
  )
}

type SceneProps = { art?: Art | null; focus?: number; children: (live: boolean) => ReactNode }

/** One screen over a painting. `focus` moves the camera; children get `live` while anything behind the glass moves. */
export function Scene(props: SceneProps) {
  // A new painting, even one that arrives while the page is open, makes its own entrance.
  return <Painted key={props.art?.id ?? 'none'} {...props} />
}

function Painted({ art, focus = 0, children }: SceneProps) {
  const [bare, setBare] = useState(false)
  const [loaded, setLoaded] = useState(!art)
  const [live, setLive] = useState(true)
  const painting = useRef<HTMLImageElement>(null)
  const seen = useRef(false)
  const opener = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    if (!loaded) return
    // Looking at the painting, the camera steps back to show all of it.
    const camera = CAMERA[bare ? 0 : focus % CAMERA.length]
    const still = reducedMotion()
    if (painting.current) {
      if (still) gsap.set(painting.current, { ...camera, autoAlpha: 1 })
      else if (seen.current) gsap.to(painting.current, { ...camera, autoAlpha: 1, duration: TRAVEL, ease: 'power3.inOut', overwrite: true })
      else gsap.fromTo(painting.current, { ...camera, scale: camera.scale + 0.12, autoAlpha: 0 }, { ...camera, autoAlpha: 1, duration: 1.3, ease: 'power3.out', overwrite: true })
    }
    seen.current = true
    setLive(true)
    const id = setTimeout(() => setLive(false), still ? 300 : 1600)
    return () => clearTimeout(id)
  }, [loaded, focus, bare])

  // A tall screen only fits a slice of a wide painting, so the view drifts slowly along it.
  useEffect(() => {
    const image = painting.current
    if (!bare || !image || reducedMotion() || innerWidth > innerHeight) return
    const drift = gsap.timeline({ repeat: -1, yoyo: true, delay: 1.5 })
      .fromTo(image, { objectPosition: '50% 50%' }, { objectPosition: '100% 50%', duration: 14, ease: 'sine.inOut' })
      .to(image, { objectPosition: '0% 50%', duration: 28, ease: 'sine.inOut' })
    return () => { drift.kill(); gsap.to(image, { objectPosition: '50% 50%', duration: 1.2, ease: 'power3.inOut' }) }
  }, [bare])

  // Resting glass keeps its last picture of the page; a resize makes it look again.
  useEffect(() => { if (!live) dispatchEvent(new Event('resize')) }, [live])

  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden px-4 pt-24 pb-28 sm:px-10 lg:pt-20 short:pb-24">
      {/* On a phone the page is longer than the painting, which melts into the background of its section. */}
      <div className={`painting absolute inset-x-0 top-0 -z-10 h-dvh overflow-hidden lg:h-full ${bare ? 'painting-whole' : ''}`}>
        {art && (
          <img
            ref={painting}
            src={art.large}
            srcSet={`${art.small} 1400w, ${art.large} 2560w`}
            sizes="(orientation: portrait) 180vh, 115vw"
            alt={`${art.title}, painting by ${art.artist}`}
            decoding="async"
            // Unpacked off the main thread first: done on arrival, it would freeze the entrance.
            onLoad={(event) => { const ready = () => setLoaded(true); event.currentTarget.decode().then(ready, ready) }}
            onError={() => setLoaded(true)}
            className="invisible absolute inset-0 size-full object-cover will-change-transform"
          />
        )}
        {/* Keeps the words readable on bright paintings. */}
        <div aria-hidden className={`absolute inset-0 transition-opacity duration-700 ${bare ? 'opacity-0' : ''}`} style={{ background: 'linear-gradient(180deg, rgba(5,8,16,.55), rgba(5,8,16,.12) 42%, rgba(5,8,16,.08) 60%, rgba(5,8,16,.5))' }} />
      </div>

      <div inert={bare} className={`flex min-w-0 flex-1 flex-col transition-opacity duration-500 ${bare ? 'opacity-0' : ''}`}>{children(live)}</div>

      {art && (
        <div ref={opener} inert={bare} className={`${bare ? 'opacity-0' : ''} mt-4 flex flex-wrap transition-opacity duration-500 items-center justify-between gap-3 lg:pointer-events-none lg:absolute lg:inset-x-10 lg:bottom-6 lg:mt-0 lg:min-h-13 lg:[&>*]:pointer-events-auto`}>
          <p className="on-art text-sm leading-snug lg:max-w-[calc(50vw-17.5rem)]">
            <a href={art.url} target="_blank" rel="noopener noreferrer" className="font-medium underline decoration-white/50 underline-offset-4 hover:decoration-white">{art.title}</a>
            <span className="block text-xs">{art.artist}, {art.year}. Cleveland Museum of Art, CC0.</span>
          </p>
          {/* Gone while the viewer is open: glass melts into any glass it overlaps, even hidden. */}
          <div className="flex min-h-10 gap-2">{!bare && <>
            <GlassButton icon={<Eye />} iconPosition="start" onClick={() => setBare(true)}>View painting</GlassButton>
            <GlassButton asChild><a href={art.large} download={`${art.title}.webp`} aria-label="Download painting as wallpaper"><Download /></a></GlassButton>
          </>}</div>
        </div>
      )}
      {art && bare && <Viewer art={art} onClose={() => { setBare(false); requestAnimationFrame(() => opener.current?.querySelector('button')?.focus({ preventScroll: true })) }} />}
    </div>
  )
}
