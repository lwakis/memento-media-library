import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Armchair, RotateCcw } from 'lucide-react'
import { t } from '../lib/i18n'

type Props = { children: ReactNode }
type State = { failed: boolean }

/**
 * The room is a megabyte of three.js fetched on demand, so it can fail on a bad
 * connection. When it does, the archive itself should keep working.
 */
export class RoomBoundary extends Component<Props, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.warn('The room did not load', error.message, info.componentStack)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="room-fallback" role="alert">
        <div>
          <Armchair size={28} />
          <h2>{t('The room didn’t load.')}</h2>
          <p>{t('It needs a moment of connection the first time. The flat shelves work without it.')}</p>
          <div className="empty-state-actions">
            <button className="outline-btn room-retry" onClick={() => window.location.reload()}>
              <RotateCcw size={14} /> {t('Try again')}
            </button>
            <button className="outline-btn" onClick={() => { window.location.hash = '#/library' }}>
              {t('Go to the shelves')}
            </button>
          </div>
        </div>
      </div>
    )
  }
}
