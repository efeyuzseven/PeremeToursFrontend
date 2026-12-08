import { Camera, ExternalLink, LayoutTemplate, Mail, MapPin, MessageSquareText, Phone, Save } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useOutletContext } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { homepageTextFields, normalizeHomepage, type HomepageContentDocument } from '../content/homepage'
import { ApiError, apiRequest } from '../lib/api'
import { contactKeys, contactProblem } from '../lib/contact'
import { setPageMetadata } from '../lib/site'
import type { AdminLanguage } from './AdminLayout'

const copy = {
  tr: { title: 'İletişim Sayfası', subtitle: 'İletişim sayfasındaki yazıları ve iletişim bilgilerini yönetin. TR / EN içerikleri birlikte kaydedilir.',
    hint: 'Her dilin bilgileri ayrıdır: e-posta, telefon gibi bilgileri hem Türkçe hem İngilizce sekmesinde girin.',
    hero: 'Üst başlık alanı', email: 'E-posta kartı', instagram: 'Instagram kartı', phone: 'Telefon kartı', whatsapp: 'WhatsApp kartı', address: 'Adres kartı', form: 'Form bölümü',
    optional: 'İsteğe bağlı. Boş bırakılırsa bu kart sayfada görünmez.', phoneHelp: 'Örnek: +90 212 000 00 00', whatsappHelp: 'Ülke koduyla yazın. Örnek: +90 532 000 00 00',
    addressHelp: 'Karta tıklayan kişi adresi Google Haritalar’da açar.', instagramHelp: 'https://www.instagram.com/ ile başlayan profil bağlantısı. Kartta hesap adı (@...) gösterilir.',
    save: 'Değişiklikleri kaydet', saving: 'Kaydediliyor...', saved: 'İletişim sayfası kaydedildi.', error: 'İşlem tamamlanamadı. Lütfen tekrar deneyin.',
    dirty: 'Kaydedilmemiş değişiklikler var.', clean: 'İçerikler güncel.', preview: 'İletişim sayfasını aç', leave: 'Kaydedilmemiş değişiklikler var. Sayfadan ayrılmak istiyor musunuz?',
    problems: { email: 'geçerli bir e-posta adresi yazın.', instagram: 'Instagram bağlantısı https://www.instagram.com/hesapadi/ biçiminde olmalı.', phone: 'telefon numarası geçerli değil.', whatsapp: 'WhatsApp numarası ülke koduyla (+90 ...) yazılmalı.' },
    languages: { tr: 'Türkçe içerik', en: 'İngilizce içerik' } },
  en: { title: 'Contact Page', subtitle: 'Manage the texts and contact details of the contact page. TR / EN content is saved together.',
    hint: 'Each language has its own details: enter the email, phone and similar details on both the Turkish and the English tab.',
    hero: 'Hero section', email: 'Email card', instagram: 'Instagram card', phone: 'Phone card', whatsapp: 'WhatsApp card', address: 'Address card', form: 'Form section',
    optional: 'Optional. The card is not shown while this is empty.', phoneHelp: 'Example: +90 212 000 00 00', whatsappHelp: 'Include the country code. Example: +90 532 000 00 00',
    addressHelp: 'Clicking the card opens the address in Google Maps.', instagramHelp: 'A profile link starting with https://www.instagram.com/. The card shows the account name (@...).',
    save: 'Save changes', saving: 'Saving...', saved: 'Contact page saved.', error: 'Could not complete the request. Please try again.',
    dirty: 'You have unsaved changes.', clean: 'Content is up to date.', preview: 'Open contact page', leave: 'You have unsaved changes. Leave this page?',
    problems: { email: 'enter a valid email address.', instagram: 'the Instagram link must look like https://www.instagram.com/account/.', phone: 'the phone number is not valid.', whatsapp: 'the WhatsApp number must include the country code (+90 ...).' },
    languages: { tr: 'Turkish content', en: 'English content' } },
}

type Texts = Record<'tr' | 'en', Record<string, string>>
type SectionKey = 'hero' | 'email' | 'instagram' | 'phone' | 'whatsapp' | 'address' | 'form'
const sections: { key: SectionKey; icon: typeof Mail; fields: string[]; help?: 'instagramHelp' | 'phoneHelp' | 'whatsappHelp' | 'addressHelp'; optional?: boolean }[] = [
  { key: 'hero', icon: LayoutTemplate, fields: ['eyebrow', 'title', 'accent', 'description'] },
  { key: 'email', icon: Mail, fields: ['emailTitle', 'email', 'emailText'] },
  { key: 'instagram', icon: Camera, fields: ['socialTitle', 'instagramUrl', 'socialText'], help: 'instagramHelp' },
  { key: 'phone', icon: Phone, fields: ['phone', 'phoneText'], help: 'phoneHelp', optional: true },
  { key: 'whatsapp', icon: MessageSquareText, fields: ['whatsapp', 'whatsappText'], help: 'whatsappHelp', optional: true },
  { key: 'address', icon: MapPin, fields: ['address', 'addressText'], help: 'addressHelp', optional: true },
  { key: 'form', icon: LayoutTemplate, fields: ['formEyebrow', 'formTitle', 'hours', 'hoursText'] },
]
const multiline = new Set(['description', 'address', 'hoursText'])
const shortFields: Record<string, number> = { email: 200, instagramUrl: 200, phone: 40, whatsapp: 40, address: 300 }
const labels = Object.fromEntries(homepageTextFields.filter(field => field[0] === 'contact').map(field => [field[1], { tr: field[2], en: field[3] }]))

// Only the contact page's own texts; everything else in the homepage document is left to its own screens.
const contactTexts = (document: HomepageContentDocument): Texts => {
  const pick = (language: 'tr' | 'en') => Object.fromEntries(contactKeys.map(key => [key, document[language].texts![key]]))
  return { tr: pick('tr'), en: pick('en') }
}

