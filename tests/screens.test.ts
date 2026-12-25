import { describe, expect, it } from 'vitest'
import { screenCode, toastCode, type ScreenSample } from '../src/core/templates/screens.ts'
import { ENGINES } from '../src/core/templates/servers.ts'

const NONE: ScreenSample = { title: '', subtitle: '', actionbar: '', sidebar: { title: '', lines: [] }, boss: { text: '', fill: 60, color: 2 } }
const ALL: ScreenSample = { title: 'Big "one"', subtitle: 'Small', actionbar: "It's $x", sidebar: { title: 'Side', lines: ['One', '', '', 'One'] }, boss: { text: 'Round 2', fill: 25, color: 6 } }
const runs = (code: string): void => void new Function(code.replace(/^import.*$/gm, '').replaceAll('export ', ''))

// the output was compiled against the real libraries of every server: .session is not in git, so this keeps what matters
describe('server code for the screen', () => {
  it('says everything that the example shows, for every server', () => {
    for (const [e] of ENGINES) {
      const code = screenCode(ALL, e)
      for (const part of ['Small', 'Side', 'One', 'Round 2']) expect(code, e).toContain(part)
      expect(code, e).toMatch(/It\\?'s \\?\$x/)
      expect(code, e).not.toContain('undefined')
      // lines with the same text become one in the game, so each is different and none is empty
      expect(code, e).toContain('§r§r')
      expect(code, e).toContain('One§r')
      if (e === 'js' || e === 'lse') runs(code)
    }
  })
  it('leaves out what is not there, also from the imports', () => {
    for (const [e] of ENGINES) {
      const title = screenCode({ ...NONE, title: 'coins:5' }, e), nothing = screenCode(NONE, e)
      expect(title, e).toContain('coins:5')
      expect(title, e).not.toMatch(/score|boss|action/i)
      expect(nothing, e).not.toMatch(/title\(|score|boss/i)
    }
    expect(screenCode(NONE, 'python')).toContain('    pass')
  })
  it('knows the colors of a boss bar and how full it is', () => {
    const boss = (color: number, e: (typeof ENGINES)[number][0]) => screenCode({ ...NONE, boss: { text: 'B', fill: 25, color } }, e)
    expect(boss(6, 'geyser')).toContain('BarColor.WHITE')
    expect(boss(6, 'geyser')).toContain('setProgress(0.25)')
    expect(boss(5, 'php')).toContain('0.25, BossBarColor::PURPLE')
    // the game has a second purple before white
    expect(boss(6, 'lse')).toContain("'B', 25, 7)")
    expect(boss(5, 'lse')).toContain("'B', 25, 5)")
    expect(boss(1, 'go')).toContain('bossbar.Blue()')
  })
  it('sends toasts, or says that it cannot', () => {
    for (const [e] of ENGINES) expect(toastCode('News', 'More', e), e).toMatch(e === 'geyser' || e === 'js' ? /has no call|cannot send/ : /"News", "More"|'News', 'More'/)
  })
})
