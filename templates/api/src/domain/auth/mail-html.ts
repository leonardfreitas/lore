const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

// A mail's text as html: the same words, escaped, with its code set apart to be read at a glance. Built from the text,
// so each language's mail is written once.
export function htmlOf(text: string, code?: string): string {
  const escaped = text.replace(/[&<>"']/g, (character) => ESCAPES[character] ?? character)
  const body =
    code === undefined
      ? escaped
      : escaped.replaceAll(code, `<strong style="font-size: 24px; letter-spacing: 4px">${code}</strong>`)

  return [
    '<!doctype html>',
    '<html>',
    '<body style="font-family: sans-serif; font-size: 16px; line-height: 1.5; color: #111">',
    `<p>${body}</p>`,
    '</body>',
    '</html>',
  ].join('\n')
}
