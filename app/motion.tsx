import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { gsap } from 'gsap'
import { SplitText } from 'gsap/SplitText'
import { reducedMotion } from './data'

gsap.registerPlugin(SplitText)
export { gsap }

/**
 * Reveals what it wraps, once, when it appears: `data-drop` elements land like drops of glass
 * and `data-row` elements follow one another in.
 */
export function Discover({ delay = 0.35, className = '', children }: { delay?: number; className?: string; children: ReactNode }) {
  const scope = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (reducedMotion()) return
    const ctx = gsap.context((self) => {
      const [drops, rows] = [self.selector!('[data-drop]'), self.selector!('[data-row]')]
      const timeline = gsap.timeline({ delay })
      if (drops.length) timeline.from(drops, { y: 90, scale: 0.82, autoAlpha: 0, duration: 1.1, ease: 'back.out(1.5)', stagger: 0.09, clearProps: 'all' }, 0)
      if (rows.length) timeline.from(rows, { x: 36, autoAlpha: 0, duration: 0.7, ease: 'power3.out', stagger: 0.035, clearProps: 'all' }, 0.35)
    }, scope)
    return () => ctx.revert()
  }, [delay])
  return <div ref={scope} className={className}>{children}</div>
}

/** A heading whose letters rise into place. The text must not change while it is on the page. */
export function Letters({ text }: { text: string }) {
  const node = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    if (reducedMotion()) return
    const split = SplitText.create(node.current!, { type: 'chars', aria: 'none' })
    const tween = gsap.from(split.chars, { yPercent: 60, rotation: 8, autoAlpha: 0, duration: 1, ease: 'power4.out', stagger: 0.045 })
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
    const tween = gsap.to(shown.current, { v: value, duration: 1.5, delay, ease: 'expo.out', onUpdate: show })
    return () => { tween.kill() }
  }, [value, delay])
  return <><span className="sr-only">{format(value)}</span><span ref={node} aria-hidden /></>
}
