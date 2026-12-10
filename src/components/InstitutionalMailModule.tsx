import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AlertCircle,
  LoaderCircle,
  Mail,
  Paperclip,
  RefreshCw,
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

interface ComposeState {
  to: string;
  subject: string;
  message: string;
  documentTitle: string;
  documentContent: string;
}

interface ApiError {
  error?: string;
}

const MAIL_ATTACHMENT_TYPES: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
};

function workspaceLabel(workspace: WorkspaceRole): string {
  if (workspace === 'control-studies') return 'Control de Estudios';
  if (workspace === 'secretariat') return 'Secretaría';
  if (workspace === 'coordination') return 'Coordinación';
  return 'Dirección';
}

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

async function fileToBase64(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const parts: string[] = [];
  for (let offset = 0; offset < bytes.length; offset += 32_768) {
    parts.push(String.fromCharCode(...bytes.subarray(offset, offset + 32_768)));
  }
  return btoa(parts.join(''));
}

function callbackNotice(status: string): {
  tone: 'success' | 'warning' | 'error';
  text: string;
} {
  const messages: Record<
    string,
    { tone: 'success' | 'warning' | 'error'; text: string }
  > = {
    connected: {
      tone: 'success',
      text: 'La cuenta institucional quedó conectada. Ya puede enviar correos y documentos.',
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
      text: 'Google no entregó permiso de renovación. Revoque el acceso anterior y vuelva a conectar.',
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
  const [loading, setLoading] = useState(true);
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
      setNotice(callbackNotice(mailStatus));
      url.searchParams.delete('mailStatus');
      url.searchParams.delete('workspace');
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
      if (returnWorkspace === workspace) setRefreshKey((current) => current + 1);
    }
  }, [workspace]);

  useEffect(() => {
    if (!initialDraft) return;
    setCompose({
      to: initialDraft.to ?? '',
      subject: initialDraft.subject ?? '',
      message: initialDraft.message ?? initialDraft.body ?? '',
      documentTitle: initialDraft.documentTitle ?? '',
      documentContent: initialDraft.documentContent ?? '',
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
      setMailboxStatus(null);
      try {
        const response = await fetch(
          `/api/mail/status?workspace=${encodeURIComponent(workspace)}`,
          { credentials: 'same-origin', cache: 'no-store' },
        );
        const status = await readApiResponse<MailboxStatus>(response);
        if (active) setMailboxStatus(status);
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

  const handleSend = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!compose || !confirmed) return;
    setBusy(true);
    setError(null);
    try {
      const body: Record<string, unknown> = {
        workspace,
        to: compose.to,
        subject: compose.subject,
        message: compose.message,
      };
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
      const response = await fetch('/api/mail/send', {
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
        text: attachment || compose.documentContent.trim()
          ? 'Gmail aceptó el mensaje y el documento para envío; se solicitó copia a Dirección y al correo institucional del área.'
          : 'Gmail aceptó el mensaje para envío desde la cuenta institucional del área.',
      });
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

  const handleNewMessage = () => {
    setCompose({
      to: '',
      subject: '',
      message: '',
      documentTitle: '',
      documentContent: '',
    });
    setAttachment(null);
    setConfirmed(false);
    setError(null);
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
            Envío de correo institucional
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Envíe mensajes y documentación confirmada desde el correo oficial del área. Este módulo no lee la bandeja de entrada.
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

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex min-h-56 items-center justify-center gap-2 text-sm text-slate-500">
          <LoaderCircle className="h-4 w-4 animate-spin" />
          Cargando conexión...
        </div>
      ) : !mailboxStatus ? (
        <div className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-700">
          No se pudo consultar la conexión del correo. Verifique su sesión y vuelva a actualizar.
        </div>
      ) : !mailboxStatus.oauthConfigured ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950">
          <h3 className="font-semibold">Conexión pendiente de configuración</h3>
          <p className="mt-2 leading-relaxed">
            Falta configurar OAuth de Gmail, Firestore o el cifrado de tokens en Render. No se almacenan contraseñas de correo en esta aplicación.
          </p>
        </div>
      ) : !mailboxStatus.connected ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-red-50 p-2 text-[#8B0000]">
              <Mail className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="font-semibold text-slate-900">
                Conectar correo de {workspaceLabel(workspace)}
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                Autorice <span className="font-medium">{mailboxStatus.mailboxEmail}</span> con Google para enviar mensajes y documentos.
              </p>
              <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">
                La Suite solicita permiso únicamente para enviar correos; no leerá ni modificará la bandeja.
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
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="font-semibold text-slate-900">Cuenta institucional conectada</h3>
              <p className="mt-1 text-sm text-slate-600">{mailboxStatus.mailboxEmail}</p>
            </div>
            <button
              type="button"
              onClick={handleNewMessage}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#8B0000] px-4 py-2 text-sm font-medium text-white hover:bg-[#6E0000]"
            >
              <Send className="h-4 w-4" />
              Redactar correo
            </button>
          </div>
          <p className="mt-4 text-xs text-slate-500">
            Solo se enviará después de confirmar destinatario, mensaje y documento. Los adjuntos pueden ser PDF, DOCX, XLSX, JPG o PNG de hasta 6 MB.
          </p>
          <p className="mt-2 text-xs text-slate-500">
            Para comprobar el envío, revise la carpeta <strong>Enviados</strong> de esta cuenta Gmail. El aviso de éxito confirma que Gmail aceptó la solicitud, no que el destinatario ya la recibió; si no aparece, pídale revisar Spam/No deseado.
          </p>
        </div>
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
                  Nuevo correo institucional
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Se enviará desde {mailboxStatus?.mailboxEmail}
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
                <p className="mt-1 text-xs text-slate-500">
                  Puede ser cualquier dirección de correo válida, incluso de otra universidad. El mensaje saldrá de la cuenta institucional conectada.
                </p>
              </div>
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
              {!attachment && (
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
              {(attachment || compose.documentContent.trim()) && (
                <p className="text-xs text-slate-500">
                  Se enviará una copia a Dirección y al correo institucional del área.
                </p>
              )}
              <label className="flex items-start gap-2 text-xs leading-relaxed text-slate-600">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(event) => setConfirmed(event.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-[#8B0000] focus:ring-[#8B0000]"
                  required
                />
                Confirmo que el destinatario, mensaje y archivo están correctos y autorizo el envío desde la cuenta institucional.
              </label>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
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
                  className="inline-flex items-center gap-2 rounded-lg bg-[#8B0000] px-4 py-2 text-sm font-medium text-white hover:bg-[#6E0000] disabled:opacity-60"
                >
                  {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  Enviar
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}
