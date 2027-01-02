import { useEffect, useState } from "react"
import { CircleAlert, CircleCheck, ExternalLink, Loader2, MessageCircle } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/Shadcn-Components/ui/button"
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/Shadcn-Components/ui/dialog"
import { Input } from "@/Shadcn-Components/ui/input"
import { Label } from "@/Shadcn-Components/ui/label"
import { sensitiveFetch, SENSITIVE_NOT_DONE } from "@/admin/sensitive"
import { API_URL } from "@/lib/api"
import { authFetch } from "@/lib/auth"
import { HttpError } from "@/lib/httpErrors"
import { chatLink, formatWhatsapp, maskPhone, parseStoreContact } from "@/lib/whatsapp"

const STORE_CONTACT_URL = `${API_URL}/api/admin/store-contact`

interface Contact {
  whatsapp: string
  /** Quando o número atual passou no teste; `null` = nunca testado pelo painel. */
  confirmedAt: string | null
  /** Teste em andamento: continua aqui se o celular recarregar o painel ao voltar do WhatsApp. */
  test: { whatsapp: string; code: string; expiresAt: string } | null
  version: number | null
}

const day = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })

/** Com o DDI colado junto (+55...), tira-o antes da máscara, que só tem lugar para DDD e número. */
const typedPhone = (raw: string) => {
  const digits = raw.replace(/\D/g, "")
  return maskPhone(digits.length > 11 && digits.startsWith("55") ? digits.slice(2) : digits)
}

/** Botão "WhatsApp" e a janela que testa e troca o número da loja. */
export function StoreWhatsappDialog() {
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
          WhatsApp
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>WhatsApp da loja</DialogTitle>
          <DialogDescription>Recebe os pedidos e as dúvidas dos clientes. Um número novo só passa a valer depois do teste.</DialogDescription>
        </DialogHeader>
        {/* montado só com a janela aberta: cada abertura lê o número atual */}
        <StoreWhatsapp onClose={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  )
}

