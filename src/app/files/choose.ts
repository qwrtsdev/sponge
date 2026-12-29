/**
 * Asks for files from the computer; none if somebody changes their mind. The field is part of the page until the answer comes: WebKit
 * can throw a loose one away while its window is open, and then nothing ever arrives.
 */
export const chooseFiles = (accept: string, multiple = false): Promise<File[]> => new Promise((done) => {
  const i = Object.assign(document.createElement('input'), { type: 'file', accept, multiple, hidden: true })
  i.onchange = i.oncancel = () => (i.remove(), done([...(i.files ?? [])]))
  document.body.append(i)
  i.click()
})
export const PICTURES = 'image/*'
