import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react'

type Variant = 'primary' | 'secondary' | 'ghost' | 'success' | 'danger'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  icon?: ReactNode
  block?: boolean
  size?: 'md' | 'lg'
  ref?: Ref<HTMLButtonElement>
}

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-amber-400 text-slate-900 hover:bg-amber-300 active:bg-amber-500 disabled:bg-slate-700 disabled:text-slate-400',
  secondary:
    'bg-slate-800 text-slate-50 border-2 border-slate-600 hover:border-amber-400 active:bg-slate-700 disabled:opacity-50',
  ghost: 'bg-transparent text-slate-200 hover:bg-slate-800 active:bg-slate-700 disabled:opacity-50',
  success: 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 active:bg-emerald-600 disabled:opacity-50',
  danger: 'bg-transparent text-rose-300 border-2 border-rose-400/60 hover:bg-rose-500/10 disabled:opacity-50',
}

export function Button({ variant = 'primary', icon, block = false, size = 'md', className = '', children, type, ...rest }: ButtonProps) {
  const sizing = size === 'lg' ? 'min-h-16 px-6 text-lg' : 'min-h-12 px-4 text-base'
  return (
    <button
      type={type ?? 'button'}
      className={`inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-colors focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-amber-300 disabled:cursor-not-allowed ${sizing} ${VARIANTS[variant]} ${block ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {icon}
      {children}
    </button>
  )
}
