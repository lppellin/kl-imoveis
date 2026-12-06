import { LazyMotion, MotionConfig, domAnimation } from 'motion/react'
import * as m from 'motion/react-m'
import type { ReactNode } from 'react'
import { EDITORIAL_EASE } from './motionTokens'

interface MotionProviderProps {
  children: ReactNode
}

export function MotionProvider({ children }: MotionProviderProps) {
  return (
    <LazyMotion features={domAnimation} strict>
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
  duration = 0.6,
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
      <span className="sr-only">Carregando imóveis...</span>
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
