import { expect, test, type Page } from '@playwright/test'
import type { HomepageContentDocument, HomepageLanguageContent } from '../src/content/homepage'

function homepage(tr: Record<string, string> = {}, en: Record<string, string> = {}): HomepageContentDocument {
  const language = (texts: Record<string, string>): HomepageLanguageContent => ({
    texts: { 'hero.eyebrow': 'Kept eyebrow', ...texts },
    hero: { lead: 'Fixture', accent: 'Accent', description: 'Description' },
    tours: { eyebrow: 'Tours', lead: 'Tours', accent: 'Accent', description: 'Description' },
    services: { eyebrow: 'Services', lead: 'Services', accent: 'Accent', description: 'Description', items: (['turkish-night', 'sunset', 'daytime', 'bosphorus'] as const).map(categoryKey => ({ categoryKey, title: categoryKey, description: 'Description', browseLabel: 'Browse', bookingLabel: 'Book' })) },
    why: { eyebrow: 'Why', lead: 'Why', accent: 'Accent', reviews: 'Reviews', benefits: Array.from({ length: 4 }, () => ({ title: 'Benefit', description: 'Description' })) },
    stories: { eyebrow: 'Stories', lead: 'Stories', accent: 'Accent', description: 'Description', quote: 'Quote', meta: 'Meta' },
    final: { pre: 'Final', title: 'Final', action: 'Book' },
  })
  return { tr: language(tr), en: language(en), instagramUrls: [], announcements: [{ id: 'kept', isVisible: false, date: null, imageUrl: null, linkUrl: null, tr: { title: 'Kept', body: null, linkLabel: null }, en: { title: 'Kept', body: null, linkLabel: null } }] }
}

async function mock(page: Page, document: HomepageContentDocument | null, role?: string, language = 'tr') {
  await page.route('**/fonts.googleapis.com/**', route => route.abort())
  await page.route('**/fonts.gstatic.com/**', route => route.abort())
  await page.addInitScript(([role, language]) => {
    localStorage.setItem('pereme-language', language!)
    if (role) sessionStorage.setItem('peremetours-session', JSON.stringify({ accessToken: 'fixture-token', expiresAtUtc: '2099-01-01T00:00:00Z', user: { id: 'fixture-user', firstName: 'Fixture', lastName: 'Person', email: 'fixture@example.test', role } }))
  }, [role, language])
  const saves: HomepageContentDocument[] = []
  let current = document
  await page.route('**/api/v1/**', route => {
    const request = route.request(); const path = new URL(request.url()).pathname
    if (path.endsWith('/site-content/homepage') && current) {
      if (request.method() === 'PUT') { current = request.postDataJSON(); saves.push(current!) }
      return route.fulfill({ json: current })
    }
    return route.fulfill({ status: 404, json: {} })
  })
  return { saves }
}

test('contact page shows the built-in details when nothing can be loaded', async ({ page }) => {
  await mock(page, null)
  await page.goto('/iletisim')
  const cards = page.locator('.contact-cards > a')
  await expect(cards).toHaveCount(2)
  await expect(cards.nth(0)).toHaveAttribute('href', 'mailto:merhaba@peremetours.com')
  await expect(cards.nth(1)).toHaveAttribute('href', 'https://www.instagram.com/denturpereme/')
  await expect(cards.nth(1)).toContainText('@denturpereme')
  await expect(page.locator('.contact-hero h1')).toBeVisible()
  await expect(page.locator('.contact-hero h1')).toHaveText('Aklında ne varsa,aynı teknedeyiz.')
})

