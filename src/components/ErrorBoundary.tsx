import { Component, type ErrorInfo, type ReactNode } from 'react'

interface ErrorBoundaryProps {
  children: ReactNode
}

interface ErrorBoundaryState {
  hasError: boolean
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    if (import.meta.env.DEV) {
      console.error('Uncaught error in ErrorBoundary:', error, info)
    }
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-dvh flex-col items-center justify-center bg-[#F6F2EA] px-4 text-center text-[#1E1E40]">
          <h1 className="font-display text-2xl font-semibold">
            Algo deu errado
          </h1>
          <p className="mt-2 max-w-md text-sm text-[#1E1E40]/70">
            Ocorreu um erro inesperado ao exibir esta página. Tente recarregar.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 cursor-pointer rounded-xl bg-[#E95D13] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#E95D13]/90"
          >
            Recarregar página
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
