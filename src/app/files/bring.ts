import { tr } from '../../core/i18n.ts'
import { sameBytes } from '../../core/pack/pack.ts'
import { addSound } from '../../core/pack/sounds.ts'
import { decodePng, decodeTga, encodePng } from '../../core/pixel/png.ts'
import { readPicture } from '../pixel/stage.ts'
import { ws } from '../workspace.ts'

const PICTURE = /\.(png|tga|jpe?g|webp|gif|bmp)$/i, SOUND = /\.(ogg|wav|mp3)$/i
export const KNOWN = '.png,.tga,.jpg,.jpeg,.webp,.gif,.bmp,.ogg,.wav,.mp3'
/** Files that are dragged from the computer, and not something from Sponge itself. */
export const fromComputer = (e: { dataTransfer: DataTransfer | null }): boolean => !!e.dataTransfer?.types.includes('Files')

/** Puts pictures and sounds from the computer into the pack, as one step. Gives what a menu calls the pictures, and the names of the sounds. */
export async function bring(files: Iterable<File>, folder = 'textures/ui'): Promise<{ pictures: string[]; sounds: string[] }> {
  const pack = ws.pack!, made: [string, Uint8Array<ArrayBuffer>][] = [], sounds: string[] = [], left: string[] = [], pictures: string[] = []
  for (const f of files) {
    if (SOUND.test(f.name)) {
      sounds.push(addSound(pack, f.name, new Uint8Array(await f.arrayBuffer())))
      continue
    }
    if (!PICTURE.test(f.name) && !f.type.startsWith('image/')) {
      left.push(f.name)
      continue
    }
    // one that Minecraft can read stays as it is, but has to be a picture. All others become a PNG
    const bytes = new Uint8Array(await f.arrayBuffer()), tga = /\.tga$/i.test(f.name), png = bytes[0] === 137 && bytes[1] === 80
    if (tga) decodeTga(bytes)
    else if (png) decodePng(bytes)
    const base = `${folder}/${f.name.replace(/\.\w+$/, '').toLowerCase().replace(/[^\w-]+/g, '_').replace(/^_+|_+$/g, '') || 'picture'}`, ending = tga ? 'tga' : 'png', taken = (name: string): boolean => !!pack.texturePath(name) || made.some(([p]) => p.startsWith(`${name}.`))
    // the same file again is the same picture
    const own = tga || png ? bytes : encodePng(await readPicture(f, decodePng)), there = (name: string): boolean => sameBytes(pack.bytes(`${name}.${ending}`), own)
    let name = base
    for (let n = 2; taken(name) && !there(name); n++) name = `${base}_${n}`
    pictures.push(name)
    if (!there(name)) made.push([`${name}.${ending}`, own])
  }
  if (made.length) pack.editTexts(tr('Import files'), made)
  if (!pictures.length && !sounds.length) throw new Error(left.some((n) => /\.(mcpack|mcaddon|zip)$/i.test(n)) ? tr('Open a pack on the start page. Here, Sponge takes pictures and sounds') : tr('Sponge takes pictures and sounds, such as .png and .ogg'))
  return { pictures, sounds }
}

/** Lets the person choose files. */
export const chooseFiles = (): Promise<File[]> => new Promise((done) => {
  const i = document.createElement('input')
  i.type = 'file'
  i.multiple = true
  i.accept = KNOWN
  i.onchange = () => done([...(i.files ?? [])])
  i.oncancel = () => done([])
  i.click()
})
/** What to say afterwards. */
export const broughtText = ({ pictures, sounds }: { pictures: string[]; sounds: string[] }): string => (pictures.length + sounds.length > 1 ? tr('{0} files are in the pack', pictures.length + sounds.length) : tr('{0} is in the pack', pictures[0] ?? sounds[0]))
