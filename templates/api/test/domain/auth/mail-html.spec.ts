import { describe, expect, it } from 'vitest'
import { htmlOf } from '@/domain/auth/mail-html'

describe('htmlOf', () => {
  it('lays the text out with its code set apart', () => {
    const html = htmlOf('Enter 123456 to sign in.', '123456')

    expect(html).toMatch(/^<!doctype html>/)
    expect(html).toContain('<p>Enter <strong style="font-size: 24px; letter-spacing: 4px">123456</strong> to sign in.</p>')
  })

  it('escapes what the text holds, so no word of it is read as markup', () => {
    expect(htmlOf('Tom & "Ana" <ana@example.com>')).toContain(
      '<p>Tom &amp; &quot;Ana&quot; &lt;ana@example.com&gt;</p>',
    )
  })
})
