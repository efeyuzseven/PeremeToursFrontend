import { RotateCcw, SendHorizontal, X } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import kociImage from '../assets/koci.webp'
import { apiBaseUrl } from '../lib/api'
import './chat-panel.css'

type Language = 'tr' | 'en'
type ChatMessage = { id: string; role: 'user' | 'assistant'; text: string; error?: boolean }
type ChatReply = { executionId?: string; status?: string; sessionId?: string | null; retryAfterSeconds?: number; answer?: string | null }

const sessionStorageKey = 'pereme-chat-session'
// An answer usually takes a few seconds; after two minutes the wait is given up.
const answerDeadlineMs = 120_000
const maximumQueryLength = 2000

const copy = {
  tr: { title: 'Koçi Yapay Zekâ Asistanı', label: 'Koçi dijital asistan', online: 'Çevrimiçi', reset: 'Yeni konuşma başlat', close: 'Sohbeti kapat',
    greeting: 'Merhaba, ben Koçi! Pereme Tours turları, sefer saatleri, fiyatlar ve merak ettikleriniz için yardımcı olabilirim.',
    preparing: 'Yanıt hazırlanıyor', placeholder: 'Mesajınızı yazın…', message: 'Mesajınız', send: 'Mesajı gönder', link: 'Buradan',
    disclaimer: 'Yanıtlar yapay zekâ tarafından hazırlanır. Ödeme öncesi bilgileri kontrol edin.',
    busy: 'Şu anda çok fazla istek var. Lütfen kısa bir süre sonra tekrar deneyin.', failed: 'Şu anda yanıt veremiyorum. Lütfen biraz sonra tekrar deneyin.' },
  en: { title: 'Koçi AI Assistant', label: 'Koçi digital assistant', online: 'Online', reset: 'Start a new conversation', close: 'Close chat',
    greeting: 'Hello, I’m Koçi! I can help with Pereme Tours cruises, departure times, prices and your questions.',
    preparing: 'Preparing a response', placeholder: 'Type your message…', message: 'Your message', send: 'Send message', link: 'Open',
    disclaimer: 'Responses are AI-generated. Check the details before payment.',
    busy: 'There are too many requests right now. Please try again shortly.', failed: 'I cannot respond right now. Please try again in a moment.' },
}

class ChatRequestError extends Error {
  constructor(public readonly status: number) { super(`Chat request failed with status ${status}`) }
}