export default function ContactContentPage() {
  const { language } = useOutletContext<{ language: AdminLanguage }>()
  const { session } = useAuth()
  const accessToken = session?.accessToken
  const [editLanguage, setEditLanguage] = useState<AdminLanguage>('tr')
  const [texts, setTexts] = useState<Texts | null>(null)
  const [savedSnapshot, setSavedSnapshot] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const busyRef = useRef(false)
  const c = copy[language]
  const dirty = texts !== null && JSON.stringify(texts) !== savedSnapshot

  useEffect(() => { setPageMetadata({ title: c.title, language, indexable: false }) }, [c.title, language])
  useEffect(() => {
    const controller = new AbortController()
    apiRequest<HomepageContentDocument>('/api/v1/admin/site-content/homepage', { token: accessToken, cache: 'no-store', signal: controller.signal })
      .then(result => { if (!controller.signal.aborted) { const draft = contactTexts(normalizeHomepage(result)); setTexts(draft); setSavedSnapshot(JSON.stringify(draft)) } })
      .catch(caught => { if (!controller.signal.aborted) setError(caught instanceof ApiError ? caught.message : '') })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [accessToken])
  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = '' }
    const linkGuard = (event: MouseEvent) => {
      const anchor = (event.target as Element).closest?.('a')
      if (anchor && anchor.target !== '_blank' && !window.confirm(c.leave)) { event.preventDefault(); event.stopPropagation() }
    }
    window.addEventListener('beforeunload', warn); document.addEventListener('click', linkGuard, true)
    return () => { window.removeEventListener('beforeunload', warn); document.removeEventListener('click', linkGuard, true) }
  }, [dirty, c.leave])

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (!texts || busyRef.current) return
    setError(''); setSuccess('')
    const trimmed: Texts = { tr: {}, en: {} }
    for (const item of ['tr', 'en'] as const) {
      for (const key of contactKeys) trimmed[item][key] = texts[item][key].trim()
      const problem = contactProblem(trimmed[item])
      if (problem) { setEditLanguage(item); setError(`${c.languages[item]}: ${c.problems[problem]}`); return }
    }
    busyRef.current = true; setSaving(true)
    try {
      // The latest document is read right before saving so changes made on the other admin screens meanwhile are kept.
      const latest = await apiRequest<HomepageContentDocument>('/api/v1/admin/site-content/homepage', { token: accessToken, cache: 'no-store' })
      const next = { ...latest, tr: { ...latest.tr, texts: { ...latest.tr.texts, ...trimmed.tr } }, en: { ...latest.en, texts: { ...latest.en.texts, ...trimmed.en } } }
      const updated = contactTexts(normalizeHomepage(await apiRequest<HomepageContentDocument>('/api/v1/admin/site-content/homepage', { method: 'PUT', token: accessToken, body: next })))
      setTexts(updated); setSavedSnapshot(JSON.stringify(updated)); setSuccess(c.saved)
    } catch (caught) { setError(caught instanceof ApiError ? caught.message : c.error) }
    finally { busyRef.current = false; setSaving(false) }
  }

  if (loading) return <div className="site-content-loading"><span className="button-spinner" /></div>
  if (!texts) return <div className="admin-alert" role="alert">{error || c.error}</div>
  const field = (name: string) => {
    const key = `contact.${name}`
    const label = labels[key][language]
    const props = { 'aria-label': label, name: key, value: texts[editLanguage][key], maxLength: shortFields[name] ?? 3000, onChange: (event: { target: { value: string } }) => {
      const value = event.target.value
      setTexts(current => current && { ...current, [editLanguage]: { ...current[editLanguage], [key]: value } }); setSuccess(''); setError('')
    } }
    return <label key={key} className={multiline.has(name) ? 'field-wide' : ''}>{label}{multiline.has(name) ? <textarea rows={2} {...props} /> : <input {...props} />}</label>
  }
  return <>
    <div className="admin-page-heading"><div><span>{language === 'tr' ? 'SİTE YÖNETİMİ' : 'WEBSITE MANAGEMENT'}</span><h1>{c.title}</h1><p>{c.subtitle}</p></div></div>
    <p className="homepage-editor-hint">{c.hint}</p>
    <div className="homepage-editor-status"><span>{dirty ? c.dirty : c.clean}</span><a href="/iletisim" target="_blank" rel="noopener noreferrer">{c.preview}<ExternalLink size={15} /></a></div>
    {error && <div className="admin-alert" role="alert">{error}</div>}{success && <div className="admin-alert site-content-success" role="status">{success}</div>}
    <div className="site-content-language-tabs">{(['tr', 'en'] as const).map(item => <button key={item} disabled={saving} className={editLanguage === item ? 'active' : ''} type="button" onClick={() => setEditLanguage(item)}>{item.toUpperCase()} <span>{item === 'tr' ? 'Türkçe içerik' : 'English content'}</span></button>)}</div>
    <form className="site-content-form" onSubmit={save} noValidate>
      <fieldset className="homepage-editor-fieldset" disabled={saving}>
        {sections.map(({ key, icon: Icon, fields, help, optional }) => <section key={key} data-contact-section={key}>
          <header><Icon /><div><h2>{c[key]}</h2>{(optional || help) && <p>{[optional && c.optional, help && c[help]].filter(Boolean).join(' ')}</p>}</div></header>
          <div className="site-content-fields">{fields.map(field)}</div>
        </section>)}
      </fieldset>
      <div className="site-content-save"><button className="admin-primary-button" disabled={saving || !dirty} type="submit"><Save />{saving ? c.saving : c.save}</button></div>
    </form>
  </>
}
