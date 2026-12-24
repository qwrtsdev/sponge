import type { Component } from '../core/ui/components.ts'
import { db } from './db.ts'

/** Components belong to the person and not to a pack, so they stand beside the projects. No project has this id. */
const MINE = 'components:'

export const listComponents = async (): Promise<Component[]> => (await db.entriesOf<Component>('art', MINE)).map(([, c]) => c).sort((a, b) => a.name.localeCompare(b.name))
export const keepComponent = (c: Component): Promise<unknown> => db.put('art', [MINE, c.name], c)
export const dropComponent = (name: string): Promise<unknown> => db.delete('art', [MINE, name])
