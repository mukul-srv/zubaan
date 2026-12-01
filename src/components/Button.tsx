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
  primary: 'raised bg-amber-400 text-slate-900 hover:bg-amber-300 disabled:border-slate-600 disabled:bg-slate-700 disabled:text-slate-400 disabled:shadow-none',
  secondary:
    'bg-transparent text-slate-50 border-2 border-slate-50 hover:bg-slate-800 active:bg-slate-800 disabled:opacity-50',
  ghost: 'bg-transparent text-slate-50 underline decoration-amber-400 decoration-2 underline-offset-4 hover:bg-slate-800 active:bg-slate-800 disabled:opacity-50',
  success: 'raised bg-amber-400 text-slate-900 hover:bg-amber-300 disabled:opacity-50',
  danger: 'bg-transparent text-rose-300 border-2 border-rose-400 hover:bg-rose-950 disabled:opacity-50',
}

export function Button({ variant = 'primary', icon, block = false, size = 'md', className = '', children, type, ...rest }: ButtonProps) {
  const sizing = size === 'lg' ? 'min-h-16 px-6 text-lg' : 'min-h-12 px-4 text-base'
  return (
    <button
      type={type ?? 'button'}
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-extrabold transition-colors focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-emerald-700 disabled:cursor-not-allowed ${sizing} ${VARIANTS[variant]} ${block ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {icon}
      {children}
    </button>
  )
}
