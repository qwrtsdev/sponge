import type { Pack } from '../core/pack/pack.ts'
import type { Scene } from './scenes.ts'

export interface Kit {
  id: string
  name: string
  about: string
  fill?: (pack: Pack) => void
  scenes?: Scene[]
  open?: string
}
export const KITS: Kit[] = [{ id: 'empty', name: 'Empty pack', about: 'Only what every pack needs' }]
export function KitPicture(_: { kit: Kit }) {
  return <canvas />
}
