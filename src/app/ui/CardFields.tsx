import { tr } from '../../core/i18n.ts'
import { RARITIES } from '../../core/templates/rarities.ts'
import { roomIn, STATES, type Card, type State } from '../../core/templates/cards.ts'
import { Choice } from '../kit.tsx'
import { RichText } from './RichText.tsx'
import { CARD_NAMES, CARD_TEXTS } from './sent.ts'

const RARITY_NAMES = [tr('Common'), tr('Uncommon'), tr('Rare'), tr('Epic'), tr('Legendary'), tr('Special')]
const STATE_NAMES: Record<State, string> = { normal: tr('Normal'), locked: tr('Locked'), chosen: tr('Chosen'), done: tr('Done') }

/** Everything that a card says besides its name. The code for the server packs it into the text of the button. */
export function CardFields({ name, card, set, of }: { name: string; card: Card; set: (card: Card, more?: boolean) => void; of: string }) {
  const tooLong = (field: 'name' | 'second' | 'price' | 'tag' | 'count', text = ''): boolean => !text.includes('{') && roomIn(field, text) < 0
  return (
    <div className="card-fields">
      {tooLong('name', name) && <p className="small bad" role="status">{tr('The name is too long and will be cut')}</p>}
      {CARD_TEXTS.map((f) => (
        <div key={f} className="label">
          <span>{CARD_NAMES[f]}</span>
          <RichText label={`${CARD_NAMES[f]}, ${of}`} area={f === 'note'} value={card[f] ?? ''} placeholder={tr('no text')} onChange={(v, more) => { const { [f]: _, ...rest } = card; set(v ? { ...rest, [f]: v } : rest, more) }} />
          {f !== 'note' && tooLong(f, card[f]) && <span className="small bad" role="status">{tr('Too long, the end will be cut')}</span>}
        </div>
      ))}
      <div className="pair">
        <div className="label"><span>{tr('Rarity')}</span><Choice label={`${tr('Rarity')}, ${of}`} value={String(card.rarity ?? 0)} options={RARITIES.map((_, i) => [String(i), RARITY_NAMES[i]!] as const)} onChange={(v) => set({ ...card, rarity: Number(v) })} /></div>
        <div className="label"><span>{tr('State')}</span><Choice label={`${tr('State')}, ${of}`} value={card.state ?? 'normal'} options={STATES.map((s) => [s, STATE_NAMES[s]] as const)} onChange={(state) => set({ ...card, state })} /></div>
      </div>
    </div>
  )
}
