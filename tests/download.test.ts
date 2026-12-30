import { describe, expect, it } from 'vitest'
import { filesOf, systemOf } from '../src/landing/download.ts'

describe('the download button', () => {
  it('knows the computer from what browsers really send', () => {
    const say = (platform: string, rest = 'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36'): string => `Mozilla/5.0 (${platform}) ${rest}`, fox = 'Gecko/20100101 Firefox/146.0'
    expect(systemOf(say('Windows NT 10.0; Win64; x64'))).toBe('windows')
    expect(systemOf(say('Macintosh; Intel Mac OS X 10_15_7'))).toBe('mac')
    expect(systemOf(say('X11; Fedora; Linux x86_64; rv:146.0', fox))).toBe('fedora')
    expect(systemOf(say('X11; Ubuntu; Linux x86_64; rv:146.0', fox))).toBe('debian')
    // Chrome and Brave do not name the distribution
    expect(systemOf(say('X11; Linux x86_64'))).toBe('linux')
  })
  it('offers no file to phones, tablets and other processors', () => {
    expect(systemOf('Mozilla/5.0 (Linux; Android 16; Pixel 10) AppleWebKit/537.36 Chrome/143.0.0.0 Mobile Safari/537.36')).toBe(null)
    expect(systemOf('Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1')).toBe(null)
    // an iPad pretends to be a Mac
    expect(systemOf('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/26.0 Safari/605.1.15', 5)).toBe(null)
    expect(systemOf('Mozilla/5.0 (X11; Linux aarch64) AppleWebKit/537.36 Chrome/143.0.0.0 Safari/537.36')).toBe(null)
  })
  it('finds the files of a release, and takes none from elsewhere', () => {
    const at = 'https://github.com/qwrtsdev/sponge/releases/download/v1.9.0/', a = (name: string, from = at) => ({ name, size: 5, browser_download_url: from + name })
    const files = filesOf({ tag_name: 'v1.9.0', assets: ['Sponge-1.9.0-1.x86_64.rpm', 'Sponge_1.9.0_amd64.AppImage', 'Sponge_1.9.0_amd64.deb', 'Sponge_1.9.0_universal.dmg'].map((n) => a(n)).concat(a('Sponge_1.9.0_x64-setup.exe', 'https://evil.example/')) })
    expect(Object.keys(files).sort()).toEqual(['debian', 'fedora', 'linux', 'mac'])
    expect(files.fedora!.url).toBe(`${at}Sponge-1.9.0-1.x86_64.rpm`)
  })
})
