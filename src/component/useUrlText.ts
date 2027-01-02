import { useEffect, useEffectEvent, useState } from "react"

const TYPING_PAUSE_MS = 300

/**
 * Texto digitado que vai para o endereço depois de uma pausa. O campo mostra o rascunho, para nenhuma letra se perder
 * enquanto o endereço não muda, e acompanha o endereço quando ele muda por fora ("voltar", "Remover filtros").
 */
export function useUrlText(value: string, write: (text: string) => void) {
  const [draft, setDraft] = useState(value)
  const [lastValue, setLastValue] = useState(value)
  const [written, setWritten] = useState<string | null>(null)
  if (value !== lastValue) {
    setLastValue(value)
    // o que este campo escreveu já está no rascunho, que pode ter seguido adiante
    if (value !== written) {
      setDraft(value)
      setWritten(null)
    }
  }

  const commit = (text: string) => {
    if (text === value) return
    setWritten(text)
    write(text)
  }
  const commitAfterPause = useEffectEvent(commit)
  useEffect(() => {
    const timer = setTimeout(() => commitAfterPause(draft.trim()), TYPING_PAUSE_MS)
    return () => clearTimeout(timer)
  }, [draft])

  return {
    draft,
    setDraft,
    /** Escreve já, sem esperar a pausa (Enter, botão de limpar). */
    commitNow: (text = draft) => { setDraft(text); commit(text.trim()) },
  }
}