function StoreWhatsapp({ onClose }: { onClose: () => void }) {
  const [contact, setContact] = useState<Contact | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [loadFailed, setLoadFailed] = useState(false)
  const [phone, setPhone] = useState("")
  const [code, setCode] = useState("")
  /** Quer testar outro número, com um teste ainda aberto. */
  const [choosing, setChoosing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [fieldError, setFieldError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    void (async () => {
      try {
        const res = await authFetch(STORE_CONTACT_URL, { signal: controller.signal })
        if (!res.ok) throw new HttpError(res.status)
        const body = (await res.json()) as Contact
        const number = parseStoreContact(body)
        if (!number) throw new Error("Resposta inesperada do WhatsApp da loja")
        if (controller.signal.aborted) return
        setContact(body)
        setPhone(formatWhatsapp(body.test?.whatsapp ?? number))
      } catch {
        if (!controller.signal.aborted) setLoadFailed(true)
      }
    })()
    return () => controller.abort()
  }, [attempt])

  const reload = () => { setContact(null); setLoadFailed(false); setCode(""); setChoosing(false); setAttempt((n) => n + 1) }

  /** Envia uma alteração; devolve o novo estado, ou `null` se não deu certo (o motivo já fica na tela). */
  const send = async (url: string, body: object): Promise<Contact | null> => {
    if (!contact || busy) return null
    setBusy(true)
    setProblem(null)
    setFieldError(null)
    try {
      const res = await sensitiveFetch(url, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, version: contact.version }),
      })
      if (res.ok) return (await res.json()) as Contact
      const refused = (await res.json().catch(() => null)) as { code?: string; fields?: { message: string }[] } | null
      if (res.status === 409) {
        setProblem(refused?.code === "whatsapp_test_expired"
          ? "O teste venceu. Comece de novo."
          : "O WhatsApp da loja foi alterado em outro lugar. Os dados atuais foram carregados.")
        reload()
      } else if (refused?.code === "reauth_required") setProblem(SENSITIVE_NOT_DONE)
      else if (Array.isArray(refused?.fields) && refused.fields[0]) setFieldError(refused.fields[0].message)
      else setProblem("Não foi possível concluir. Tente novamente.")
    } catch {
      setProblem("Não conseguimos confirmar com o servidor. Os dados atuais foram carregados: confira antes de repetir.")
      reload()
    } finally {
      setBusy(false)
    }
    return null
  }

  const startTest = async (e: React.FormEvent) => {
    e.preventDefault()
    const next = await send(`${STORE_CONTACT_URL}/test`, { whatsapp: phone })
    if (!next) return
    setContact(next)
    setCode("")
    setChoosing(false)
  }

  const confirm = async (e: React.FormEvent) => {
    e.preventDefault()
    const next = await send(STORE_CONTACT_URL, { code })
    if (!next) return
    toast.success(next.whatsapp === contact?.whatsapp
      ? "WhatsApp testado: está funcionando."
      : `A loja agora usa ${formatWhatsapp(next.whatsapp)}. A mudança aparece em até 1 minuto.`)
    onClose()
  }

  const alert = problem && <p role="alert" className="text-sm text-destructive">{problem}</p>
  const error = fieldError && <p id="whatsapp-erro" role="alert" className="text-xs text-destructive">{fieldError}</p>

  if (loadFailed) return (
    <div className="space-y-3 py-4 text-center text-sm">
      {alert}
      <p>Não foi possível carregar o WhatsApp da loja.</p>
      <Button type="button" variant="outline" size="sm" onClick={reload}>Tentar de novo</Button>
    </div>
  )
  if (!contact) return (
    <div className="space-y-3">
      {alert}
      <p role="status" className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Carregando...
      </p>
    </div>
  )

  const test = choosing ? null : contact.test
  return (
    <div className="space-y-5">
      {alert}
      <div className="rounded-lg border border-border p-3">
        <p className="text-xs text-muted-foreground">Número atual</p>
        <p className="text-lg font-semibold">{formatWhatsapp(contact.whatsapp)}</p>
        <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
          {contact.confirmedAt
            ? <><CircleCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />Funcionando no último teste, em {day(contact.confirmedAt)}</>
            : <><CircleAlert className="h-3.5 w-3.5" aria-hidden="true" />Ainda não testado</>}
        </p>
      </div>

      {test ? (
        <form onSubmit={confirm} className="space-y-4">
          <p className="text-sm font-semibold">Testando {formatWhatsapp(test.whatsapp)}</p>
          <ol className="list-decimal space-y-3 pl-5 text-sm">
            <li>
              Abra o WhatsApp e envie a mensagem que já vem escrita.
              <Button asChild variant="outline" size="sm" className="mt-2 flex w-fit gap-2">
                <a
                  href={chatLink(test.whatsapp, `Teste do WhatsApp da loja Fausto Importados. Código: ${test.code}`)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />Abrir o WhatsApp
                </a>
              </Button>
              <span className="mt-2 block text-xs text-muted-foreground">Se o WhatsApp disser que o número não existe, ele não funciona: teste outro.</span>
            </li>
            <li>Veja no aparelho desse número se a mensagem chegou.</li>
            <li>Digite aqui o código que chegou.</li>
          </ol>
          <div className="space-y-1.5">
            <Label htmlFor="whatsapp-codigo">Código</Label>
            <Input
              id="whatsapp-codigo"
              inputMode="numeric"
              autoComplete="off"
              maxLength={6}
              placeholder="6 números"
              value={code}
              aria-invalid={!!fieldError}
              aria-describedby={fieldError ? "whatsapp-erro" : undefined}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            />
            {error}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={() => { setChoosing(true); setFieldError(null); setProblem(null) }}>Testar outro número</Button>
            <Button type="submit" disabled={code.length !== 6 || busy}>{busy ? "Confirmando..." : "Confirmar"}</Button>
          </DialogFooter>
        </form>
      ) : (
        <form onSubmit={startTest} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="whatsapp-numero">Número para testar</Label>
            <Input
              id="whatsapp-numero"
              type="tel"
              inputMode="numeric"
              autoComplete="off"
              placeholder="(85) 99999-9999"
              value={phone}
              aria-invalid={!!fieldError}
              aria-describedby={fieldError ? "whatsapp-erro" : undefined}
              onChange={(e) => setPhone(typedPhone(e.target.value))}
            />
            {error}
            <p className="text-xs text-muted-foreground">Deixe o atual para conferir se ele funciona, ou digite outro para trocar.</p>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={phone.replace(/\D/g, "").length < 10 || busy}>{busy ? "Preparando..." : "Testar"}</Button>
          </DialogFooter>
        </form>
      )}
    </div>
  )
}
