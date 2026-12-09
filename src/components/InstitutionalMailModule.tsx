import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AlertCircle,
  Inbox,
  LoaderCircle,
  Mail,
  Paperclip,
  RefreshCw,
  Reply,
  Send,
  X,
} from 'lucide-react';
import type { MailComposeDraft, WorkspaceRole } from '../types/academic';

interface InstitutionalMailModuleProps {
  workspace: WorkspaceRole;
  initialDraft: MailComposeDraft | null;
  onConsumeDraft: () => void;
}

interface MailboxStatus {
  oauthConfigured: boolean;
  connected: boolean;
  mailboxEmail: string;
}

interface MailMessageSummary {
  id: string;
  threadId: string;
  from: string;
  subject: string;
  date: string;
  snippet: string;
  unread: boolean;
}

interface MailMessageDetail extends MailMessageSummary {
  to: string;
  replyTo: string;
  body: string;
}

interface ComposeState {
  mode: 'send' | 'reply';
  to: string;
  subject: string;
  message: string;
  documentTitle: string;
  documentContent: string;
  replyMessageId: string;
  replyToLabel: string;
}

interface ApiError {
  error?: string;
}

function workspaceLabel(workspace: WorkspaceRole): string {
  if (workspace === 'control-studies') return 'Control de Estudios';
  if (workspace === 'secretariat') return 'Secretaría';
  if (workspace === 'coordination') return 'Coordinación';
  return 'Dirección';
}

function workspaceMailbox(workspace: WorkspaceRole): string {
  if (workspace === 'control-studies') return 'iacontroldeestudioiutirlag@gmail.com';
  if (workspace === 'secretariat') return 'iasecretariaiutirlag@gmail.com';
  return 'iadmindireccioniutirla@gmail.com';
}

const MAIL_ATTACHMENT_TYPES: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
};

function mailAttachmentType(filename: string): string | null {
  const extension = filename.slice(filename.lastIndexOf('.')).toLowerCase();
  return MAIL_ATTACHMENT_TYPES[extension] ?? null;
}

async function readApiResponse<T>(response: Response): Promise<T> {
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error('El servidor devolvió una respuesta inválida.');
  }
  if (!response.ok) {
    const apiError =
      typeof payload === 'object' && payload !== null
        ? (payload as ApiError)
        : {};
    throw new Error(apiError.error || 'No se pudo completar la operación de correo.');
  }
  return payload as T;
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat('es-VE', {
        dateStyle: 'short',
        timeStyle: 'short',
      }).format(date);
}

async function fileToBase64(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const parts: string[] = [];
  for (let offset = 0; offset < bytes.length; offset += 32_768) {
    parts.push(String.fromCharCode(...bytes.subarray(offset, offset + 32_768)));
  }
  return btoa(parts.join(''));
}

function oauthCallbackNotice(status: string): { tone: 'success' | 'warning' | 'error'; text: string } {
  const messages: Record<
    string,
    { tone: 'success' | 'warning' | 'error'; text: string }
  > = {
    connected: {
      tone: 'success',
      text: 'La cuenta institucional quedó conectada. Ya puede consultar la bandeja y enviar respuestas.',
    },
    cancelled: {
      tone: 'warning',
      text: 'Se canceló la autorización de Google; no se modificó la conexión.',
    },
    wrong_account: {
      tone: 'error',
      text: 'Se autorizó otra cuenta. Conecte exactamente el correo institucional indicado para esta área.',
    },
    reauthorize: {
      tone: 'error',
      text: 'Google no entregó un permiso de renovación. Revoque el acceso anterior en su cuenta Google y vuelva a conectar.',
    },
    not_authorized: {
      tone: 'error',
      text: 'Su cuenta ya no tiene permiso para conectar el correo de esa área.',
    },
    invalid_state: {
      tone: 'error',
      text: 'La solicitud de autorización venció o no es válida. Inicie la conexión nuevamente.',
    },
    oauth_error: {
      tone: 'error',
      text: 'Google no pudo completar la autorización. Revise la configuración OAuth e intente otra vez.',
    },
    connection_error: {
      tone: 'error',
      text: 'No se pudo guardar la conexión segura del correo. Verifique la configuración de Firebase.',
    },
  };
  return messages[status] ?? {
    tone: 'error',
    text: 'No se pudo completar la conexión con Google.',
  };
}

