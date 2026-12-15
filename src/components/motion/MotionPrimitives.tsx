import {
  LazyMotion,
  MotionConfig,
  MotionGlobalConfig,
  animate,
  domMax,
  useInView,
  useReducedMotion,
} from 'motion/react'
import * as m from 'motion/react-m'
import {
  useEffect,
  useRef,
  useState,
  type ImgHTMLAttributes,
  type ReactNode,
} from 'react'
import { EDITORIAL_EASE } from './motionTokens'

interface MotionProviderProps {
  children: ReactNode
}

export function MotionProvider({ children }: MotionProviderProps) {
  return (
    <LazyMotion features={domMax} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  )
}

interface RevealProps {
  children: ReactNode
  className?: string
  delay?: number
  y?: number
  duration?: number
}

export function Reveal({
  children,
  className,
  delay = 0,
  y = 20,
  duration = 0.75,
}: RevealProps) {
  return (
    <m.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration, delay, ease: EDITORIAL_EASE }}
      className={className}
    >
      {children}
    </m.div>
  )
}

interface StaggerCardProps {
  children: ReactNode
  index: number
  className?: string
}

export function StaggerCard({ children, index, className }: StaggerCardProps) {
  return (
    <m.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.52,
        delay: Math.min(index, 7) * 0.065,
        ease: EDITORIAL_EASE,
      }}
      className={className}
    >
      {children}
    </m.div>
  )
}

export function FadeImage({
  className = '',
  onLoad,
  onError,
  src,
  ...props
}: ImgHTMLAttributes<HTMLImageElement>) {
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null)
  const isLoaded = src !== undefined && loadedSrc === src

  return (
    <img
      {...props}
      src={src}
      ref={(node) => {
        if (node && src && node.complete && node.naturalWidth > 0) {
          setLoadedSrc(src)
        }
      }}
      onLoad={(event) => {
        if (src) setLoadedSrc(src)
        onLoad?.(event)
      }}
      onError={(event) => {
        if (src) setLoadedSrc(src)
        onError?.(event)
      }}
      className={`${className} transition-opacity duration-500 ease-out motion-reduce:transition-none ${
        isLoaded ? 'opacity-100' : 'opacity-0'
      }`}
    />
  )
}

interface AnimatedCounterProps {
  target: number
  decimals?: number
  prefix?: string
  suffix?: string
}

function formatCounterValue(value: number, decimals: number): string {
  const fixed = decimals > 0 ? value.toFixed(decimals) : String(Math.round(value))
  return fixed.replace('.', ',')
}

export function AnimatedCounter({
  target,
  decimals = 0,
  prefix = '',
  suffix = '',
}: AnimatedCounterProps) {
  const ref = useRef<HTMLSpanElement>(null)
  const isInView = useInView(ref, { once: true, amount: 0.5 })
  const prefersReducedMotion = useReducedMotion()
  const [displayValue, setDisplayValue] = useState<number | null>(null)
  const hasAnimatedRef = useRef(false)

  useEffect(() => {
    if (
      !isInView ||
      hasAnimatedRef.current ||
      prefersReducedMotion ||
      MotionGlobalConfig.skipAnimations ||
      target <= 0
    ) {
      return
    }
    hasAnimatedRef.current = true
    const controls = animate(0, target, {
      duration: 0.85,
      ease: EDITORIAL_EASE,
      onUpdate: (latest) => setDisplayValue(latest),
    })
    return () => controls.stop()
  }, [isInView, prefersReducedMotion, target])

  const shown = displayValue ?? target

  return (
    <span ref={ref} className="tabular-nums">
      {prefix}
      {formatCounterValue(shown, decimals)}
      {suffix}
    </span>
  )
}

interface PropertyCardSkeletonGridProps {
  count?: number
  className?: string
}

export function PropertyCardSkeletonGrid({
  count = 3,
  className = 'grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3',
}: PropertyCardSkeletonGridProps) {
  return (
    <div role="status" aria-live="polite" className={className}>
      <span className="sr-only">Carregando imóveis…</span>
      {Array.from({ length: count }, (_, idx) => (
        <div
          key={idx}
          data-testid="property-card-skeleton"
          aria-hidden="true"
          className="flex flex-col overflow-hidden rounded-2xl border border-[#1E1E40]/10 bg-white shadow-sm"
        >
          <div className="h-56 w-full animate-pulse bg-[#F6F2EA]" />
          <div className="flex flex-1 flex-col gap-3 p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="h-6 w-36 animate-pulse rounded-md bg-[#F6F2EA]" />
              <div className="h-3.5 w-14 animate-pulse rounded-md bg-[#F6F2EA]" />
            </div>
            <div className="h-4 w-5/6 animate-pulse rounded-md bg-[#F6F2EA]/85" />
            <div className="h-3.5 w-2/3 animate-pulse rounded-md bg-[#F6F2EA]/75" />
            <div className="mt-2 flex gap-3 border-t border-[#1E1E40]/10 pt-3">
              <div className="h-3.5 w-14 animate-pulse rounded bg-[#F6F2EA]" />
              <div className="h-3.5 w-16 animate-pulse rounded bg-[#F6F2EA]" />
              <div className="h-3.5 w-14 animate-pulse rounded bg-[#F6F2EA]" />
            </div>
            <div className="mt-1 h-9 w-full animate-pulse rounded-xl bg-[#F6F2EA]/80" />
          </div>
        </div>
      ))}
    </div>
  )
}
