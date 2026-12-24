import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Download, RotateCcw } from 'lucide-react'
import { t } from '../lib/i18n'
import { emergencyExport } from '../lib/emergency'

type Props = { children: ReactNode }
type State = { failed: boolean; exported: boolean }

/**
 * The last line of defence. Everything is stored in this browser, so a crash must
 * not look like a lost archive: it says where the data is and offers a way back,
 * including a copy taken straight from storage before anything is reloaded.
 */
export class AppBoundary extends Component<Props, State> {
  state: State = { failed: false, exported: false }

  static getDerivedStateFromError(): State {
    return { failed: true, exported: false }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.warn('The archive hit a wall', error.message, info.componentStack)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="app-fallback" role="alert">
        <div>
          <h2>{t('Something went wrong.')}</h2>
          <p>{t('Your archive is still saved in this browser. Reload to pick it up again, or export a copy before you do.')}</p>
          <div className="empty-state-actions">
            <button className="add-btn" onClick={() => window.location.reload()}>
              <RotateCcw size={14} /> {t('Reload the archive')}
            </button>
            <button className="outline-btn" onClick={() => this.setState({ exported: emergencyExport() })}>
              <Download size={14} /> {t('Export a copy first')}
            </button>
          </div>
          {this.state.exported && <p role="status">{t('A copy was saved to your Downloads folder.')}</p>}
        </div>
      </div>
    )
  }
}
