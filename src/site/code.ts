/** Colors for the little program on the page. It knows only as much of each language as that program uses. */
const WORDS = 'import|export|package|use|from|void|new|for|int|return|const|let|if|not|async|function|func|def|await|class|implements|public|private|type|struct|array|string|bool|null|None'
const PARTS = new RegExp(`(?<note>//.*|^#.*)|(?<text>"(?:\\\\.|[^"\\\\])*"|'(?:\\\\.|[^'\\\\])*')|\\b(?<word>${WORDS})\\b|\\b(?<number>\\d+)\\b|\\b(?<type>[A-Z]\\w*)|(?<call>\\w+)(?=\\()`, 'g')

export function colored(into: HTMLElement, lines: string[]): void {
  into.replaceChildren(...lines.map((line) => {
    const row = document.createElement('span')
    let from = 0
    const add = (text: string, kind = ''): void => {
      if (!kind) return row.append(text)
      const part = document.createElement(kind === 'mark' ? 'mark' : 'span')
      part.className = kind
      part.textContent = text
      row.append(part)
    }
    for (const m of line.matchAll(PARTS)) {
      add(line.slice(from, m.index))
      const [kind] = Object.entries(m.groups!).find(([, v]) => v !== undefined)!
      // in texts, the mark that the pack looks for stands out, and color codes step back
      if (kind === 'text') for (const bit of m[0].split(/(ui:\w+:|§.|\\n)/)) add(bit, /^ui:/.test(bit) ? 'mark' : /^(§|\\n)/.test(bit) ? 'format' : 'text')
      else add(m[0], kind)
      from = m.index + m[0].length
    }
    add(line.slice(from) || (row.childNodes.length ? '' : ' '))
    return row
  }))
}
