import { Component, type ReactNode } from 'react'
import { tr } from '../core/i18n.ts'
import { download } from './App.tsx'
import { Button } from './kit.tsx'
import { ws } from './workspace.ts'

/** Catches what would leave an empty page. The pack is still there, so it can be saved as a file, or left for the list of all packs. */
export class Net extends Component<{ children: ReactNode }, { why: string | null }> {
  override state = { why: null as string | null }
  static getDerivedStateFromError(e: unknown): { why: string } {
    return { why: e instanceof Error ? e.message : String(e) }
  }
  private back = (): void => {
    ws.close()
    this.setState({ why: null })
  }
  override render(): ReactNode {
    if (this.state.why === null) return this.props.children
    return (
      <main className="stack" style={{ maxWidth: '60ch', margin: '18dvh auto', padding: 16 }}>
        <h1>{tr('Something went wrong')}</h1>
        <p>{tr('Your pack is still here, with all changes. Export it to be safe, or go back and open it again.')}</p>
        <p className="mono small muted">{this.state.why}</p>
        <div className="ends">
          {ws.pack && <Button onClick={() => void ws.export(false).then((e) => download(e.name, e.bytes))}>{tr('Export .mcpack')}</Button>}
          <Button main onClick={this.back}>{tr('All packs')}</Button>
        </div>
      </main>
    )
  }
}
