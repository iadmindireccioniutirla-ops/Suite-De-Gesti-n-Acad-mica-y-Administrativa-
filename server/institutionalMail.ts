import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import PDFDocument from 'pdfkit';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import type { ServiceAccount } from 'firebase-admin';
import { signPayload, verifySignedPayload } from './security';

export type MailWorkspace = 'direction' | 'coordination' | 'control-studies' | 'secretariat';

interface GoogleOAuthConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

interface MailPayload {
  workspace?: unknown;
  to?: unknown;
  subject?: unknown;
  message?: unknown;
  attachmentBase64?: unknown;
  attachmentName?: unknown;
  attachmentContentType?: unknown;
  documentTitle?: unknown;
  documentContent?: unknown;
}

interface MailAttachment {
  name: string;
  contentType: string;
  content: Buffer;
}

interface EncryptedToken {
  ciphertext: string;
  iv: string;
  authTag: string;
}

function parseEncryptedToken(value: unknown): EncryptedToken | null {
  if (typeof value !== 'object' || value === null) return null;
  const token = value as Record<string, unknown>;
  if (
    typeof token.ciphertext !== 'string' ||
    typeof token.iv !== 'string' ||
    typeof token.authTag !== 'string'
  ) {
    return null;
  }
  return {
    ciphertext: token.ciphertext,
    iv: token.iv,
    authTag: token.authTag,
  };
}

const TOKEN_COLLECTION = 'institutionalMailConnections';
const MAX_ATTACHMENT_BYTES = 6 * 1024 * 1024;
const ATTACHMENT_TYPES: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
};

function getOAuthConfig(): GoogleOAuthConfig | null {
  const clientId = process.env.GMAIL_OAUTH_CLIENT_ID?.trim();
  const clientSecret = process.env.GMAIL_OAUTH_CLIENT_SECRET?.trim();
  const redirectUri = process.env.GMAIL_OAUTH_REDIRECT_URI?.trim();
  if (!clientId || !clientSecret || !redirectUri) return null;
  try {
    const parsedRedirectUri = new URL(redirectUri);
    if (process.env.NODE_ENV === 'production' && parsedRedirectUri.protocol !== 'https:') {
      return null;
    }
  } catch {
    return null;
  }
  return { clientId, clientSecret, redirectUri };
}

function getEncryptionKey(): Buffer {
  const encoded = process.env.GMAIL_TOKEN_ENCRYPTION_KEY?.trim() ?? '';
  const key = Buffer.from(encoded, 'base64');
  if (key.length !== 32) throw new Error('INVALID_GMAIL_TOKEN_ENCRYPTION_KEY');
  return key;
}

function getSessionSecret(): string {
  const secret = process.env.AUTH_SESSION_SECRET?.trim() ?? '';
  if (secret.length < 32) throw new Error('MISSING_OR_WEAK_AUTH_SESSION_SECRET');
  return secret;
}

function getFirestoreDatabase() {
  const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (!serviceAccountJson) throw new Error('MISSING_FIREBASE_SERVICE_ACCOUNT_JSON');

  let accountJson: { project_id?: string; private_key?: string; client_email?: string };
  try {
    accountJson = JSON.parse(serviceAccountJson) as {
      project_id?: string;
      private_key?: string;
      client_email?: string;
    };
  } catch {
    throw new Error('INVALID_FIREBASE_SERVICE_ACCOUNT_JSON');
  }
  if (!accountJson.project_id || !accountJson.private_key || !accountJson.client_email) {
    throw new Error('INVALID_FIREBASE_SERVICE_ACCOUNT_JSON');
  }
  const account: ServiceAccount = {
    projectId: accountJson.project_id,
    privateKey: accountJson.private_key.replace(/\\n/g, '\n'),
    clientEmail: accountJson.client_email,
  };

  const appName = 'iutirla-institutional-mail';
  const existing = getApps().find((app) => app.name === appName);
  const app =
    existing ??
    initializeApp(
      {
        credential: cert(account),
        projectId: accountJson.project_id,
      },
      appName,
    );
  const databaseId = process.env.FIREBASE_DATABASE_ID?.trim();
  return databaseId ? getFirestore(app, databaseId) : getFirestore(app);
}

export function parseMailWorkspace(value: unknown): MailWorkspace | null {
  return value === 'direction' ||
    value === 'coordination' ||
    value === 'control-studies' ||
    value === 'secretariat'
    ? value
    : null;
}

export function isAuthorizedForMailWorkspace(
  email: string,
  workspace: MailWorkspace,
  roles: string[],
): boolean {
  const configuredAdmin = (
    process.env.ADMIN_EMAIL || 'iadmindireccioniutirla@gmail.com'
  ).trim().toLowerCase();
  if (email.toLowerCase() === configuredAdmin) return true;

  if (workspace === 'direction') return roles.includes('direction');
  if (workspace === 'coordination') {
    return roles.includes('direction') || roles.includes('coordination');
  }
  if (workspace === 'control-studies') return roles.includes('control-studies');
  return roles.includes('secretariat');
}

