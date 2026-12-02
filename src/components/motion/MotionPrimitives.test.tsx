import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import {
  MotionProvider,
  PropertyCardSkeletonGrid,
  Reveal,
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
    expect(screen.getByText('Carregando imóveis...')).toBeInTheDocument()
    expect(screen.getAllByTestId('property-card-skeleton')).toHaveLength(3)
  })
})
