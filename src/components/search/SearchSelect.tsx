import { Check, ChevronDown } from 'lucide-react'
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react'

const DROPDOWN_PANEL_CLASS =
  'animate-slide-down absolute top-[calc(100%+0.4rem)] z-50 w-full min-w-[210px] rounded-2xl border border-transparent bg-white p-1.5 shadow-[0_0_0_1px_oklch(0_0_0/0.08),0_20px_40px_-14px_rgba(19,23,65,0.24)]'

function getTriggerClass(isOpen: boolean, extraClass = ''): string {
  return `flex h-11 cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 text-left text-sm font-medium transition-colors focus-visible:border-[#E95D13] focus-visible:ring-2 focus-visible:ring-[#E95D13]/15 focus-visible:outline-none ${
    isOpen
      ? 'border-[#E95D13] bg-white text-[#1E1E40] ring-2 ring-[#E95D13]/15'
      : 'border-[#1E1E40]/50 bg-white text-[#1E1E40] hover:border-[#E95D13]/60'
  } ${extraClass}`
}

function getOptionClass(isSelected: boolean): string {
  return `flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-3 py-2.5 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#E95D13] ${
    isSelected
      ? 'bg-[#E95D13]/10 font-semibold text-[#E95D13]'
      : 'font-medium text-[#1E1E40] hover:bg-[#F6F2EA]'
  }`
}

function handleListboxKeyDown(event: ReactKeyboardEvent<HTMLUListElement>) {
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
  const options = Array.from(
    event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="option"]'),
  )
  if (options.length === 0) return

  event.preventDefault()
  const currentIndex = options.indexOf(
    document.activeElement as HTMLButtonElement,
  )
  if (event.key === 'Home') {
    options[0].focus()
  } else if (event.key === 'End') {
    options[options.length - 1].focus()
  } else if (event.key === 'ArrowDown') {
    options[(currentIndex + 1 + options.length) % options.length].focus()
  } else if (event.key === 'ArrowUp') {
    options[(currentIndex - 1 + options.length) % options.length].focus()
  }
}

function useDropdownDismiss(
  containerRef: RefObject<HTMLElement | null>,
  triggerRef: RefObject<HTMLButtonElement | null>,
  isOpen: boolean,
  onClose: () => void,
) {
  useEffect(() => {
    if (!isOpen) return

    const handleOutside = (event: Event) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        onClose()
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
        triggerRef.current?.focus()
      }
    }

    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('touchstart', handleOutside, { passive: true })
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('touchstart', handleOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [containerRef, triggerRef, isOpen, onClose])
}

interface SearchSelectProps {
  id: string
  label: string
  placeholder: string
  values: string[]
  options: string[]
  isOpen: boolean
  onToggle: () => void
  onClose: () => void
  onChange: (values: string[]) => void
  icon?: ReactNode
}

function formatSelectionLabel(values: string[], placeholder: string): string {
  if (values.length === 0) return placeholder
  if (values.length === 1) return values[0]
  return `${values[0]} +${values.length - 1}`
}

/**
 * Custom styled multi-select dropdown matching the search bar's warm palette.
 */
