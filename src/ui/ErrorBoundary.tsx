import { Component } from 'react'
import type { ReactNode } from 'react'

export class ErrorBoundary extends Component<{ children: ReactNode; onFatal?: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onFatal?.() }
  render() {
    if (this.state.failed) return <main className="attention" role="alert"><h1>The game could not display this screen.</h1><p>Your saved progress has been preserved. Reload to try again.</p><button onClick={() => location.reload()}>Reload Game</button></main>
    return this.props.children
  }
}
