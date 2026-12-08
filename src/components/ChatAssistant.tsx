import { ChevronDown } from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import kociFigure from '../assets/koci-figure.webp'
import kociFace from '../assets/koci.webp'
import { apiBaseUrl } from '../lib/api'
import './chat-assistant.css'

// The chat window itself (messages, sending, waiting for the answer) is only downloaded when it is first opened.
const ChatPanel = lazy(() => import('./ChatPanel'))

type Language = 'tr' | 'en'
const collapsedStorageKey = 'pereme-koci-collapsed'
// Koçi's greeting is typed out syllable by syllable when the pointer or keyboard focus is on the figure.
const copy = {
  tr: { open: 'Koçi yapay zekâ asistanını aç', hide: 'Koçi ve yardım düğmelerini gizle', hideTitle: 'Gizle', show: 'Koçi ve yardım düğmelerini göster', showTitle: 'Koçi’yi göster',
    lines: [['Ben ', 'Ko', 'çi!'], ['Ya', 'pay ', 'Ze', 'kâ ', 'A', 'sis', 'ta', 'nı', 'nız'], ['Si', 'ze ', 'na', 'sıl ', 'yar', 'dım', 'cı ', 'o', 'la', 'bi', 'li', 'rim?']] },
  en: { open: 'Open the Koçi AI assistant', hide: 'Hide Koçi and the help buttons', hideTitle: 'Hide', show: 'Show Koçi and the help buttons', showTitle: 'Show Koçi',
    lines: [['I’m ', 'Ko', 'çi!'], ['Your ', 'AI ', 'As', 'sis', 'tant'], ['How ', 'can ', 'I ', 'help ', 'you?']] },
}

// The server says whether the AI agent is set up; asked once per visit. Without it Koçi is not shown.
let availability: Promise<boolean> | null = null
function chatAvailable() {
  availability ??= fetch(`${apiBaseUrl}/api/v1/chat/status`)
    .then(response => response.ok ? response.json() as Promise<{ enabled?: boolean }> : null)
    .then(status => status?.enabled === true)
    .catch(() => false)
  return availability
}
function readCollapsed() {
  try { return localStorage.getItem(collapsedStorageKey) === '1' } catch { return false }
}

// Koçi, the AI assistant: the figure stands beside the support ship and opens the chat window. A small arrow
// tucks Koçi and the ship away into a round button, and the choice is remembered on this device.
// hidden: another dialog or menu is open, so Koçi and the window step aside (the conversation is kept).
export default function ChatAssistant({ language, hidden }: { language: Language; hidden: boolean }) {
  const [enabled, setEnabled] = useState(false)
  const [open, setOpen] = useState(false)
  const [opened, setOpened] = useState(false)
  const [collapsed, setCollapsedState] = useState(readCollapsed)
  const [greeting, setGreeting] = useState(false)
  const [typed, setTyped] = useState(0)
  const c = copy[language]
  const total = c.lines.reduce((sum, line) => sum + line.length, 0)
  const close = useCallback(() => setOpen(false), [])

  useEffect(() => {
    let active = true
    void chatAvailable().then(value => { if (active) setEnabled(value) })
    return () => { active = false }
  }, [])
  // The ship belongs to another component; a marker on the page hides it while Koçi is tucked away.
  useEffect(() => {
    document.documentElement.toggleAttribute('data-koci-collapsed', enabled && collapsed)
    return () => document.documentElement.removeAttribute('data-koci-collapsed')
  }, [enabled, collapsed])
  useEffect(() => {
    if (!greeting) return
    const timer = window.setInterval(() => setTyped(current => Math.min(total, current + 1)), 105)
    return () => window.clearInterval(timer)
  }, [greeting, total])

  const setCollapsed = (value: boolean) => {
    setCollapsedState(value)
    setGreeting(false)
    try { localStorage.setItem(collapsedStorageKey, value ? '1' : '0') } catch { /* The choice then lasts for this visit only. */ }
  }
  const startGreeting = () => {
    // With animations switched off the greeting is shown at once.
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.hasAttribute('data-pereme-a11y-pausemotion')
    setTyped(still ? total : 0)
    setGreeting(true)
  }
  const stopGreeting = () => { setGreeting(false); setTyped(0) }
  const lineText = (index: number) => {
    const before = c.lines.slice(0, index).reduce((sum, line) => sum + line.length, 0)
    const shown = Math.max(0, Math.min(c.lines[index].length, typed - before))
    return { text: c.lines[index].slice(0, shown).join(''), typing: greeting && typed >= before && typed < before + c.lines[index].length }
  }
  const line = (index: number) => {
    const { text, typing } = lineText(index)
    return <span className={`koci-figure__text${typing ? ' is-typing' : ''}`}>{text}</span>
  }

  if (!enabled) return null
  return <>
    {!open && !hidden && (collapsed
      ? <button className="koci-restore" type="button" aria-label={c.show} title={c.showTitle} onClick={() => setCollapsed(false)}>
        <span className="koci-avatar"><img src={kociFace} alt="" width="54" height="54" /></span>
      </button>
      : <>
        <button className="koci-collapse" type="button" aria-label={c.hide} title={c.hideTitle} onClick={() => setCollapsed(true)}><ChevronDown size={15} aria-hidden="true" /></button>
        <button className={`koci-figure${greeting ? ' is-greeting' : ''}`} type="button" aria-label={c.open} aria-haspopup="dialog" aria-controls="koci-chat-panel"
          onClick={() => { stopGreeting(); setOpened(true); setOpen(true) }} onMouseEnter={startGreeting} onMouseLeave={stopGreeting} onFocus={startGreeting} onBlur={stopGreeting}>
          <span className="koci-figure__copy" aria-hidden="true">
            <strong data-copy={c.lines[0].join('')}>{line(0)}</strong>
            <span data-copy={c.lines[1].join('')}>{line(1)}</span>
            <em data-copy={c.lines[2].join('')}>{line(2)}</em>
          </span>
          <img src={kociFigure} alt="" width="105" height="150" />
        </button>
      </>)}
    {opened && <Suspense fallback={null}><ChatPanel language={language} open={open && !hidden} onClose={close} /></Suspense>}
  </>
}
