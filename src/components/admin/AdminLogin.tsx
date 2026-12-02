import { useState, type FormEvent } from 'react'
import { ArrowLeft, Lock } from 'lucide-react'
import { loginAdmin } from '../../utils/adminAuth'

interface AdminLoginProps {
  onSuccess: () => void
  onNavigateHome: () => void
}

export function AdminLogin({ onSuccess, onNavigateHome }: AdminLoginProps) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (submitting) return
    setSubmitting(true)
    try {
      const authenticated = await loginAdmin(username, password)
      if (!authenticated) {
        setError('Usuário ou senha inválidos.')
        return
      }
      setError(null)
      onSuccess()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Erro ao autenticar no painel administrativo.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[#FAF7F1] px-4 py-10">
      <div className="animate-scale-in w-full max-w-sm rounded-2xl border border-[#1F1810]/10 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#7C4A06]/10 text-[#7C4A06]">
            <Lock className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-semibold text-[#1F1810]">
            Painel Administrativo
          </h1>
          <p className="mt-1 text-sm text-neutral-500">
            Kelwim Longo Imóveis
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="admin-username"
              className="mb-1 block text-sm font-medium text-neutral-700"
            >
              Usuário
            </label>
            <input
              id="admin-username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="admin"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2.5 text-base text-neutral-900 outline-none transition focus:border-[#7C4A06] focus:ring-2 focus:ring-[#7C4A06]/20 sm:py-2 sm:text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="mb-1 block text-sm font-medium text-neutral-700"
            >
              Senha
            </label>
            <input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2.5 text-base text-neutral-900 outline-none transition focus:border-[#7C4A06] focus:ring-2 focus:ring-[#7C4A06]/20 sm:py-2 sm:text-sm"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="animate-fade-up rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full cursor-pointer rounded-lg bg-[#7C4A06] px-4 py-2.5 text-sm font-medium text-white transition-all duration-200 hover:bg-[#5E3804] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? 'Entrando...' : 'Entrar'}
          </button>
        </form>

        <div className="mt-6 border-t border-neutral-100 pt-4 text-center">
          <button
            type="button"
            onClick={onNavigateHome}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-neutral-500 transition hover:bg-neutral-50 hover:text-neutral-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Voltar para o site
          </button>
        </div>
      </div>
    </div>
  )
}
