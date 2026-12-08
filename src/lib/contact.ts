import { homepageTextFields } from '../content/homepage'

// The contact page's editable values, shared by the page and its admin screen so both accept exactly the same input.
type Language = 'tr' | 'en'

const defaults = (language: Language): Record<string, string> =>
  Object.fromEntries(homepageTextFields.filter(field => field[0] === 'contact').map(field => [field[1], field[language === 'tr' ? 4 : 5]]))
export const contactDefaults: Record<Language, Record<string, string>> = { tr: defaults('tr'), en: defaults('en') }
export const contactKeys = Object.keys(contactDefaults.tr)

export const isContactEmail = (value: string) => value.length <= 200 && /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;.]{2,}$/.test(value)

const INSTAGRAM_PREFIX = 'https://www.instagram.com/'
export const isInstagramProfileUrl = (value: string) => /^https:\/\/www\.instagram\.com\/[A-Za-z0-9._]{1,30}\/?$/.test(value)
export const instagramHandle = (url: string) => `@${url.slice(INSTAGRAM_PREFIX.length).replace(/\/$/, '')}`

// Digits of a phone number written with the usual separators, or '' when it is not a phone number.
function phoneDigits(value: string) {
  if (!/^\+?[\d\s().-]+$/.test(value)) return ''
  const digits = value.replace(/\D/g, '')
  return digits.length >= 7 && digits.length <= 15 ? digits : ''
}
export const phoneHref = (value: string) => {
  const digits = phoneDigits(value.trim())
  return digits ? `tel:${value.trim().startsWith('+') ? '+' : ''}${digits}` : null
}
// WhatsApp links need the country code, so the number must start with "+".
export const whatsappHref = (value: string) => {
  const digits = value.trim().startsWith('+') ? phoneDigits(value.trim()) : ''
  return digits ? `https://wa.me/${digits}` : null
}
export const mapsHref = (address: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`

export type ContactProblem = 'email' | 'instagram' | 'phone' | 'whatsapp'
// What an admin has to fix before the texts of one language can be saved; values are checked as the page will use them.
export function contactProblem(texts: Record<string, string>): ContactProblem | null {
  const value = (key: string) => (texts[key] ?? '').trim()
  if (!isContactEmail(value('contact.email'))) return 'email'
  if (!isInstagramProfileUrl(value('contact.instagramUrl'))) return 'instagram'
  if (value('contact.phone') && !phoneHref(value('contact.phone'))) return 'phone'
  if (value('contact.whatsapp') && !whatsappHref(value('contact.whatsapp'))) return 'whatsapp'
  return null
}