export function InstitutionalMailModule({
  workspace,
  initialDraft,
  onConsumeDraft,
}: InstitutionalMailModuleProps) {
  const [mailboxStatus, setMailboxStatus] = useState<MailboxStatus | null>(null);
  const [messages, setMessages] = useState<MailMessageSummary[]>([]);
  const [selectedMessage, setSelectedMessage] = useState<MailMessageDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [messageLoading, setMessageLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    tone: 'success' | 'warning' | 'error';
    text: string;
  } | null>(null);
  const [compose, setCompose] = useState<ComposeState | null>(null);
  const [attachment, setAttachment] = useState<File | null>(null);
  const [confirmed, setConfirmed] = useState(false);

  useEffect(() => {
    const url = new URL(window.location.href);
    const mailStatus = url.searchParams.get('mailStatus');
    const returnWorkspace = url.searchParams.get('workspace');
    if (mailStatus) {
      setNotice(oauthCallbackNotice(mailStatus));
      url.searchParams.delete('mailStatus');
      url.searchParams.delete('workspace');
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
      if (returnWorkspace === workspace) setRefreshKey((current) => current + 1);
    }
  }, [workspace]);

  useEffect(() => {
    if (!initialDraft) return;
    setCompose({
      mode: 'send',
      to: initialDraft.to ?? '',
      subject: initialDraft.subject ?? '',
      message: initialDraft.message ?? '',
      documentTitle: initialDraft.documentTitle ?? '',
      documentContent: initialDraft.documentContent ?? '',
      replyMessageId: '',
      replyToLabel: '',
    });
    setAttachment(null);
    setConfirmed(false);
    setError(null);
    onConsumeDraft();
  }, [initialDraft, onConsumeDraft]);

  useEffect(() => {
    let active = true;
    const loadMailbox = async () => {
      setLoading(true);
      setError(null);
      setSelectedMessage(null);
      setMessages([]);
      setMailboxStatus(null);
      try {
        const statusResponse = await fetch(
          `/api/mail/status?workspace=${encodeURIComponent(workspace)}`,
          { credentials: 'same-origin', cache: 'no-store' },
        );
        const status = await readApiResponse<MailboxStatus>(statusResponse);
        if (!active) return;
        setMailboxStatus(status);
        if (status.connected) {
          const inboxResponse = await fetch(
            `/api/mail/messages?workspace=${encodeURIComponent(workspace)}`,
            { credentials: 'same-origin', cache: 'no-store' },
          );
          const inbox = await readApiResponse<{ messages: MailMessageSummary[] }>(inboxResponse);
          if (active) setMessages(inbox.messages);
        }
      } catch (loadError: unknown) {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : 'No se pudo cargar el correo institucional.',
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadMailbox();
    return () => {
      active = false;
    };
  }, [workspace, refreshKey]);

  const handleConnect = async () => {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/mail/connect?workspace=${encodeURIComponent(workspace)}`,
        { credentials: 'same-origin', cache: 'no-store' },
      );
      const result = await readApiResponse<{ authorizationUrl: string }>(response);
      window.location.assign(result.authorizationUrl);
    } catch (connectError: unknown) {
      setError(
        connectError instanceof Error
          ? connectError.message
          : 'No se pudo iniciar la autorización de Google.',
      );
      setBusy(false);
    }
  };

  const handleOpenMessage = async (id: string) => {
    setMessageLoading(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/mail/messages/${encodeURIComponent(id)}?workspace=${encodeURIComponent(workspace)}`,
        { credentials: 'same-origin', cache: 'no-store' },
      );
      const result = await readApiResponse<{ message: MailMessageDetail }>(response);
      setSelectedMessage(result.message);
    } catch (detailError: unknown) {
      setError(
        detailError instanceof Error
          ? detailError.message
          : 'No se pudo abrir el mensaje.',
      );
    } finally {
      setMessageLoading(false);
    }
  };

  const handleNewMessage = () => {
    setCompose({
      mode: 'send',
      to: '',
      subject: '',
      message: '',
      documentTitle: '',
      documentContent: '',
      replyMessageId: '',
      replyToLabel: '',
    });
    setAttachment(null);
    setConfirmed(false);
    setError(null);
  };

  const handleReply = () => {
    if (!selectedMessage) return;
    setCompose({
      mode: 'reply',
      to: '',
      subject: selectedMessage.subject.startsWith('Re:')
        ? selectedMessage.subject
        : `Re: ${selectedMessage.subject}`,
      message: '',
      documentTitle: '',
      documentContent: '',
      replyMessageId: selectedMessage.id,
      replyToLabel: selectedMessage.replyTo || selectedMessage.from,
    });
    setAttachment(null);
    setConfirmed(false);
    setError(null);
  };

  const handleSend = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!compose || !confirmed) return;
    setBusy(true);
    setError(null);
    try {
      const body: Record<string, unknown> = {
        workspace,
        message: compose.message,
      };
      if (compose.mode === 'send') {
        body.to = compose.to;
        body.subject = compose.subject;
      }
      if (attachment) {
        const contentType = mailAttachmentType(attachment.name);
        if (!contentType) throw new Error('El tipo del archivo adjunto ya no está permitido.');
        body.attachmentBase64 = await fileToBase64(attachment);
        body.attachmentName = attachment.name;
        body.attachmentContentType = contentType;
      } else if (compose.documentContent.trim()) {
        body.documentTitle = compose.documentTitle;
        body.documentContent = compose.documentContent;
      }
      const url =
        compose.mode === 'reply'
          ? `/api/mail/messages/${encodeURIComponent(compose.replyMessageId)}/reply`
          : '/api/mail/send';
      const response = await fetch(url, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      await readApiResponse<{ ok: boolean; messageId: string }>(response);
      setCompose(null);
      setAttachment(null);
      setConfirmed(false);
      setNotice({
        tone: 'success',
        text: compose.mode === 'reply'
          ? 'La respuesta se envió desde la cuenta institucional del área.'
          : attachment || compose.documentContent.trim()
            ? 'La documentación se envió; se copiaron Dirección y el correo institucional del área.'
            : 'El correo se envió desde la cuenta institucional del área.',
      });
      setRefreshKey((current) => current + 1);
    } catch (sendError: unknown) {
      setError(
        sendError instanceof Error
          ? sendError.message
          : 'No se pudo enviar el correo.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleFileChange = (file: File | undefined) => {
    setError(null);
    if (!file) {
      setAttachment(null);
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setError('El archivo adjunto no puede superar los 6 MB.');
      setAttachment(null);
      return;
    }
    const expectedType = mailAttachmentType(file.name);
    if (
      !expectedType ||
      (file.type !== '' && file.type !== 'application/octet-stream' && file.type !== expectedType)
    ) {
      setError('Adjunte un archivo PDF, DOCX, XLSX, JPG o PNG válido.');
      setAttachment(null);
      return;
    }
    setAttachment(file);
  };

  return (
    <section className="space-y-5">
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-[#8B0000]">
            Correspondencia institucional · {workspaceLabel(workspace)}
          </p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Correo institucional
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Consulte solicitudes entrantes y responda o envíe documentos desde el correo oficial del área.
          </p>
        </div>
        {mailboxStatus?.connected && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setRefreshKey((current) => current + 1)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-4 w-4" />
              Actualizar
            </button>
            <button
              type="button"
              onClick={handleNewMessage}
              className="inline-flex items-center gap-2 rounded-lg bg-[#8B0000] px-3 py-2 text-sm font-medium text-white hover:bg-[#6E0000]"
            >
              <Send className="h-4 w-4" />
              Redactar
            </button>
          </div>
        )}
      </div>

      {notice && (
        <div
          role="status"
          className={`flex items-start gap-2 rounded-lg border px-4 py-3 text-sm ${
            notice.tone === 'success'
              ? 'border-green-200 bg-green-50 text-green-800'
              : notice.tone === 'warning'
                ? 'border-amber-200 bg-amber-50 text-amber-900'
                : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="ml-auto rounded p-0.5 opacity-70 hover:opacity-100"
            aria-label="Cerrar aviso"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {error && !compose && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex min-h-56 items-center justify-center gap-2 text-sm text-slate-500">
          <LoaderCircle className="h-4 w-4 animate-spin" />
          Cargando conexión y bandeja...
        </div>
      ) : error && !mailboxStatus ? (
        <div className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-700">
          No se pudo consultar el estado de la conexión del correo. Verifique la disponibilidad del servidor y vuelva a actualizar.
        </div>
      ) : !mailboxStatus?.oauthConfigured ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950">
          <h3 className="font-semibold">Conexión pendiente de configuración</h3>
          <p className="mt-2 leading-relaxed">
            Falta configurar OAuth de Gmail y el cifrado de tokens en Render. No se almacenan contraseñas de correo en esta aplicación.
          </p>
        </div>
      ) : !mailboxStatus.connected ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-red-50 p-2 text-[#8B0000]">
              <Mail className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="font-semibold text-slate-900">Conectar correo de {workspaceLabel(workspace)}</h3>
              <p className="mt-1 text-sm text-slate-600">
                Autorice <span className="font-medium">{mailboxStatus.mailboxEmail}</span> con Google para habilitar lectura de la bandeja y envío de respuestas.
              </p>
              <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">
                Google concede permiso de lectura sobre el buzón; la suite muestra solo la bandeja de entrada reciente y no elimina ni marca mensajes como leídos. Conecte únicamente la cuenta institucional destinada a esta área.
              </p>
              <button
                type="button"
                onClick={() => void handleConnect()}
                disabled={busy}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#8B0000] px-4 py-2 text-sm font-medium text-white hover:bg-[#6E0000] disabled:opacity-60"
              >
                {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
                Conectar con Google
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid min-h-[520px] grid-cols-1 overflow-hidden rounded-xl border border-slate-200 bg-white lg:grid-cols-[minmax(280px,0.8fr)_minmax(0,1.4fr)]">
          <div className="border-b border-slate-200 lg:border-b-0 lg:border-r">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                <Inbox className="h-4 w-4 text-slate-500" />
                Bandeja de entrada
              </div>
              <span className="text-xs text-slate-500">{messages.length} recientes</span>
            </div>
            <div className="max-h-[560px] overflow-y-auto">
              {messages.length === 0 ? (
                <p className="p-5 text-sm text-slate-500">No hay mensajes recientes en la bandeja.</p>
              ) : (
                messages.map((message) => (
                  <button
                    key={message.id}
                    type="button"
                    onClick={() => void handleOpenMessage(message.id)}
                    className={`block w-full border-b border-slate-100 px-4 py-3 text-left transition hover:bg-slate-50 ${
                      selectedMessage?.id === message.id ? 'bg-red-50/60' : ''
                    }`}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className={`truncate text-sm ${message.unread ? 'font-semibold text-slate-900' : 'font-medium text-slate-700'}`}>
                        {message.from || '(Remitente no identificado)'}
                      </span>
                      {message.unread && <span className="h-2 w-2 shrink-0 rounded-full bg-[#8B0000]" />}
                    </span>
                    <span className="mt-1 block truncate text-sm text-slate-800">{message.subject}</span>
                    <span className="mt-1 block line-clamp-2 text-xs leading-relaxed text-slate-500">
                      {message.snippet}
                    </span>
                    <span className="mt-1 block text-[11px] text-slate-400">{formatDate(message.date)}</span>
                  </button>
                ))
              )}
            </div>
          </div>

          <div className="min-w-0">
            {messageLoading ? (
              <div className="flex h-full min-h-56 items-center justify-center gap-2 text-sm text-slate-500">
                <LoaderCircle className="h-4 w-4 animate-spin" />
                Abriendo mensaje...
              </div>
            ) : selectedMessage ? (
              <article className="flex h-full flex-col">
                <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-4 sm:p-5">
                  <div className="min-w-0">
                    <h3 className="break-words text-lg font-semibold text-slate-900">
                      {selectedMessage.subject}
                    </h3>
                    <p className="mt-2 break-all text-sm text-slate-600">
                      De: {selectedMessage.from}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">{formatDate(selectedMessage.date)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleReply}
                    className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-[#8B0000] px-3 py-2 text-sm font-medium text-white hover:bg-[#6E0000]"
                  >
                    <Reply className="h-4 w-4" />
                    Responder
                  </button>
                </div>
                <pre className="flex-1 whitespace-pre-wrap break-words p-4 font-sans text-sm leading-6 text-slate-800 sm:p-5">
                  {selectedMessage.body}
                </pre>
              </article>
            ) : (
              <div className="flex h-full min-h-56 flex-col items-center justify-center px-6 text-center text-slate-500">
                <Inbox className="h-8 w-8 text-slate-300" />
                <p className="mt-3 text-sm">Seleccione un correo para leerlo y responder.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {mailboxStatus?.connected && (
        <p className="text-xs text-slate-500">
          Cuenta conectada: {mailboxStatus.mailboxEmail}. La bandeja muestra hasta 25 mensajes recientes; el correo original permanece en Gmail.
        </p>
      )}

      {compose && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-3 sm:p-6">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="mail-compose-title"
            className="my-auto w-full max-w-2xl rounded-xl bg-white shadow-2xl"
          >
            <header className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3 id="mail-compose-title" className="font-semibold text-slate-900">
                  {compose.mode === 'reply' ? 'Responder correo' : 'Nuevo correo institucional'}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Se enviará desde {mailboxStatus?.mailboxEmail ?? workspaceMailbox(workspace)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCompose(null)}
                className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Cerrar redacción"
              >
                <X className="h-4 w-4" />
              </button>
            </header>
            <form onSubmit={(event) => void handleSend(event)} className="space-y-4 p-5">
              {error && (
                <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                  {error}
                </div>
              )}
              {compose.mode === 'reply' ? (
                <div className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">
                  Responder a: <span className="font-medium">{compose.replyToLabel}</span>
                </div>
              ) : (
                <div>
                  <label htmlFor="mail-to" className="mb-1 block text-xs font-medium text-slate-700">
                    Destinatario
                  </label>
                  <input
                    id="mail-to"
                    type="email"
                    required
                    maxLength={254}
                    value={compose.to}
                    onChange={(event) => setCompose({ ...compose, to: event.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#8B0000] focus:outline-none focus:ring-2 focus:ring-[#8B0000]/15"
                    placeholder="persona@correo.com"
                  />
                </div>
              )}
              {compose.mode === 'send' && (
                <div>
                  <label htmlFor="mail-subject" className="mb-1 block text-xs font-medium text-slate-700">
                    Asunto
                  </label>
                  <input
                    id="mail-subject"
                    required
                    maxLength={180}
                    value={compose.subject}
                    onChange={(event) => setCompose({ ...compose, subject: event.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#8B0000] focus:outline-none focus:ring-2 focus:ring-[#8B0000]/15"
                  />
                </div>
              )}
              <div>
                <label htmlFor="mail-message" className="mb-1 block text-xs font-medium text-slate-700">
                  Mensaje
                </label>
                <textarea
                  id="mail-message"
                  required
                  maxLength={3000}
                  rows={3}
                  value={compose.message}
                  onChange={(event) => setCompose({ ...compose, message: event.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm leading-relaxed focus:border-[#8B0000] focus:outline-none focus:ring-2 focus:ring-[#8B0000]/15"
                  placeholder="Escriba un mensaje breve para acompañar el documento."
                />
              </div>
              <div>
                <label htmlFor="mail-attachment" className="mb-1 block text-xs font-medium text-slate-700">
                  Archivo adjunto (PDF, DOCX, XLSX, JPG o PNG; máximo 6 MB)
                </label>
                <input
                  id="mail-attachment"
                  type="file"
                  accept="application/pdf,.pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.docx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,.xlsx,image/jpeg,.jpg,.jpeg,image/png,.png"
                  onChange={(event) => handleFileChange(event.target.files?.[0])}
                  className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-xs file:font-medium file:text-slate-700 hover:file:bg-slate-200"
                />
                {attachment && (
                  <p className="mt-1 inline-flex items-center gap-1 text-xs text-slate-600">
                    <Paperclip className="h-3 w-3" />
                    {attachment.name} · {(attachment.size / (1024 * 1024)).toFixed(2)} MB
                  </p>
                )}
              </div>
              {!attachment && compose.mode === 'send' && (
                <div>
                  <label htmlFor="mail-document" className="mb-1 block text-xs font-medium text-slate-700">
                    Contenido para generar un PDF (opcional)
                  </label>
                  <textarea
                    id="mail-document"
                    rows={6}
                    maxLength={30_000}
                    value={compose.documentContent}
                    onChange={(event) =>
                      setCompose({
                        ...compose,
                        documentContent: event.target.value,
                        documentTitle: compose.documentTitle || compose.subject,
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm leading-relaxed focus:border-[#8B0000] focus:outline-none focus:ring-2 focus:ring-[#8B0000]/15"
                    placeholder="Pegue aquí el contenido que desea incluir en el PDF adjunto."
                  />
                  {compose.documentContent.trim() && (
                    <input
                      aria-label="Nombre del documento PDF"
                      required
                      maxLength={160}
                      value={compose.documentTitle}
                      onChange={(event) =>
                        setCompose({ ...compose, documentTitle: event.target.value })
                      }
                      className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#8B0000] focus:outline-none focus:ring-2 focus:ring-[#8B0000]/15"
                      placeholder="Nombre del documento"
                    />
                  )}
                </div>
              )}
              {compose.mode === 'send' &&
                (attachment || compose.documentContent.trim()) && (
                  <p className="text-xs text-slate-500">
                    Al enviar documentación, se enviará una copia a Dirección y al correo institucional del área.
                  </p>
                )}
              <label className="flex items-start gap-2 text-xs leading-relaxed text-slate-600">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(event) => setConfirmed(event.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-[#8B0000] focus:ring-[#8B0000]"
                />
                Confirmo que revisé el destinatario, el mensaje y el archivo que se enviará.
              </label>
              <footer className="flex flex-col-reverse justify-end gap-2 border-t border-slate-100 pt-4 sm:flex-row">
                <button
                  type="button"
                  onClick={() => setCompose(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={busy || !confirmed}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#8B0000] px-4 py-2 text-sm font-medium text-white hover:bg-[#6E0000] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  {busy ? 'Enviando...' : compose.mode === 'reply' ? 'Enviar respuesta' : 'Enviar correo'}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}

    </section>
  );
}
