import { Component, type ReactNode } from 'react'
import { LanguageContext } from '../i18n/LanguageContext'
import { t } from '../i18n/ui'
import { Button } from './Button'

interface Props {
  children: ReactNode
  onHome: () => void
}

/** Shows a plain recovery screen instead of a blank page if a screen throws (e.g. a broken receipt link). */
export class ErrorBoundary extends Component<Props, { failed: boolean }> {
  static contextType = LanguageContext
  declare context: React.ContextType<typeof LanguageContext>
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: unknown) {
    console.error('Zubaan screen error', error)
  }

  render() {
    if (!this.state.failed) return this.props.children
    const language = this.context
    return (
      <div role="alert" className="flex flex-col gap-4">
        <h1 className="text-2xl font-medium">{t('errorTitle', language)}</h1>
        <p className="text-lg">{t('errorBody', language)}</p>
        <Button
          size="lg"
          block
          onClick={() => {
            window.location.hash = ''
            this.setState({ failed: false })
            this.props.onHome()
          }}
        >
          {t('home', language)}
        </Button>
      </div>
    )
  }
}
