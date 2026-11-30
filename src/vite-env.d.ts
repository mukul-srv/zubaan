/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_GROQ_API_KEY?: string
  readonly VITE_OPENAI_API_KEY?: string
  readonly VITE_DEFAULT_LLM_PROVIDER?: 'none' | 'groq' | 'openai'
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
