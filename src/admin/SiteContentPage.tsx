import { ArrowLeft, ArrowRight, Camera, ExternalLink, ImagePlus, LayoutTemplate, Save, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useOutletContext } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { homepageImages, homepageTextFields, normalizeHomepage, type HomepageContentDocument } from '../content/homepage'
import { ApiError, apiBaseUrl, apiRequest, apiUpload } from '../lib/api'
import { contactKeys } from '../lib/contact'
import { setPageMetadata } from '../lib/site'
import type { AdminLanguage } from './AdminLayout'

const copy = {
  tr: { title: 'Ana Sayfa', subtitle: 'Ana sayfanın görsellerini ve metinlerini yönetin. TR / EN taslakları birlikte kaydedilir.',
    hero: 'Ana giriş alanı', why: 'Neden Pereme?',
 stories: 'Hikâyeler & Fotoğraflar', final: 'Son rezervasyon çağrısı',
    booking: 'Kategori yazıları', marquee: 'Kayan bilgi şeridi', images: 'Kapak ve bölüm görselleri',
    lead: 'Ana başlık', accent: 'Vurgulu başlık', description: 'Açıklama', eyebrow: 'Üst etiket', reviews: 'Puan altı metni', titleLabel: 'Başlık', browse: 'Turları gör butonu', bookingLabel: 'Rezervasyon butonu',
    quote: 'Fotoğraf yoksa gösterilecek yorum', meta: 'Yorum bilgisi', pre: 'Üst metin', action: 'Buton metni',
    imageHelp: 'JPG, PNG veya WebP · En fazla 8 MB. Görseller iki dil için ortaktır. Yükledikten sonra içerikleri kaydedin. Tur kartı görselleri ayrıca Kart İçerikleri ekranındadır.',
    choose: 'Görsel yükle', reset: 'Varsayılanı kullan', focus: 'Görsel odak noktası', positions: ['Orta', 'Üst', 'Alt', 'Sol', 'Sağ'],
    photosHelp: 'En fazla 6 fotoğraf. Ana sayfada yan yana görünür; fotoğraf yoksa görsel kolajı ve misafir yorumu gösterilir. JPG, PNG veya WebP · En fazla 8 MB.', addPhoto: 'Fotoğraf ekle', moveLeft: 'Sola taşı', moveRight: 'Sağa taşı', removePhoto: 'Fotoğrafı kaldır',
    save: 'Tüm değişiklikleri kaydet', saving: 'Kaydediliyor...', saved: 'İki dildeki içerikler ve görseller kaydedildi.', error: 'İşlem tamamlanamadı. Lütfen tekrar deneyin.',
    dirty: 'Kaydedilmemiş değişiklikler var.', clean: 'İçerikler güncel.', preview: 'Ana sayfayı aç', hint: 'Tur sayfalarının kapak ve bölümleri: Tur Sayfaları. Satılan tur kartlarının yazı ve görselleri: Kart İçerikleri.',
    leave: 'Kaydedilmemiş değişiklikler var. Sayfadan ayrılmak istiyor musunuz?' },
  en: { title: 'Homepage', subtitle: 'Manage homepage images and text. TR / EN drafts are saved together.',
    hero: 'Hero section', why: 'Why Pereme?',
 stories: 'Stories & Photos', final: 'Final booking call',
    booking: 'Category labels', marquee: 'Scrolling information strip', images: 'Cover and section images',
    lead: 'Main heading', accent: 'Accent heading', description: 'Description', eyebrow: 'Eyebrow', reviews: 'Rating subtext', titleLabel: 'Title', browse: 'View tours button', bookingLabel: 'Booking button',
    quote: 'Fallback review when no photos are added', meta: 'Review details', pre: 'Top text', action: 'Button label',
    imageHelp: 'JPG, PNG or WebP · Up to 8 MB. Images are shared across languages. Save content after uploading. Tour card images are managed in Card Content.',
    choose: 'Upload image', reset: 'Use default', focus: 'Image focal point', positions: ['Centre', 'Top', 'Bottom', 'Left', 'Right'],
    photosHelp: 'Up to 6 photos, shown side by side on the homepage; without photos the image collage and guest review are shown. JPG, PNG or WebP · Up to 8 MB.', addPhoto: 'Add photo', moveLeft: 'Move left', moveRight: 'Move right', removePhoto: 'Remove photo',
    save: 'Save all changes', saving: 'Saving...', saved: 'Both language drafts and images saved.', error: 'Could not complete the request. Please try again.',
    dirty: 'You have unsaved changes.', clean: 'Content is up to date.', preview: 'Open homepage', hint: 'Tour page covers and sections: Tour Pages. Tour card copy and images: Card Content.',
    leave: 'You have unsaved changes. Leave this page?' },
}

