import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import kociImage from '../assets/koci.webp'
import { apiBaseUrl } from '../lib/api'
import './chat-assistant.css'

// The chat window itself (messages, sending, waiting for the answer) is only downloaded when it is first opened.
const ChatPanel = lazy(() => import('./ChatPanel'))

type Language = 'tr' | 'en'
const copy = {
  tr: { open: 'Koçi yapay zekâ asistanını aç', hint: 'Yapay zekâ asistanı' },
  en: { open: 'Open the Koçi AI assistant', hint: 'AI assistant' },
}

// The server says whether the AI agent is set up; asked once per visit. Without it the button is not shown.
let availability: Promise<boolean> | null = null
function chatAvailable() {
  availability ??= fetch(`${apiBaseUrl}/api/v1/chat/status`)
    .then(response => response.ok ? response.json() as Promise<{ enabled?: boolean }> : null)
    .then(status => status?.enabled === true)
    .catch(() => false)
  return availability
}

// Koçi, the AI assistant: a round button above the support ship that opens the chat window.
// hidden: another dialog or menu is open, so the button and window step aside (the conversation is kept).
export default function ChatAssistant({ language, hidden }: { language: Language; hidden: boolean }) {
  const [enabled, setEnabled] = useState(false)
  const [open, setOpen] = useState(false)
  const [opened, setOpened] = useState(false)
  const c = copy[language]
  const close = useCallback(() => setOpen(false), [])

  useEffect(() => {
    let active = true
    void chatAvailable().then(value => { if (active) setEnabled(value) })
    return () => { active = false }
  }, [])

  if (!enabled) return null
  return <>
    {!open && !hidden && <button className="koci-launcher" type="button" aria-label={c.open} aria-haspopup="dialog" aria-controls="koci-chat-panel"
      onClick={() => { setOpened(true); setOpen(true) }}>
      <span className="koci-launcher__label" aria-hidden="true"><strong>Koçi</strong>{c.hint}</span>
      <span className="koci-avatar"><img src={kociImage} alt="" width="58" height="58" /></span>
    </button>}
    {opened && <Suspense fallback={null}><ChatPanel language={language} open={open && !hidden} onClose={close} /></Suspense>}
  </>
}
