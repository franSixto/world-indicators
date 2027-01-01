import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { gsap } from 'gsap'
import { SplitText } from 'gsap/SplitText'
import { reducedMotion } from './data'

gsap.registerPlugin(SplitText)
export { gsap }

/**
 * Reveals what it wraps, once, when it appears: `data-drop` elements land like drops of glass
 * and `data-row` elements follow one another in. While `live`, glass leaves what is in here out of
 * its picture of the page: only the painting is behind it, and reading every element costs frames.
 */
export function Discover({ live, delay = 0.15, className = '', children }: { live: boolean; delay?: number; className?: string; children: ReactNode }) {
  const scope = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (reducedMotion()) return
    const ctx = gsap.context((self) => {
      const [drops, rows] = [self.selector!('[data-drop]'), self.selector!('[data-row]')]
      const timeline = gsap.timeline({ delay })
      if (drops.length) timeline.from(drops, { y: 60, scale: 0.88, autoAlpha: 0, duration: 0.75, ease: 'back.out(1.4)', stagger: 0.05, clearProps: 'all' }, 0)
      if (rows.length) timeline.from(rows, { x: 24, autoAlpha: 0, duration: 0.45, ease: 'power3.out', stagger: 0.02, clearProps: 'all' }, 0.2)
    }, scope)
    return () => ctx.revert()
  }, [delay])
  return <div ref={scope} data-glass-skip={live ? '' : undefined} className={className}>{children}</div>
}

/** A heading whose letters rise into place. The text must not change while it is on the page. */
export function Letters({ text }: { text: string }) {
  const node = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    if (reducedMotion()) return
    const split = SplitText.create(node.current!, { type: 'chars', aria: 'none' })
    const tween = gsap.from(split.chars, { yPercent: 60, rotation: 8, autoAlpha: 0, duration: 0.7, ease: 'power4.out', stagger: 0.03 })
    return () => { tween.kill(); split.revert() }
  }, [text])
  return <><span className="sr-only">{text}</span><span ref={node} key={text} aria-hidden className="inline-block">{text}</span></>
}

/** Counts from the last number shown to the next one. */
export function Count({ value, format, delay = 0 }: { value: number; format: (value: number) => string; delay?: number }) {
  const node = useRef<HTMLSpanElement>(null)
  const shown = useRef({ v: 0 })
  const print = useRef(format)
  print.current = format
  useLayoutEffect(() => {
    const show = () => { node.current!.textContent = print.current(shown.current.v) }
    if (reducedMotion()) { shown.current.v = value; show(); return }
    show()
    const tween = gsap.to(shown.current, { v: value, duration: 1, delay, ease: 'expo.out', onUpdate: show })
    return () => { tween.kill() }
  }, [value, delay])
  return <><span className="sr-only">{format(value)}</span><span ref={node} aria-hidden /></>
}