export function SearchSelect({
  id,
  label,
  placeholder,
  values,
  options,
  isOpen,
  onToggle,
  onClose,
  onChange,
  icon,
}: SearchSelectProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  useDropdownDismiss(containerRef, triggerRef, isOpen, onClose)

  const selectedSet = new Set(values)
  const displayLabel = formatSelectionLabel(values, placeholder)

  const toggleOption = (option: string) => {
    if (selectedSet.has(option)) {
      onChange(values.filter((item) => item !== option))
      return
    }
    onChange([...values, option])
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        id={id}
        aria-label={`${label}: ${displayLabel}`}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        title={values.length > 0 ? values.join(', ') : placeholder}
        onClick={onToggle}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && !isOpen) {
            e.preventDefault()
            onToggle()
          }
        }}
        className={getTriggerClass(isOpen, 'w-full')}
      >
        <span className="flex min-w-0 items-center gap-2">
          {icon}
          <span
            className={`truncate ${values.length > 0 ? 'text-[#1E1E40]' : 'text-[#1E1E40]/70'}`}
          >
            {displayLabel}
          </span>
        </span>
        <ChevronDown
          strokeWidth={2}
          absoluteStrokeWidth
          className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-[#E95D13]' : 'text-[#1E1E40]/50'
          }`}
          aria-hidden="true"
        />
      </button>

      {isOpen && (
        <div className={`${DROPDOWN_PANEL_CLASS} left-0`}>
          <div className="mb-1 border-b border-[#1E1E40]/10 pb-1">
            <button
              type="button"
              disabled={values.length === 0}
              onClick={() => onChange([])}
              className={`flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-left text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#E95D13] ${
                values.length > 0
                  ? 'cursor-pointer text-[#E95D13] hover:bg-[#F6F2EA]'
                  : 'cursor-not-allowed text-[#1E1E40]/40'
              }`}
            >
              <span
                aria-hidden="true"
                className="flex h-4 w-4 shrink-0 items-center justify-center rounded border border-[#1E1E40]/25 bg-white"
              />
              <span>Desmarcar todos</span>
            </button>
          </div>

          <ul
            role="listbox"
            aria-label={label}
            aria-multiselectable="true"
            onKeyDown={handleListboxKeyDown}
            className="max-h-56 overflow-y-auto overscroll-contain"
          >
            {options.map((option) => {
              const isSelected = selectedSet.has(option)
              return (
                <li key={option} role="presentation">
                  <button
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => toggleOption(option)}
                    className={getOptionClass(isSelected)}
                  >
                    <span
                      aria-hidden="true"
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                        isSelected
                          ? 'border-[#E95D13] bg-[#E95D13] text-white'
                          : 'border-[#1E1E40]/25 bg-white'
                      }`}
                    >
                      {isSelected && (
                        <Check
                          strokeWidth={2.5}
                          absoluteStrokeWidth
                          className="h-3 w-3"
                          aria-hidden="true"
                        />
                      )}
                    </span>
                    <span className="truncate">{option}</span>
                  </button>
                </li>
              )
            })}
          </ul>

          <div className="mt-1 border-t border-[#1E1E40]/10 pt-1 lg:hidden">
            <button
              type="button"
              onClick={onClose}
              className="flex min-h-10 w-full cursor-pointer items-center justify-center rounded-[10px] bg-[#F6F2EA] px-3 py-2 text-xs font-semibold text-[#E95D13] transition-colors hover:bg-[#E95D13]/10"
            >
              Concluir
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export interface SingleSelectOption<T extends string> {
  value: T
  label: string
}

interface SingleSelectProps<T extends string> {
  id?: string
  label: string
  value: T
  options: Array<SingleSelectOption<T>>
  onChange: (value: T) => void
  prefix?: string
  icon?: ReactNode
  className?: string
}

/**
 * Single-select dropdown matching the search bar dropdown design.
 */
export function SingleSelect<T extends string>({
  id,
  label,
  value,
  options,
  onChange,
  prefix,
  icon,
  className = 'font-semibold',
}: SingleSelectProps<T>) {
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const close = () => setIsOpen(false)
  useDropdownDismiss(containerRef, triggerRef, isOpen, close)

  const selectedOption = options.find((opt) => opt.value === value) ?? options[0]
  const displayLabel = prefix
    ? `${prefix} ${selectedOption?.label ?? ''}`
    : (selectedOption?.label ?? '')

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        id={id}
        aria-label={prefix ? `${label} — ${displayLabel}` : `${label}: ${displayLabel}`}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && !isOpen) {
            e.preventDefault()
            setIsOpen(true)
          }
        }}
        className={getTriggerClass(isOpen, className)}
      >
        <span className="flex min-w-0 items-center gap-2">
          {icon}
          <span className="truncate text-[#1E1E40]">{displayLabel}</span>
        </span>
        <ChevronDown
          strokeWidth={2}
          absoluteStrokeWidth
          className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-[#E95D13]' : 'text-[#1E1E40]/50'
          }`}
          aria-hidden="true"
        />
      </button>

      {isOpen && (
        <div className={`${DROPDOWN_PANEL_CLASS} left-0 sm:right-0 sm:left-auto`}>
          <ul
            role="listbox"
            aria-label={label}
            onKeyDown={handleListboxKeyDown}
            className="max-h-60 overflow-y-auto overscroll-contain"
          >
            {options.map((option) => {
              const isSelected = option.value === value
              return (
                <li key={option.value} role="presentation">
                  <button
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(option.value)
                      setIsOpen(false)
                    }}
                    className={`${getOptionClass(isSelected)} justify-between`}
                  >
                    <span className="truncate">{option.label}</span>
                    {isSelected && (
                      <Check
                        strokeWidth={2.5}
                        absoluteStrokeWidth
                        className="h-4 w-4 shrink-0 text-[#E95D13]"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}
