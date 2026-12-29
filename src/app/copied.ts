import type { Json } from '../core/json.ts'
import type { Bitmap } from '../core/pixel/image.ts'
import type { Scene } from './ui/scenes.ts'

/** {@link sent}: the words, pictures and actions of the buttons in it. They stand in the example and not in the element. */
export interface CopiedElement { name: string; key: string; body: Json; sent: Scene['buttons'] }
/**
 * What was copied last in Sponge: a part of a menu or of a picture, never both. The clipboard of the computer has it too, but the
 * program for Linux gives no picture back from there.
 */
export const copied: { element: CopiedElement | null; pixels: Bitmap | null } = { element: null, pixels: null }
export const copyElement = (element: CopiedElement): void => void Object.assign(copied, { element, pixels: null })
export const copyPixels = (pixels: Bitmap): void => void Object.assign(copied, { element: null, pixels })