export function getMailboxEmail(workspace: MailWorkspace): string {
  const configuredEmail = (...values: Array<string | undefined>): string | null => {
    for (const value of values) {
      const email = value
        ?.split(',')
        .map((item) => item.trim().toLowerCase())
        .find(Boolean);
      if (email) return email;
    }
    return null;
  };
  if (workspace === 'control-studies') {
    return (
      configuredEmail(
        process.env.CONTROL_STUDIES_MAILBOX_EMAIL,
        process.env.CONTROL_STUDIES_EMAILS,
      ) ?? 'iacontroldeestudioiutirlag@gmail.com'
    );
  }
  if (workspace === 'secretariat') {
    return (
      configuredEmail(
        process.env.SECRETARIAT_MAILBOX_EMAIL,
        process.env.SECRETARIAT_EMAILS,
      ) ?? 'iasecretariaiutirlag@gmail.com'
    );
  }
  return (
    configuredEmail(process.env.DIRECTION_MAILBOX_EMAIL, process.env.ADMIN_EMAIL) ??
    'iadmindireccioniutirla@gmail.com'
  );
}

function connectionWorkspace(workspace: MailWorkspace): MailWorkspace {
  return workspace === 'coordination' ? 'direction' : workspace;
}

export function isMailIntegrationConfigured(): boolean {
  try {
    return Boolean(
      getOAuthConfig() &&
        process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim() &&
        getEncryptionKey().length === 32 &&
        getSessionSecret(),
    );
  } catch {
    return false;
  }
}

export function createMailAuthorizationUrl(
  workspace: MailWorkspace,
  email: string,
): string {
  const config = getOAuthConfig();
  if (!config) throw new Error('MISSING_GMAIL_OAUTH_CONFIGURATION');
  const state = signPayload(
    {
      workspace,
      email: email.toLowerCase(),
      exp: Date.now() + 10 * 60 * 1000,
      nonce: randomBytes(18).toString('base64url'),
    },
    getSessionSecret(),
  );
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.searchParams.set('client_id', config.clientId);
  url.searchParams.set('redirect_uri', config.redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', 'openid email https://www.googleapis.com/auth/gmail.send');
  url.searchParams.set('access_type', 'offline');
  url.searchParams.set('prompt', 'consent');
  url.searchParams.set('state', state);
  return url.toString();
}

export async function completeMailAuthorization(
  code: string,
  state: string,
  sessionEmail: string,
  providerError?: string,
  sessionRoles: string[] = [],
): Promise<{ workspace: MailWorkspace; status: string }> {
  const claims = verifySignedPayload(state, getSessionSecret());
  const workspace = parseMailWorkspace(claims?.workspace);
  if (
    !claims ||
    !workspace ||
    typeof claims.email !== 'string' ||
    claims.email.toLowerCase() !== sessionEmail.toLowerCase() ||
    typeof claims.exp !== 'number' ||
    claims.exp <= Date.now()
  ) {
    return { workspace: workspace ?? 'direction', status: 'invalid_state' };
  }
  if (!isAuthorizedForMailWorkspace(sessionEmail, workspace, sessionRoles)) {
    return { workspace, status: 'not_authorized' };
  }
  if (!isMailIntegrationConfigured()) {
    return { workspace, status: 'connection_error' };
  }
  if (providerError) {
    return {
      workspace,
      status: providerError === 'access_denied' ? 'cancelled' : 'oauth_error',
    };
  }
  if (!code) return { workspace, status: 'oauth_error' };

  const config = getOAuthConfig();
  if (!config) return { workspace, status: 'connection_error' };
  const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: config.redirectUri,
      grant_type: 'authorization_code',
    }),
  });
  const tokens = (await tokenResponse.json()) as {
    access_token?: string;
    refresh_token?: string;
    error?: string;
  };
  if (!tokenResponse.ok || !tokens.access_token) {
    console.error('[mail/oauth] Google token exchange failed:', tokens.error || tokenResponse.status);
    return { workspace, status: 'oauth_error' };
  }

  const identityResponse = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  });
  const identity = (await identityResponse.json()) as {
    email?: string;
    email_verified?: boolean;
  };
  if (
    !identityResponse.ok ||
    identity.email_verified !== true ||
    identity.email?.trim().toLowerCase() !== getMailboxEmail(workspace)
  ) {
    return { workspace, status: 'wrong_account' };
  }

  const firestore = getFirestoreDatabase();
  const docRef = firestore.collection(TOKEN_COLLECTION).doc(connectionWorkspace(workspace));
  const existing = await docRef.get();
  let refreshToken = tokens.refresh_token;
  if (!refreshToken && existing.exists) {
    const saved = existing.data();
    const encryptedToken = parseEncryptedToken(saved?.encryptedToken);
    if (encryptedToken) refreshToken = decryptToken(encryptedToken);
  }
  if (!refreshToken) return { workspace, status: 'reauthorize' };

  await docRef.set({
    mailboxEmail: identity.email.trim().toLowerCase(),
    encryptedToken: encryptToken(refreshToken),
    updatedAt: new Date().toISOString(),
  });
  return { workspace, status: 'connected' };
}

