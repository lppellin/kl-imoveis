import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import {
  AnimatedCounter,
  FadeImage,
  MotionProvider,
  PropertyCardSkeletonGrid,
  Reveal,
  StaggerCard,
} from './MotionPrimitives'
import { EDITORIAL_EASE, SHEET_EASE } from './motionTokens'

describe('MotionPrimitives', () => {
  it('exports editorial and iOS sheet bezier curves', () => {
    expect(EDITORIAL_EASE).toEqual([0.22, 1, 0.36, 1])
    expect(SHEET_EASE).toEqual([0.32, 0.72, 0, 1])
  })

  it('renders children through MotionProvider and Reveal', () => {
    render(
      <MotionProvider>
        <Reveal className="custom-reveal" delay={0.1}>
          <p>Conteúdo animado</p>
        </Reveal>
      </MotionProvider>,
    )

    const text = screen.getByText('Conteúdo animado')
    expect(text).toBeInTheDocument()
    expect(text.parentElement).toHaveClass('custom-reveal')
  })

  it('renders accessible PropertyCardSkeletonGrid with the requested count', () => {
    render(<PropertyCardSkeletonGrid count={3} />)

    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(screen.getByText('Carregando imóveis…')).toBeInTheDocument()
    expect(screen.getAllByTestId('property-card-skeleton')).toHaveLength(3)
  })

  it('fades FadeImage from opacity-0 to opacity-100 on load', () => {
    render(<FadeImage src="https://example.com/casa.jpg" alt="Casa teste" className="h-full w-full" />)

    const img = screen.getByAltText('Casa teste')
    expect(img).toHaveClass('opacity-0')

    fireEvent.load(img)
    expect(img).toHaveClass('opacity-100')
  })

  it('renders StaggerCard children inside MotionProvider', () => {
    render(
      <MotionProvider>
        <StaggerCard index={2}>
          <span>Card 3</span>
        </StaggerCard>
      </MotionProvider>,
    )

    expect(screen.getByText('Card 3')).toBeInTheDocument()
  })

  it('renders AnimatedCounter with formatted Portuguese decimal and suffix', () => {
    render(
      <MotionProvider>
        <AnimatedCounter target={4.9} decimals={1} suffix="+" />
      </MotionProvider>,
    )

    expect(screen.getByText(/4,9\+/)).toBeInTheDocument()
  })
})
