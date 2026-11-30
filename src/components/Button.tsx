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
  primary: 'bg-amber-400 text-slate-50 border-[1.5px] border-slate-50 hover:bg-amber-300 active:bg-amber-500 disabled:border-slate-600 disabled:bg-slate-800 disabled:text-slate-400',
  secondary:
    'bg-slate-800 text-slate-50 hover:bg-slate-700 active:bg-slate-700 disabled:opacity-50',
  ghost: 'bg-transparent text-slate-200 hover:bg-slate-800 active:bg-slate-700 disabled:opacity-50',
  success: 'bg-amber-400 text-slate-50 border-[1.5px] border-slate-50 hover:bg-amber-300 active:bg-amber-500 disabled:opacity-50',
  danger: 'bg-slate-800 text-rose-300 hover:bg-rose-950 disabled:opacity-50',
}

export function Button({ variant = 'primary', icon, block = false, size = 'md', className = '', children, type, ...rest }: ButtonProps) {
  const sizing = size === 'lg' ? 'min-h-16 px-7 text-base' : 'min-h-12 px-5 text-base'
  return (
    <button
      type={type ?? 'button'}
      className={`inline-flex items-center justify-center gap-2.5 rounded-full font-mono font-normal tracking-tight lowercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-50 disabled:cursor-not-allowed ${sizing} ${VARIANTS[variant]} ${block ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {icon}
      {children}
    </button>
  )
}