function encryptToken(token: string): EncryptedToken {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()]);
  return {
    ciphertext: ciphertext.toString('base64'),
    iv: iv.toString('base64'),
    authTag: cipher.getAuthTag().toString('base64'),
  };
}

function decryptToken(encrypted: EncryptedToken): string {
  const decipher = createDecipheriv(
    'aes-256-gcm',
    getEncryptionKey(),
    Buffer.from(encrypted.iv, 'base64'),
  );
  decipher.setAuthTag(Buffer.from(encrypted.authTag, 'base64'));
  return Buffer.concat([
    decipher.update(Buffer.from(encrypted.ciphertext, 'base64')),
    decipher.final(),
  ]).toString('utf8');
}

async function getAccessToken(workspace: MailWorkspace): Promise<string> {
  const database = getFirestoreDatabase();
  const connection = await database
    .collection(TOKEN_COLLECTION)
    .doc(connectionWorkspace(workspace))
    .get();
  const saved = connection.data();
  const encryptedToken = parseEncryptedToken(saved?.encryptedToken);
  if (!connection.exists || !encryptedToken) {
    throw new Error('MAILBOX_NOT_CONNECTED');
  }

  const config = getOAuthConfig();
  if (!config) throw new Error('MISSING_GMAIL_OAUTH_CONFIGURATION');
  const refreshToken = decryptToken(encryptedToken);
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });
  const result = (await response.json()) as { access_token?: string; error?: string };
  if (!response.ok || !result.access_token) {
    console.error('[mail/token] Google token refresh failed:', result.error || response.status);
    throw new Error('MAILBOX_REAUTHORIZATION_REQUIRED');
  }
  return result.access_token;
}

function sanitizeFilename(name: string): string {
  return name
    .split(/[\\/]/)
    .pop()!
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 120);
}

function validateAttachment(payload: MailPayload): MailAttachment | null {
  if (
    payload.attachmentBase64 === undefined &&
    payload.attachmentName === undefined &&
    payload.attachmentContentType === undefined
  ) {
    return null;
  }
  if (
    typeof payload.attachmentBase64 !== 'string' ||
    typeof payload.attachmentName !== 'string' ||
    typeof payload.attachmentContentType !== 'string'
  ) {
    throw new Error('INVALID_MAIL_ATTACHMENT');
  }
  const name = sanitizeFilename(payload.attachmentName);
  const extension = name.slice(name.lastIndexOf('.')).toLowerCase();
  const expectedType = ATTACHMENT_TYPES[extension];
  if (!expectedType || expectedType !== payload.attachmentContentType) {
    throw new Error('INVALID_MAIL_ATTACHMENT');
  }
  const encoded = payload.attachmentBase64;
  if (
    encoded.length > Math.ceil(MAX_ATTACHMENT_BYTES / 3) * 4 ||
    !/^[A-Za-z0-9+/]*={0,2}$/.test(encoded) ||
    encoded.length % 4 !== 0
  ) {
    throw new Error('INVALID_MAIL_ATTACHMENT');
  }
  const content = Buffer.from(encoded, 'base64');
  if (content.length === 0 || content.length > MAX_ATTACHMENT_BYTES) {
    throw new Error('INVALID_MAIL_ATTACHMENT');
  }
  return { name, contentType: expectedType, content };
}

async function createPdfAttachment(title: string, content: string): Promise<MailAttachment> {
  const chunks: Buffer[] = [];
  const pdfBuffer = await new Promise<Buffer>((resolve, reject) => {
    const document = new PDFDocument({ size: 'A4', margin: 56 });
    document.on('data', (chunk: Buffer) => chunks.push(chunk));
    document.on('end', () => resolve(Buffer.concat(chunks)));
    document.on('error', reject);
    document.fontSize(16).text(title, { align: 'center' });
    document.moveDown();
    document.fontSize(11).text(content, { lineGap: 4 });
    document.end();
  });
  return {
    name: `${sanitizeFilename(title) || 'documento'}.pdf`,
    contentType: 'application/pdf',
    content: pdfBuffer,
  };
}

