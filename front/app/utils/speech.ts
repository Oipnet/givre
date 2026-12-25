/**
 * Pourquoi l'écoute n'a rien donné :
 * - `unsupported` : ce navigateur ne reconnaît pas la voix, ou pas ici ;
 * - `insecure` : l'adresse n'est pas en https ;
 * - `refused` : l'accès au micro est refusé ;
 * - `offline` : la reconnaissance passe par le réseau, et il manque ;
 * - `silent` : rien n'a été entendu ;
 * - `broken` : le micro ne s'ouvre pas.
 */
export type SpeechFailure = 'unsupported' | 'insecure' | 'refused' | 'offline' | 'silent' | 'broken'

/** La partie de la Web Speech API qui sert ici. TypeScript ne la décrit pas : elle n'est pas partout. */
interface Recognition {
  lang: string
  interimResults: boolean
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

const ERRORS: Record<string, SpeechFailure> = {
  'not-allowed': 'refused',
  // Réponse de l'iPhone dans une appli installée.
  'service-not-allowed': 'unsupported',
  'language-not-supported': 'unsupported',
  'network': 'offline',
  'no-speech': 'silent',
}

/** Après « J'ai fini », Safari oublie parfois de dire que l'écoute est terminée. */
const END_TIMEOUT = 1_500

function findRecognition() {
  const { SpeechRecognition, webkitSpeechRecognition } = window as { SpeechRecognition?: new () => Recognition, webkitSpeechRecognition?: new () => Recognition }
  return SpeechRecognition ?? webkitSpeechRecognition
}

/** Vrai si le bouton du micro peut servir ici. L'accès peut encore être refusé. */
export const canListen = () => window.isSecureContext && findRecognition() !== undefined

/**
 * Écoute une phrase en français. `onText` la donne au fur et à mesure.
 * `onEnd` vient une seule fois, quand la personne se tait ou après `finish()`, avec tout ce qui a été entendu.
 * `failure` n'y est que si rien n'a été entendu. Après `cancel()`, il ne vient pas.
 */
export function listen({ onText, onEnd }: { onText: (text: string) => void, onEnd: (text: string, failure?: SpeechFailure) => void }) {
  let text = ''
  let failure: SpeechFailure = 'silent'
  let ended = false

  function end() {
    if (ended) return
    ended = true
    recognition?.abort()
    if (text) onEnd(text)
    else onEnd('', failure)
  }

  const Recognition = findRecognition()
  const recognition = window.isSecureContext && Recognition ? new Recognition() : undefined
  if (recognition) {
    recognition.lang = 'fr-FR'
    recognition.interimResults = true
    recognition.onresult = ({ results }) => {
      if (ended) return
      text = Array.from(results, alternatives => alternatives[0]?.transcript.trim()).filter(Boolean).join(' ')
      onText(text)
    }
    recognition.onerror = ({ error }) => {
      failure = ERRORS[error] ?? 'broken'
    }
    recognition.onend = end
    recognition.start()
  }
  else {
    failure = window.isSecureContext ? 'unsupported' : 'insecure'
    queueMicrotask(end)
  }

  return {
    finish() {
      recognition?.stop()
      setTimeout(end, END_TIMEOUT)
    },
    cancel() {
      ended = true
      recognition?.abort()
    },
  }
}