const createId = () => typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`
function saveSessionId(value: string) {
  try { sessionStorage.setItem(sessionStorageKey, value) } catch { /* The conversation still works without browser storage. */ }
}
// One conversation per browser tab: the agent remembers earlier questions of the same session.
function getSessionId() {
  try {
    const existing = sessionStorage.getItem(sessionStorageKey)
    if (existing) return existing
  } catch { /* Falls through to a new id. */ }
  const created = createId()
  saveSessionId(created)
  return created
}

async function chatRequest(path: string, signal: AbortSignal, body?: unknown): Promise<ChatReply> {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    method: body === undefined ? 'GET' : 'POST', cache: 'no-store', signal,
    headers: body === undefined ? undefined : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!response.ok) throw new ChatRequestError(response.status)
  return await response.json().catch(() => ({})) as ChatReply
}
const waitSeconds = (value: number | undefined) => typeof value === 'number' && value >= 1 && value <= 10 ? Math.ceil(value) : 2
function abortableDelay(milliseconds: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) { reject(new DOMException('Aborted', 'AbortError')); return }
    const onAbort = () => { window.clearTimeout(timer); reject(new DOMException('Aborted', 'AbortError')) }
    const timer = window.setTimeout(() => { signal.removeEventListener('abort', onAbort); resolve() }, milliseconds)
    signal.addEventListener('abort', onAbort, { once: true })
  })
}
// The question starts a run on the agent and returns at once; the answer is collected by asking for the run's
// state every few seconds, so no single request stays open while the AI works.
async function askAgent(query: string, signal: AbortSignal) {
  const started = await chatRequest('/api/v1/chat/query', signal, { query, sessionId: getSessionId() })
  if (started.sessionId) saveSessionId(started.sessionId)
  if (!started.executionId || (started.status !== 'queued' && started.status !== 'running')) throw new ChatRequestError(502)
  const deadline = Date.now() + answerDeadlineMs
  let delay = waitSeconds(started.retryAfterSeconds)
  while (Date.now() < deadline) {
    await abortableDelay(delay * 1000, signal)
    const state = await chatRequest(`/api/v1/chat/query/${encodeURIComponent(started.executionId)}`, signal)
    if (state.status === 'completed' && state.answer) {
      if (state.sessionId) saveSessionId(state.sessionId)
      return state.answer
    }
    if (state.status !== 'queued' && state.status !== 'running') throw new ChatRequestError(502)
    delay = waitSeconds(state.retryAfterSeconds)
  }
  throw new ChatRequestError(504)
}

// Answers arrive as light Markdown. Only lists, bold text and links are understood, and everything is built as
// React nodes: no HTML from the answer is ever inserted into the page.
function safeHttpUrl(value: string) {
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : null
  } catch { return null }
}
const stripMarkers = (text: string) => text.replace(/\*\*|__/g, '')
function renderInline(text: string, linkLabel: string, keyPrefix: string): ReactNode {
  const pattern = /\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<]+)|\*\*([^*\n]+)\*\*|__([^_\n]+)__/gi
  const parts: ReactNode[] = []
  let cursor = 0
  let match: RegExpExecArray | null
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > cursor) parts.push(stripMarkers(text.slice(cursor, match.index)))
    const [whole, label, labelledUrl, bareUrl, starred, underscored] = match
    const bold = starred ?? underscored
    if (bold) parts.push(<strong key={`${keyPrefix}-b${match.index}`}>{renderInline(bold, linkLabel, `${keyPrefix}-b${match.index}`)}</strong>)
    else {
      // A bare address often ends the sentence: the closing punctuation is not part of the link.
      const url = bareUrl ? bareUrl.replace(/[.,!?;:)\]}]+$/, '') : labelledUrl
      const href = safeHttpUrl(url)
      if (href) {
        parts.push(<a className="koci-chat-link" key={`${keyPrefix}-a${match.index}`} href={href} target="_blank" rel="noopener noreferrer" title={url}>{label ? stripMarkers(label) : linkLabel}</a>)
        if (bareUrl && bareUrl.length > url.length) parts.push(bareUrl.slice(url.length))
      } else parts.push(stripMarkers(whole))
    }
    cursor = match.index + whole.length
  }
  if (cursor < text.length) parts.push(stripMarkers(text.slice(cursor)))
  return parts
}
function renderAnswer(text: string, linkLabel: string): ReactNode {
  const blocks: ReactNode[] = []
  let items: ReactNode[] = []
  let listType: 'ol' | 'ul' | null = null
  const flushList = () => {
    if (!items.length || !listType) return
    blocks.push(listType === 'ol' ? <ol key={`l${blocks.length}`}>{items}</ol> : <ul key={`l${blocks.length}`}>{items}</ul>)
    items = []; listType = null
  }
  text.replace(/\r\n?/g, '\n').split('\n').forEach((line, index) => {
    const ordered = /^\s*(\d+)[.)]\s+(.+)$/.exec(line)
    const unordered = /^\s*[-*•]\s+(.+)$/.exec(line)
    const nextType = ordered ? 'ol' : unordered ? 'ul' : null
    if (nextType) {
      if (listType && listType !== nextType) flushList()
      listType = nextType
      items.push(<li key={`i${index}`} value={ordered ? Number(ordered[1]) : undefined}>{renderInline(ordered?.[2] ?? unordered?.[1] ?? '', linkLabel, `i${index}`)}</li>)
      return
    }
    flushList()
    const heading = /^\s*#{1,6}\s+(.+)$/.exec(line)
    const content = (heading?.[1] ?? line).trim()
    if (!content) return
    blocks.push(<p key={`p${index}`}>{heading ? <strong>{renderInline(content, linkLabel, `p${index}`)}</strong> : renderInline(content, linkLabel, `p${index}`)}</p>)
  })
  flushList()
  return <div className="koci-chat-answer">{blocks}</div>
}

const Avatar = ({ className }: { className: string }) => <span className={`koci-avatar ${className}`} aria-hidden="true"><img src={kociImage} alt="" /></span>

// The chat window. It stays mounted while closed, so the conversation and an answer on its way are kept.
export default function ChatPanel({ language, open, onClose }: { language: Language; open: boolean; onClose: () => void }) {
  const c = copy[language]
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLTextAreaElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const request = useRef<AbortController | null>(null)

  useEffect(() => () => request.current?.abort(), [])
  useEffect(() => {
    if (!open) return
    // On phones focusing the field would open the keyboard over the greeting.
    if (window.matchMedia('(pointer: fine)').matches) input.current?.focus()
    const onEscape = (event: globalThis.KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    document.addEventListener('keydown', onEscape)
    return () => document.removeEventListener('keydown', onEscape)
  }, [open, onClose])
  useEffect(() => {
    if (open) list.current?.scrollTo({ top: list.current.scrollHeight, behavior: 'smooth' })
  }, [messages, busy, open])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const query = draft.trim()
    if (!query || busy) return
    setMessages(current => [...current.slice(-39), { id: createId(), role: 'user', text: query }])
    setDraft('')
    setBusy(true)
    const controller = new AbortController()
    request.current = controller
    try {
      const answer = await askAgent(query, controller.signal)
      setMessages(current => [...current, { id: createId(), role: 'assistant', text: answer }])
    } catch (error) {
      if (controller.signal.aborted) return
      const limited = error instanceof ChatRequestError && error.status === 429
      setMessages(current => [...current, { id: createId(), role: 'assistant', error: true, text: limited ? c.busy : c.failed }])
    } finally {
      if (request.current === controller) { request.current = null; setBusy(false) }
    }
  }
  function resetConversation() {
    request.current?.abort()
    request.current = null
    setBusy(false)
    setMessages([])
    setDraft('')
    saveSessionId(createId())
    input.current?.focus()
  }
  function onInputKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.form?.requestSubmit() }
  }

  return <section className="koci-chat" id="koci-chat-panel" role="dialog" aria-modal="false" aria-label={c.label} hidden={!open}>
    <header className="koci-chat__header">
      <Avatar className="koci-chat__mark" />
      <div><strong>{c.title}</strong><span><i />{c.online}</span></div>
      <button type="button" onClick={resetConversation} title={c.reset} aria-label={c.reset}><RotateCcw size={16} /></button>
      <button type="button" onClick={onClose} title={c.close} aria-label={c.close}><X size={19} /></button>
    </header>
    <div className="koci-chat__messages" ref={list} aria-live="polite">
      <article className="koci-chat__message is-assistant"><Avatar className="koci-chat__avatar" /><div className="koci-chat__bubble">{c.greeting}</div></article>
      {messages.map(message => <article className={`koci-chat__message is-${message.role}${message.error ? ' is-error' : ''}`} key={message.id}>
        {message.role === 'assistant' && <Avatar className="koci-chat__avatar" />}
        <div className="koci-chat__bubble">{message.role === 'assistant' && !message.error ? renderAnswer(message.text, c.link) : message.text}</div>
      </article>)}
      {busy && <article className="koci-chat__message is-assistant" aria-label={c.preparing}><Avatar className="koci-chat__avatar" /><div className="koci-chat__bubble koci-chat__typing"><i /><i /><i /></div></article>}
    </div>
    <form className="koci-chat__composer" onSubmit={submit}>
      {/* The field stays usable while an answer is on its way, so the next question can be typed meanwhile. */}
      <textarea ref={input} value={draft} onChange={event => setDraft(event.target.value)} onKeyDown={onInputKeyDown} maxLength={maximumQueryLength} rows={1}
        placeholder={c.placeholder} aria-label={c.message} />
      <button type="submit" disabled={busy || !draft.trim()} aria-label={c.send}><SendHorizontal size={19} /></button>
    </form>
    <p className="koci-chat__disclaimer">{c.disclaimer}</p>
  </section>
}