type Section = 'hero' | 'tours' | 'why' | 'stories' | 'final'
// Texts that keep their saved value but are not offered for editing (search bar labels and the "all tours" filter).
const hiddenTextFields = new Set<string>(['booking.experience', 'booking.date', 'booking.guest', 'booking.search', 'categories.all'])
export default function SiteContentPage() {
  const { language } = useOutletContext<{ language: AdminLanguage }>()
  const { session } = useAuth()
  const accessToken = session?.accessToken
  const [editLanguage, setEditLanguage] = useState<AdminLanguage>('tr')
  const [content, setContent] = useState<HomepageContentDocument | null>(null)
  const [savedSnapshot, setSavedSnapshot] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const busyRef = useRef(false)
  const c = copy[language]
  const dirty = content !== null && JSON.stringify(content) !== savedSnapshot

  useEffect(() => { setPageMetadata({ title: c.title, language, indexable: false }) }, [c.title, language])
  useEffect(() => {
    const controller = new AbortController()
    apiRequest<HomepageContentDocument>('/api/v1/admin/site-content/homepage', { token: accessToken, cache: 'no-store', signal: controller.signal })
      .then(result => { if (!controller.signal.aborted) { const draft = normalizeHomepage(result); setContent(draft); setSavedSnapshot(JSON.stringify(draft)) } })
      .catch(caught => { if (!controller.signal.aborted) setError(caught instanceof ApiError ? caught.message : '') })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [accessToken])
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => { if (dirty) { event.preventDefault(); event.returnValue = '' } }
    const linkGuard = (event: MouseEvent) => {
      const anchor = (event.target as Element).closest?.('a')
      if (dirty && anchor && anchor.target !== '_blank' && !window.confirm(c.leave)) { event.preventDefault(); event.stopPropagation() }
    }
    window.addEventListener('beforeunload', warn); document.addEventListener('click', linkGuard, true)
    return () => { window.removeEventListener('beforeunload', warn); document.removeEventListener('click', linkGuard, true) }
  }, [dirty, c.leave])

  const change = (update: (current: HomepageContentDocument) => HomepageContentDocument) => {
    setContent(current => current ? update(current) : current); setSuccess('')
  }
  const textField = (section: Section, key: string, label: string, multiline = false) => {
    const value = content![editLanguage][section] as unknown as Record<string, string>
    const props = { 'aria-label': label, value: value[key], maxLength: 3000, onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const text = event.target.value
      change(current => ({ ...current, [editLanguage]: { ...current[editLanguage], [section]: { ...current[editLanguage][section], [key]: text } } }))
    } }
    return <label key={key} className={multiline ? 'field-wide' : ''}>{label}{multiline ? <textarea rows={3} {...props} /> : <input {...props} />}</label>
  }
  // Compact sections hold short one-line labels, so they use single-line inputs instead of text areas.
  const extraFields = (group: string, compact = false) => homepageTextFields.filter(field => field[0] === group && !hiddenTextFields.has(field[1])).map(field => {
    const label = field[language === 'tr' ? 2 : 3]
    const props = { 'aria-label': label, maxLength: field[1] === 'footer.email' ? 200 : 3000, value: content![editLanguage].texts![field[1]],
      onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => { const value = event.target.value; change(current => ({ ...current,
        [editLanguage]: { ...current[editLanguage], texts: { ...current[editLanguage].texts, [field[1]]: value } } })) } }
    return <label key={field[1]}>{label}{compact ? <input {...props} /> : <textarea rows={field[1].includes('tagline') || field[1] === 'story.note' ? 2 : 1} {...props} />}</label>
  })
  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (!content || busyRef.current) return
    busyRef.current = true; setSaving(true); setError(''); setSuccess('')
    try {
      // Announcements and the contact page are edited on their own pages; keep what is saved instead of this page's copy.
      const latest = await apiRequest<HomepageContentDocument>('/api/v1/admin/site-content/homepage', { token: session!.accessToken, cache: 'no-store' })
      const withSavedContact = (language: AdminLanguage) => ({ ...content[language], texts: { ...content[language].texts,
        ...Object.fromEntries(contactKeys.filter(key => latest[language].texts?.[key] !== undefined).map(key => [key, latest[language].texts![key]])) } })
      const next = { ...content, tr: withSavedContact('tr'), en: withSavedContact('en'), announcements: latest.announcements ?? [], instagramUrls: content.instagramUrls.map(url => url.trim()).filter(Boolean) }
      const updated = normalizeHomepage(await apiRequest<HomepageContentDocument>('/api/v1/admin/site-content/homepage', { method: 'PUT', token: session!.accessToken, body: next }))
      setContent(updated); setSavedSnapshot(JSON.stringify(updated)); setSuccess(c.saved)
    } catch (caught) { setError(caught instanceof ApiError ? caught.message : c.error) }
    finally { busyRef.current = false; setSaving(false) }
  }
  const upload = async (key: string, file?: File, apply?: (url: string) => void) => {
    if (!file || busyRef.current) return
    if (file.size <= 0 || file.size > 8 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setError(c.imageHelp); return }
    busyRef.current = true; setUploading(key); setError(''); setSuccess('')
    try {
      const data = new FormData(); data.append('file', file)
      const result = await apiUpload<{ url: string }>('/api/v1/admin/site-content/homepage/images', data, session!.accessToken)
      if (apply) apply(result.url)
      else change(current => ({ ...current, images: { ...current.images, [key]: result.url } }))
    } catch (caught) { setError(caught instanceof ApiError ? caught.message : c.error) }
    finally { busyRef.current = false; setUploading(null) }
  }
  if (loading) return <div className="site-content-loading"><span className="button-spinner" /></div>
  if (!content) return <div className="admin-alert" role="alert">{error || c.error}</div>
  const current = content[editLanguage]
  return <>
    <div className="admin-page-heading"><div><span>{language === 'tr' ? 'SİTE YÖNETİMİ' : 'WEBSITE MANAGEMENT'}</span><h1>{c.title}</h1><p>{c.subtitle}</p></div></div>
    <p className="homepage-editor-hint">{c.hint} <a href="/admin/tour-pages">{language === 'tr' ? 'Tur Sayfaları' : 'Tour Pages'}</a> · <a href="/admin/tour-contents">{language === 'tr' ? 'Kart İçerikleri' : 'Card Content'}</a></p>
    <div className="homepage-editor-status"><span>{dirty ? c.dirty : c.clean}</span><a href="/" target="_blank" rel="noopener noreferrer">{c.preview}<ExternalLink size={15} /></a></div>
    {error && <div className="admin-alert" role="alert">{error}</div>}{success && <div className="admin-alert site-content-success" role="status">{success}</div>}
    <div className="site-content-language-tabs">{(['tr', 'en'] as const).map(item => <button key={item} disabled={saving || !!uploading} className={editLanguage === item ? 'active' : ''} type="button" onClick={() => setEditLanguage(item)}>{item.toUpperCase()} <span>{item === 'tr' ? 'Türkçe içerik' : 'English content'}</span></button>)}</div>
    <form className="site-content-form" onSubmit={save}>
      <fieldset className="homepage-editor-fieldset" disabled={saving || !!uploading}>
        <section><header><ImagePlus /><div><h2>{c.images}</h2><p>{c.imageHelp}</p></div></header><div className="homepage-image-grid">{homepageImages.map(slot => {
          const url = content.images?.[slot.key] || slot.fallback
          return <article key={slot.key} data-image-slot={slot.key}><img src={url.startsWith('/api/') ? `${apiBaseUrl}${url}` : url} style={{ objectPosition: content.imagePositions?.[slot.key] ?? 'center' }} alt={slot[language]} />
            <strong>{slot[language]}</strong><label className="homepage-image-upload"><ImagePlus size={15} />{uploading === slot.key ? c.saving : c.choose}<input aria-label={`${slot[language]} · ${c.choose}`} type="file" accept="image/jpeg,image/png,image/webp" onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; void upload(slot.key, file) }} /></label>
            <button type="button" onClick={() => change(draft => ({ ...draft, images: { ...draft.images, [slot.key]: '' }, imagePositions: { ...draft.imagePositions, [slot.key]: 'center' } }))}>{c.reset}</button>
            <label>{c.focus}<select value={content.imagePositions?.[slot.key] ?? 'center'} onChange={event => { const value = event.target.value; change(draft => ({ ...draft, imagePositions: { ...draft.imagePositions, [slot.key]: value } })) }}>{['center', 'top', 'bottom', 'left', 'right'].map((position, index) => <option key={position} value={position}>{c.positions[index]}</option>)}</select></label>
          </article>
        })}</div></section>
        {(['hero', 'why', 'stories', 'final'] as const).map(section => <section key={section} data-content-section={section} className={section === 'final' ? 'site-content-section--compact' : undefined}><header>{section === 'stories' ? <Camera /> : <LayoutTemplate />}<div><h2>{c[section]}</h2></div></header>
          <div className="site-content-fields">
            {section !== 'hero' && section !== 'final' && textField(section, 'eyebrow', c.eyebrow)}
            {section !== 'final' && <>{textField(section, 'lead', c.lead)}{textField(section, 'accent', c.accent)}</>}
            {section !== 'why' && section !== 'final' && textField(section, 'description', c.description, true)}
            {section === 'why' && textField(section, 'reviews', c.reviews)}
            {section === 'stories' && <>{textField(section, 'quote', c.quote, true)}{textField(section, 'meta', c.meta)}</>}
            {section === 'final' && <>{textField(section, 'pre', c.pre)}{textField(section, 'title', c.titleLabel)}{textField(section, 'action', c.action)}</>}
            {extraFields(section)}
          </div>
          {section === 'why' && <div className="site-content-repeat-grid">{current.why.benefits.map((item, index) => <article key={index}><strong>{index + 1}</strong>{(['title', 'description'] as const).map(key => <label key={key}>{key === 'title' ? c.titleLabel : c.description}<textarea rows={key === 'description' ? 3 : 1} maxLength={3000} value={item[key]} onChange={event => { const value = event.target.value; change(draft => ({ ...draft, [editLanguage]: { ...draft[editLanguage], why: { ...draft[editLanguage].why, benefits: draft[editLanguage].why.benefits.map((entry, i) => i === index ? { ...entry, [key]: value } : entry) } } })) }} /></label>)}</article>)}</div>}
          {section === 'stories' && <div className="story-photo-editor"><p>{c.photosHelp}</p>
            <div>{(content.storyPhotos ?? []).map((url, index, photos) => <figure key={`${url}-${index}`}><img src={url.startsWith('/api/') ? `${apiBaseUrl}${url}` : url} alt="" />
              <div>
                <button type="button" aria-label={c.moveLeft} disabled={index === 0} onClick={() => change(draft => { const next = [...draft.storyPhotos!]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; return { ...draft, storyPhotos: next } })}><ArrowLeft size={15} /></button>
                <button type="button" aria-label={c.moveRight} disabled={index === photos.length - 1} onClick={() => change(draft => { const next = [...draft.storyPhotos!]; [next[index + 1], next[index]] = [next[index], next[index + 1]]; return { ...draft, storyPhotos: next } })}><ArrowRight size={15} /></button>
                <button type="button" aria-label={c.removePhoto} onClick={() => change(draft => ({ ...draft, storyPhotos: draft.storyPhotos!.filter((_, i) => i !== index) }))}><Trash2 size={15} /></button>
              </div>
            </figure>)}</div>
            {(content.storyPhotos?.length ?? 0) < 6 && <label className="homepage-image-upload"><ImagePlus size={15} />{uploading === 'story-photo' ? c.saving : c.addPhoto}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; void upload('story-photo', file, url => change(draft => ({ ...draft, storyPhotos: [...(draft.storyPhotos ?? []), url] }))) }} /></label>}
          </div>}
        </section>)}
        {/* Tour card buttons, the account button and the footer keep their saved texts but are not editable here. */}
        {(['booking', 'marquee'] as const).map(group => <section key={group} className="site-content-section--compact"><header><LayoutTemplate /><h2>{c[group]}</h2></header><div className="site-content-fields">{extraFields(group, true)}</div></section>)}
      </fieldset>
      <div className="site-content-save"><button className="admin-primary-button" disabled={saving || !!uploading || !dirty} type="submit"><Save />{saving ? c.saving : c.save}</button></div>
    </form>
  </>
}