function encodeSubject(subject: string): string {
  return `=?UTF-8?B?${Buffer.from(subject, 'utf8').toString('base64')}?=`;
}

function wrapBase64(value: string): string {
  return value.match(/.{1,76}/g)?.join('\r\n') ?? '';
}

function buildRawMessage(
  from: string,
  to: string,
  cc: string[],
  subject: string,
  message: string,
  attachment: MailAttachment | null,
): string {
  const boundary = `iutirla_${randomBytes(18).toString('hex')}`;
  const headers = [
    `From: ${from}`,
    `To: ${to}`,
    ...(cc.length ? [`Cc: ${cc.join(', ')}`] : []),
    `Subject: ${encodeSubject(subject)}`,
    'MIME-Version: 1.0',
  ];

  if (!attachment) {
    headers.push('Content-Type: text/plain; charset="UTF-8"', 'Content-Transfer-Encoding: 8bit');
    return `${headers.join('\r\n')}\r\n\r\n${message.replace(/\r?\n/g, '\r\n')}`;
  }

  headers.push(`Content-Type: multipart/mixed; boundary="${boundary}"`);
  const body = [
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
    '',
    message.replace(/\r?\n/g, '\r\n'),
    `--${boundary}`,
    `Content-Type: ${attachment.contentType}; name="${attachment.name}"`,
    'Content-Transfer-Encoding: base64',
    `Content-Disposition: attachment; filename="${attachment.name}"`,
    '',
    wrapBase64(attachment.content.toString('base64')),
    `--${boundary}--`,
  ];
  return `${headers.join('\r\n')}\r\n\r\n${body.join('\r\n')}`;
}

function validateEmail(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length <= 254 &&
    /^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/.test(value)
  );
}

export async function sendInstitutionalMail(
  workspace: MailWorkspace,
  payload: MailPayload,
): Promise<string> {
  if (!validateEmail(payload.to)) throw new Error('INVALID_MAIL_RECIPIENT');
  if (
    typeof payload.subject !== 'string' ||
    !payload.subject.trim() ||
    payload.subject.length > 180 ||
    /[\r\n]/.test(payload.subject)
  ) {
    throw new Error('INVALID_MAIL_SUBJECT');
  }
  if (
    typeof payload.message !== 'string' ||
    !payload.message.trim() ||
    payload.message.length > 3000
  ) {
    throw new Error('INVALID_MAIL_MESSAGE');
  }

  let attachment = validateAttachment(payload);
  const documentContent =
    typeof payload.documentContent === 'string' ? payload.documentContent.trim() : '';
  if (!attachment && documentContent) {
    if (documentContent.length > 30_000) throw new Error('INVALID_MAIL_DOCUMENT');
    const title =
      typeof payload.documentTitle === 'string' ? payload.documentTitle.trim() : '';
    if (!title || title.length > 160) throw new Error('INVALID_MAIL_DOCUMENT');
    attachment = await createPdfAttachment(title, documentContent);
    if (attachment.content.length > MAX_ATTACHMENT_BYTES) {
      throw new Error('INVALID_MAIL_ATTACHMENT');
    }
  }

  const mailboxEmail = getMailboxEmail(workspace);
  const cc = attachment
    ? Array.from(new Set([getMailboxEmail('direction'), mailboxEmail])).filter(
        (email) => email !== mailboxEmail,
      )
    : [];
  const raw = buildRawMessage(
    mailboxEmail,
    payload.to,
    cc,
    payload.subject.trim(),
    payload.message.trim(),
    attachment,
  );
  const accessToken = await getAccessToken(workspace);
  const response = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw: Buffer.from(raw, 'utf8').toString('base64url') }),
  });
  const result = (await response.json()) as { id?: string; error?: { message?: string } };
  if (!response.ok || !result.id) {
    console.error('[mail/send] Gmail API rejected message:', response.status, result.error?.message);
    throw new Error('GMAIL_SEND_FAILED');
  }
  return result.id;
}

export async function isMailboxConnected(workspace: MailWorkspace): Promise<boolean> {
  const firestore = getFirestoreDatabase();
  const saved = await firestore
    .collection(TOKEN_COLLECTION)
    .doc(connectionWorkspace(workspace))
    .get();
  const data = saved.data();
  return (
    saved.exists &&
    data?.mailboxEmail === getMailboxEmail(workspace) &&
    parseEncryptedToken(data.encryptedToken) !== null
  );
}

export function mailCallbackUrl(status: string, workspace: MailWorkspace): string {
  const redirectUri = process.env.GMAIL_OAUTH_REDIRECT_URI;
  if (!redirectUri) throw new Error('MISSING_GMAIL_OAUTH_CONFIGURATION');
  const url = new URL('/', redirectUri);
  url.searchParams.set('mailStatus', status);
  url.searchParams.set('workspace', workspace);
  return url.toString();
}