for (const language of ['tr', 'en'] as const) test(`contact page uses the saved ${language} texts and optional cards`, async ({ page, isMobile }) => {
  await mock(page, homepage(
    { 'contact.title': 'Bize ulaşın,', 'contact.email': 'rezervasyon@example.test', 'contact.instagramUrl': 'https://www.instagram.com/pereme.fixture', 'contact.phone': '+90 (212) 000 00 00',
      'contact.phoneText': 'Her gün 09:00 – 18:00', 'contact.whatsapp': '+90 532 000 00 00', 'contact.address': 'Fixture İskelesi, İstanbul', 'contact.hoursText': 'Bir gün içinde yanıtlıyoruz.' },
    { 'contact.title': 'Reach us,', 'contact.email': 'not an email', 'contact.instagramUrl': 'https://evil.example/', 'contact.phone': 'call us', 'contact.whatsapp': '0532 000 00 00' },
  ), undefined, language)
  await page.goto('/iletisim')
  const cards = page.locator('.contact-cards > a')
  if (language === 'tr') {
    await expect(cards).toHaveCount(5)
    await expect(page.locator('.contact-hero h1')).toHaveText('Bize ulaşın,aynı teknedeyiz.')
    await expect(cards.nth(0)).toHaveAttribute('href', 'mailto:rezervasyon@example.test')
    await expect(cards.nth(1)).toHaveAttribute('href', 'tel:+902120000000')
    await expect(cards.nth(1)).toContainText('+90 (212) 000 00 00'); await expect(cards.nth(1)).toContainText('Her gün 09:00 – 18:00')
    await expect(cards.nth(2)).toHaveAttribute('href', 'https://wa.me/905320000000')
    await expect(cards.nth(3)).toHaveAttribute('href', 'https://www.instagram.com/pereme.fixture'); await expect(cards.nth(3)).toContainText('@pereme.fixture')
    await expect(cards.nth(4)).toHaveAttribute('href', `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('Fixture İskelesi, İstanbul')}`)
    await expect(page.locator('.contact-form-copy')).toContainText('Bir gün içinde yanıtlıyoruz.')
    // Cards never overlap and never leave the page.
    const boxes = await cards.evaluateAll(items => items.map(item => { const box = item.getBoundingClientRect(); return [box.left, box.top, box.right, box.bottom] }))
    for (const [index, box] of boxes.entries()) for (const other of boxes.slice(index + 1))
      expect(box[2] <= other[0] + 1 || other[2] <= box[0] + 1 || box[3] <= other[1] + 1 || other[3] <= box[1] + 1).toBe(true)
    if (!isMobile) expect(new Set(boxes.map(box => Math.round(box[1]))).size).toBe(2)
  } else {
    // Values that would make a broken link fall back to the built-in ones or hide their card.
    await expect(cards).toHaveCount(2)
    await expect(page.locator('.contact-hero h1')).toHaveText('Reach us,we are in the same boat.')
    await expect(cards.nth(0)).toHaveAttribute('href', 'mailto:merhaba@peremetours.com')
    await expect(cards.nth(1)).toHaveAttribute('href', 'https://www.instagram.com/denturpereme/')
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
})

test('admin edits the contact page without touching other homepage content', async ({ page, isMobile }) => {
  const api = await mock(page, homepage({ 'contact.email': 'eski@example.test' }), 'Editor')
  await page.goto('/admin/contact-page')
  await expect(page.getByRole('heading', { level: 1, name: 'İletişim Sayfası' })).toBeVisible()
  if (!isMobile) await expect(page.locator('.admin-nav').getByRole('link', { name: 'İletişim Sayfası' })).toHaveClass(/active/)
  const save = page.getByRole('button', { name: 'Değişiklikleri kaydet' })
  await expect(save).toBeDisabled()
  const email = page.locator('[data-contact-section="email"]').getByLabel('E-posta adresi')
  await expect(email).toHaveValue('eski@example.test')
  await expect(page.locator('[data-contact-section="hero"]').getByLabel('Ana başlık')).toHaveValue('Aklında ne varsa,')

  await email.fill('yanlis adres')
  await save.click()
  await expect(page.getByRole('alert')).toContainText('geçerli bir e-posta adresi')
  expect(api.saves).toHaveLength(0)

  await email.fill(' yeni@example.test ')
  await page.locator('[data-contact-section="whatsapp"]').getByLabel('WhatsApp numarası').fill('0532 000 00 00')
  await save.click()
  await expect(page.getByRole('alert')).toContainText('ülke koduyla')
  expect(api.saves).toHaveLength(0)
  await page.locator('[data-contact-section="whatsapp"]').getByLabel('WhatsApp numarası').fill('+90 532 000 00 00')

  await page.locator('.site-content-language-tabs').getByRole('button', { name: /EN/ }).click()
  await expect(page.locator('[data-contact-section="hero"]').getByLabel('Ana başlık')).toHaveValue('Whatever is on your mind,')
  await page.locator('[data-contact-section="hero"]').getByLabel('Ana başlık').fill('Talk to us,')
  await save.click()
  await expect(page.getByRole('status')).toContainText('İletişim sayfası kaydedildi.')
  expect(api.saves).toHaveLength(1)
  const saved = api.saves[0]
  expect(saved.tr.texts!['contact.email']).toBe('yeni@example.test')
  expect(saved.tr.texts!['contact.whatsapp']).toBe('+90 532 000 00 00')
  expect(saved.en.texts!['contact.title']).toBe('Talk to us,')
  expect(saved.en.texts!['contact.email']).toBe('merhaba@peremetours.com')
  expect(saved.tr.texts!['hero.eyebrow']).toBe('Kept eyebrow')
  expect(saved.tr.hero.lead).toBe('Fixture')
  expect(saved.announcements).toHaveLength(1)
  expect(Object.keys(saved.tr.texts!).length).toBeLessThanOrEqual(100)
  await expect(save).toBeDisabled()
})

test('service role cannot open the contact page editor', async ({ page }) => {
  await mock(page, homepage(), 'Service')
  await page.goto('/admin/contact-page')
  await expect(page).not.toHaveURL(/contact-page/)
})
