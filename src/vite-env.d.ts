/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_GROQ_API_KEY?: string
  readonly VITE_OPENAI_API_KEY?: string
  readonly VITE_DEFAULT_LLM_PROVIDER?: 'none' | 'groq' | 'openai'
  /** '1' only in end-to-end test builds: enables the fake-voice test seam. Never set for real builds. */
  readonly VITE_E2E?: string
  /** Public address of the hosted app, used for tap-to-verify links in shared receipts. */
  readonly VITE_PUBLIC_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
