import { ArrowRight, Camera, Clock3, Mail, MapPin, MessageCircle, MessageSquareText, Phone } from 'lucide-react'
import { useEffect } from 'react'
import PublicPageLayout, { type PublicLanguage } from './PublicPageLayout'
import { setPageMetadata } from '../lib/site'
import { contactDefaults, instagramHandle, isContactEmail, isInstagramProfileUrl, mapsHref, phoneHref, whatsappHref } from '../lib/contact'
import { useHomepageTextsWhenReady } from '../lib/navigation'
import ContactForm from '../components/ContactForm'

// Titles of the cards that only appear once the admin filled in their value.
const cardTitles = {
  tr: { phone: 'Telefon', whatsapp: 'WhatsApp', address: 'Adres' },
  en: { phone: 'Phone', whatsapp: 'WhatsApp', address: 'Address' },
}

function ContactContent({ language }: { language: PublicLanguage }) {
  // The texts are managed on the admin "İletişim Sayfası" screen; the built-in ones are used when none can be loaded.
  const { texts, ready } = useHomepageTextsWhenReady(language)
  const defaults = contactDefaults[language]
  const t = (key: string) => (texts?.[`contact.${key}`] ?? defaults[`contact.${key}`]).trim()
  const description = t('description')
  const email = isContactEmail(t('email')) ? t('email') : defaults['contact.email']
  const instagram = isInstagramProfileUrl(t('instagramUrl')) ? t('instagramUrl') : defaults['contact.instagramUrl']
  const phone = phoneHref(t('phone'))
  const whatsapp = whatsappHref(t('whatsapp'))
  const address = t('address')
  const cardCount = 2 + [phone, whatsapp, address].filter(Boolean).length
  // Saved texts replace the built-in ones a moment after the page opens; until then the texts stay invisible.
  const pending = ready ? undefined : ''

  useEffect(() => {
    setPageMetadata({ title: language === 'tr' ? 'İletişim' : 'Contact', description, language })
  }, [language, description])

  return <>
    <section className="info-hero contact-hero"><div className="info-hero__rings" /><div className="shell" data-contact-pending={pending}><span><MessageCircle /> {t('eyebrow')}</span><h1>{t('title')}<em>{t('accent')}</em></h1><p>{description}</p></div></section>
    <section className="contact-section"><div className="shell">
      <div className="contact-cards" data-count={cardCount} data-contact-pending={pending}>
        <a href={`mailto:${encodeURIComponent(email).replaceAll('%40', '@')}`}><span><Mail /></span><small>{t('emailTitle')}</small><strong>{email}</strong><p>{t('emailText')}</p><ArrowRight /></a>
        {phone && <a href={phone}><span><Phone /></span><small>{cardTitles[language].phone}</small><strong>{t('phone')}</strong><p>{t('phoneText')}</p><ArrowRight /></a>}
        {whatsapp && <a href={whatsapp} target="_blank" rel="noopener noreferrer"><span><MessageSquareText /></span><small>{cardTitles[language].whatsapp}</small><strong>{t('whatsapp')}</strong><p>{t('whatsappText')}</p><ArrowRight /></a>}
        <a href={instagram} target="_blank" rel="noopener noreferrer"><span><Camera /></span><small>{t('socialTitle')}</small><strong>{instagramHandle(instagram)}</strong><p>{t('socialText')}</p><ArrowRight /></a>
        {address && <a href={mapsHref(address)} target="_blank" rel="noopener noreferrer"><span><MapPin /></span><small>{cardTitles[language].address}</small><strong>{address}</strong><p>{t('addressText')}</p><ArrowRight /></a>}
      </div>
      <div className="contact-form-layout">
        <div className="contact-form-copy" data-contact-pending={pending}><span>{t('formEyebrow')}</span><h2>{t('formTitle')}</h2><div><Clock3 /><p><strong>{t('hours')}</strong>{t('hoursText')}</p></div></div>
        <ContactForm language={language} />
      </div>
    </div></section>
  </>
}

export default function ContactPage() {
  return <PublicPageLayout>{(language) => <ContactContent language={language} />}</PublicPageLayout>
}
