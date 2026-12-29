import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Download, Eye, EyeOff } from 'lucide-react'
import { GlassButton } from '@/components/liquid-glass'
import { reducedMotion, type Art } from './data'
import { gsap } from './motion'

// Where the camera rests for each chapter. Past the first one the painting is enlarged,
// so it can travel up to 7% each way without showing an edge.
const CAMERA = [{ scale: 1, xPercent: 0, yPercent: 0 }, ...[[5, 4], [-5, -2], [4, -5], [-4, 5]].map(([xPercent, yPercent]) => ({ scale: 1.15, xPercent, yPercent }))]
const TRAVEL = 1.8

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

  useLayoutEffect(() => {
    if (!loaded) return
    const camera = CAMERA[focus % CAMERA.length]
    const still = reducedMotion()
    if (painting.current) {
      if (still) gsap.set(painting.current, { ...camera, autoAlpha: 1 })
      else if (seen.current) gsap.to(painting.current, { ...camera, autoAlpha: 1, duration: TRAVEL, ease: 'power3.inOut', overwrite: true })
      else gsap.fromTo(painting.current, { ...camera, scale: camera.scale + 0.12, autoAlpha: 0 }, { ...camera, autoAlpha: 1, duration: 2.4, ease: 'power3.out', overwrite: true })
    }
    seen.current = true
    setLive(true)
    const id = setTimeout(() => setLive(false), still ? 300 : 3000)
    return () => clearTimeout(id)
  }, [loaded, focus])

  // Resting glass keeps its last picture of the page; a resize makes it look again.
  useEffect(() => { if (!live) dispatchEvent(new Event('resize')) }, [live])

  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden px-4 pt-24 pb-28 sm:px-10 lg:pt-20 short:pb-24">
      {art && (
        <img
          ref={painting}
          src={art.large}
          srcSet={`${art.small} 1400w, ${art.large} 2560w`}
          sizes="(orientation: portrait) 180vh, 115vw"
          alt={`${art.title}, painting by ${art.artist}`}
          onLoad={() => setLoaded(true)}
          onError={() => setLoaded(true)}
          className="invisible absolute inset-x-0 top-0 -z-20 h-dvh w-full object-cover lg:h-full"
        />
      )}
      {/* Keeps the words readable on bright paintings. */}
      <div aria-hidden className={`absolute inset-x-0 top-0 -z-10 h-dvh transition-opacity duration-700 lg:h-full ${bare ? 'opacity-0' : ''}`} style={{ background: 'linear-gradient(180deg, rgba(5,8,16,.55), rgba(5,8,16,.12) 42%, rgba(5,8,16,.08) 60%, rgba(5,8,16,.5))' }} />
      {/* On a phone the page is longer than the painting, which melts into the page. */}
      <div aria-hidden className="absolute inset-x-0 top-[60dvh] -z-10 h-[calc(40dvh+1px)] lg:hidden" style={{ background: 'linear-gradient(180deg, rgba(13,17,24,0), rgba(13,17,24,1))' }} />

      <div inert={bare} className={`flex min-w-0 flex-1 flex-col transition-opacity duration-500 ${bare ? 'opacity-0' : ''}`}>{children(live)}</div>

      {art && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 lg:pointer-events-none lg:absolute lg:inset-x-10 lg:bottom-6 lg:mt-0 lg:min-h-13 lg:[&>*]:pointer-events-auto">
          <p className="on-art text-sm leading-snug lg:max-w-[calc(50vw-17.5rem)]">
            <a href={art.url} target="_blank" rel="noopener noreferrer" className="font-medium underline decoration-white/50 underline-offset-4 hover:decoration-white">{art.title}</a>
            <span className="block text-xs">{art.artist}, {art.year}. Cleveland Museum of Art, CC0.</span>
          </p>
          <div className="flex gap-2">
            <GlassButton icon={bare ? <EyeOff /> : <Eye />} iconPosition="start" onClick={() => setBare(!bare)}>{bare ? 'Show data' : 'View painting'}</GlassButton>
            <GlassButton asChild><a href={art.large} download={`${art.title}.webp`} aria-label="Download painting as wallpaper"><Download /></a></GlassButton>
          </div>
        </div>
      )}
    </div>
  )
}
