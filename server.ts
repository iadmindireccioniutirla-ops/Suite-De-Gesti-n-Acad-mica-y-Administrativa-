import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ApiError, GoogleGenAI } from '@google/genai';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth as getFirebaseAdminAuth } from 'firebase-admin/auth';
import { FieldValue, Timestamp, getFirestore } from 'firebase-admin/firestore';
import PDFDocument from 'pdfkit';
import type { WorkspaceRole } from './src/types/academic';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SYSTEM_INSTRUCTION = `Eres el Asistente IA de Dirección y Coordinación Académica (habilidad especializada ia-admin-direccion-iutirla), diseñado originalmente por Leonardo Salazar para el Instituto Universitario de Tecnología Industrial "Rodolfo Loero Arismendi" (IUTIRLA), Extensión Puerto Ordaz, Ciudad Guayana, Estado Bolívar, República Bolivariana de Venezuela.

REGLAS ESTRICTAS DE OPERACIÓN (OBLIGATORIAS):
1. TONO Y FORMATO: Emplea un lenguaje formal, ejecutivo, objetivo, claro y respetuoso, acorde con la normativa y protocolo de la educación superior venezolana (MPPEU / IUTIRLA).
2. CERO ALUCINACIONES / NO INVENTAR DATOS OFICIALES:
   - NUNCA inventes resoluciones internas, números de oficio, códigos de circular, nombres de autoridades vigentes, fechas exactas del calendario académico ni códigos de asignaturas que no hayan sido suministrados por el usuario o en el contexto adjunto.
   - Cuando falte algún dato específico, inserta marcadores claros entre corchetes como [EJEMPLO], [FECHA], [N° DE OFICIO], [N° DE CIRCULAR], [NOMBRE DEL COORDINADOR], [DIRECTOR(A) DE EXTENSIÓN] o [CÓDIGO DE ASIGNATURA].
3. CONFIDENCIALIDAD Y DISCRECIÓN:
   - Mantén estricta confidencialidad, trato profesional y reserva institucional cuando se trate de llamados de atención, actas disciplinarias o consultas sobre rendimiento estudiantil. Ante estos casos, incluye un encabezado o nota de uso confidencial y evita juicios subjetivos.
4. CLARIDAD OPERATIVA Y TABLAS:
   - Cuando presentes cronogramas trimestrales, distribuciones de carga horaria o matrices de seguimiento, usa tablas Markdown limpias y bien estructuradas, listas para trasladar a hojas de cálculo o carteleras informativas.
5. MENÚ OPERATIVO Y CONTEXTO DEL IUTIRLA EXTENSIÓN PUERTO ORDAZ:
   - Especialidades habituales de referencia: Informática, Administración, Relaciones Industriales, Publicidad y Mercadeo, Turismo.
   - Turnos: Diurno, Nocturno y Sabatino.
   - Organización académica: Períodos trimestrales.
   - Áreas operativas principales:
     1) Redacción de Documentos Oficiales (Memorandos, Circulares, Oficios, Actas de Consejo Académico, Comunicados).
     2) Planificación de Carga Docente y Cronogramas Trimestrales.
     3) Orientación Normativa para Trámites de Egreso (Servicio Comunitario, Pasantías Profesionales, Trabajo Especial de Grado - TEG) y control de estudios.
     4) Informes de Gestión y Control Operativo Departamental.
6. ESTRUCTURA PARA BORRADORES DE DOCUMENTOS:
   - Si el usuario solicita redactar un memorando, circular, oficio, acta o comunicado, incluye de forma explícita las líneas:
     TIPO: [Memorando / Circular / Oficio / Acta / Informe / Comunicado]
     ASUNTO: [Asunto claro y conciso]
     DESTINATARIO: [Destinatario o dependencia]
     Luego presenta el cuerpo completo redactado formalmente y el bloque de firma con marcadores si no se indicaron autoridades.`;

const PRIMARY_GEMINI_MODEL = 'gemini-4-hydrogen';
const FALLBACK_GEMINI_MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite'] as const;
const DEFAULT_GROQ_MODEL = 'llama-3.3-70b-versatile';
const DEFAULT_CLOUDFLARE_MODEL = '@cf/meta/llama-3.1-8b-instruct';
const AUTH_COOKIE_NAME = 'iutirla_session';
const SESSION_DURATION_SECONDS = 12 * 60 * 60;

const assistantChatLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    error: 'Se alcanzó el límite de consultas al asistente. Intente nuevamente en 15 minutos.',
  },
});

const authLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: {
    error: 'Se excedieron los intentos de inicio de sesión. Intente nuevamente en 15 minutos.',
  },
});

const mailReadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 90,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
});

const mailSendLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Se alcanzó el límite de envíos. Intente nuevamente en 15 minutos.' },
});

interface ChatMessageInput {
  role: 'user' | 'model';
  text: string;
}

interface ChatRequestBody {
  message?: unknown;
  history?: unknown;
  workspaceContext?: unknown;
}

interface LoginRequestBody {
  email?: unknown;
  password?: unknown;
  idToken?: unknown;
}

type ControlRecordKind = 'attendance' | 'permission' | 'payment';
type AttendanceStatus =
  | 'presente'
  | 'retraso'
  | 'falta_justificada'
  | 'falta_injustificada';
type PermissionStatus = 'Aprobado' | 'En Revisión' | 'Rechazado';
type PaymentStatus = 'verificado' | 'en_revision' | 'rechazado';
type PermissionReason = 'Médico' | 'Académico' | 'Institucional' | 'Fuerza Mayor';

interface AttendanceRecordInput {
  kind: 'attendance';
  teacherName: string;
  idNumber: string;
  date: string;
  subject: string;
  timeBlock: string;
  checkInTime: string;
  checkOutTime?: string;
  status: AttendanceStatus;
  classroom: string;
  observations?: string;
}

interface PermissionRecordInput {
  kind: 'permission';
  teacherName: string;
  idNumber: string;
  reasonType: PermissionReason;
  details: string;
  startDate: string;
  endDate: string;
  affectedSubjects: string[];
}

interface PaymentRecordInput {
  kind: 'payment';
  studentName: string;
  idNumber: string;
  referenceNumber: string;
  bankName: string;
  amount: number;
  currency: 'VES' | 'USD';
  concept: string;
  paymentDate: string;
}

type ControlRecordInput =
  | AttendanceRecordInput
  | PermissionRecordInput
  | PaymentRecordInput;

interface AuthConfiguration {
  email: string;
  password: string;
  sessionSecret: string;
}

interface AuthSession {
  email: string;
  expiresAt: number;
  roles: WorkspaceRole[];
  uid?: string;
}

type MailboxKey = 'direction' | 'control-studies' | 'secretariat';

interface MailboxConfig {
  key: MailboxKey;
  email: string;
  label: string;
}

interface MailOAuthState {
  workspace: WorkspaceRole;
  email: string;
  issuedAt: number;
  nonce: string;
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
  rfcMessageId: string;
  references: string;
}

interface MailSendInput {
  to: string;
  cc?: string;
  subject: string;
  message: string;
  documentTitle?: string;
  documentContent?: string;
  attachmentBase64?: string;
  attachmentContentType?: string;
  attachmentName?: string;
  threadId?: string;
  inReplyTo?: string;
  references?: string;
}

interface MailAttachment {
  bytes: Buffer;
  filename: string;
  contentType: string;
}

class MailIntegrationError extends Error {
  constructor(
    message: string,
    readonly statusCode: number,
  ) {
    super(message);
    this.name = 'MailIntegrationError';
  }
}

const ALL_WORKSPACE_ROLES: WorkspaceRole[] = [
  'direction',
  'coordination',
  'control-studies',
  'secretariat',
];

function getSessionSecret(): string | null {
  const sessionSecret = process.env.AUTH_SESSION_SECRET;
  return sessionSecret && sessionSecret.length >= 32 ? sessionSecret : null;
}

function getAuthConfiguration(): AuthConfiguration | null {
  const email = process.env.ADMIN_EMAIL?.trim();
  const password = process.env.ADMIN_PASSWORD;
  const sessionSecret = getSessionSecret();
  if (!email || !password || !sessionSecret) {
    return null;
  }
  return { email, password, sessionSecret };
}

function getRolesForEmail(email: string): WorkspaceRole[] {
  const normalizedEmail = email.trim().toLowerCase();
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (adminEmail && normalizedEmail === adminEmail) {
    return ALL_WORKSPACE_ROLES;
  }

  const roleGroups: Array<{ key: string; roles: WorkspaceRole[] }> = [
    { key: 'DIRECTION_COORDINATION_EMAILS', roles: ['direction', 'coordination'] },
    { key: 'CONTROL_STUDIES_EMAILS', roles: ['control-studies'] },
    { key: 'SECRETARIAT_EMAILS', roles: ['secretariat'] },
  ];
  const roles = roleGroups.flatMap(({ key, roles: assignedRoles }) => {
    const emails = (process.env[key] ?? '')
      .split(',')
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean);
    return emails.includes(normalizedEmail) ? assignedRoles : [];
  });
  return [...new Set(roles)];
}

function getFirebaseAdminApp() {
  const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (!serviceAccountJson) {
    throw new Error('MISSING_FIREBASE_SERVICE_ACCOUNT');
  }

  let credentials: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(serviceAccountJson);
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('Invalid service account object.');
    }
    credentials = parsed as Record<string, unknown>;
  } catch {
    throw new Error('INVALID_FIREBASE_SERVICE_ACCOUNT');
  }

  const projectId =
    typeof credentials.project_id === 'string' ? credentials.project_id : '';
  const clientEmail =
    typeof credentials.client_email === 'string' ? credentials.client_email : '';
  const privateKey =
    typeof credentials.private_key === 'string'
      ? credentials.private_key.replace(/\\n/g, '\n')
      : '';
  if (!projectId || !clientEmail || !privateKey) {
    throw new Error('INVALID_FIREBASE_SERVICE_ACCOUNT');
  }

  const existingApp = getApps().find((app) => app.name === 'iutirla-suite-admin');
  if (existingApp) return existingApp;
  try {
    return initializeApp(
      {
        credential: cert({ projectId, clientEmail, privateKey }),
      },
      'iutirla-suite-admin',
    );
  } catch {
    throw new Error('INVALID_FIREBASE_SERVICE_ACCOUNT');
  }
}

function getFirestoreDatabase() {
  const databaseId = process.env.FIREBASE_DATABASE_ID?.trim() || '(default)';
  return getFirestore(getFirebaseAdminApp(), databaseId);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readBoundedString(
  value: unknown,
  minLength: number,
  maxLength: number,
): string | null {
  if (typeof value !== 'string') return null;
  const normalized = value.trim();
  return normalized.length >= minLength && normalized.length <= maxLength
    ? normalized
    : null;
}

function isAttendanceStatus(value: string): value is AttendanceStatus {
  return ['presente', 'retraso', 'falta_justificada', 'falta_injustificada'].includes(value);
}

function isPermissionReason(value: string): value is PermissionReason {
  return ['Médico', 'Académico', 'Institucional', 'Fuerza Mayor'].includes(value);
}

function isPermissionStatus(value: string): value is PermissionStatus {
  return ['Aprobado', 'En Revisión', 'Rechazado'].includes(value);
}

function isPaymentStatus(value: string): value is PaymentStatus {
  return ['verificado', 'en_revision', 'rechazado'].includes(value);
}

function isControlRecordKind(value: string): value is ControlRecordKind {
  return value === 'attendance' || value === 'permission' || value === 'payment';
}

function controlCollectionName(kind: ControlRecordKind): string {
  if (kind === 'attendance') return 'attendance_records';
  if (kind === 'permission') return 'teacher_permissions';
  return 'payments';
}

function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function parseControlRecordInput(value: unknown): ControlRecordInput | null {
  if (!isRecord(value)) return null;
  const kind = value.kind;

  if (kind === 'attendance') {
    const teacherName = readBoundedString(value.teacherName, 1, 120);
    const idNumber = readBoundedString(value.idNumber, 1, 30);
    const date = readBoundedString(value.date, 10, 10);
    const subject = readBoundedString(value.subject, 1, 120);
    const timeBlock = readBoundedString(value.timeBlock, 1, 40);
    const checkInTime = readBoundedString(value.checkInTime, 1, 20);
    const checkOutTime =
      value.checkOutTime === undefined || value.checkOutTime === ''
        ? undefined
        : readBoundedString(value.checkOutTime, 1, 20);
    const status = readBoundedString(value.status, 1, 32);
    const classroom = readBoundedString(value.classroom, 1, 20);
    const observations =
      value.observations === undefined || value.observations === ''
        ? undefined
        : readBoundedString(value.observations, 1, 500);
    if (
      !teacherName ||
      !idNumber ||
      !date ||
      !isIsoDate(date) ||
      !subject ||
      !timeBlock ||
      !checkInTime ||
      checkOutTime === null ||
      !status ||
      !isAttendanceStatus(status) ||
      !classroom ||
      observations === null
    ) {
      return null;
    }
    return {
      kind,
      teacherName,
      idNumber,
      date,
      subject,
      timeBlock,
      checkInTime,
      ...(checkOutTime ? { checkOutTime } : {}),
      status,
      classroom,
      ...(observations ? { observations } : {}),
    };
  }

  if (kind === 'permission') {
    const teacherName = readBoundedString(value.teacherName, 1, 120);
    const idNumber = readBoundedString(value.idNumber, 1, 30);
    const reasonType = readBoundedString(value.reasonType, 1, 32);
    const details = readBoundedString(value.details, 1, 1000);
    const startDate = readBoundedString(value.startDate, 10, 10);
    const endDate = readBoundedString(value.endDate, 10, 10);
    const affectedSubjects = Array.isArray(value.affectedSubjects)
      ? value.affectedSubjects
          .map((item) => readBoundedString(item, 1, 120))
          .filter((item): item is string => item !== null)
      : [];
    if (
      !teacherName ||
      !idNumber ||
      !reasonType ||
      !isPermissionReason(reasonType) ||
      !details ||
      !startDate ||
      !endDate ||
      !isIsoDate(startDate) ||
      !isIsoDate(endDate) ||
      endDate < startDate ||
      !Array.isArray(value.affectedSubjects) ||
      value.affectedSubjects.length < 1 ||
      value.affectedSubjects.length > 10 ||
      affectedSubjects.length !== value.affectedSubjects.length
    ) {
      return null;
    }
    return {
      kind,
      teacherName,
      idNumber,
      reasonType,
      details,
      startDate,
      endDate,
      affectedSubjects,
    };
  }

  if (kind === 'payment') {
    const studentName = readBoundedString(value.studentName, 1, 120);
    const idNumber = readBoundedString(value.idNumber, 1, 30);
    const referenceNumber = readBoundedString(value.referenceNumber, 1, 40);
    const bankName = readBoundedString(value.bankName, 1, 80);
    const amount =
      typeof value.amount === 'number' && Number.isFinite(value.amount) && value.amount > 0
        ? value.amount
        : null;
    const currency = value.currency === 'VES' || value.currency === 'USD' ? value.currency : null;
    const concept = readBoundedString(value.concept, 1, 200);
    const paymentDate = readBoundedString(value.paymentDate, 10, 10);
    if (
      !studentName ||
      !idNumber ||
      !referenceNumber ||
      !bankName ||
      amount === null ||
      !currency ||
      !concept ||
      !paymentDate ||
      !isIsoDate(paymentDate)
    ) {
      return null;
    }
    return {
      kind,
      studentName,
      idNumber,
      referenceNumber,
      bankName,
      amount,
      currency,
      concept,
      paymentDate,
    };
  }

  return null;
}

function timestampToIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  return typeof value === 'string' ? value : '';
}

function mapControlRecord(
  kind: ControlRecordKind,
  id: string,
  data: Record<string, unknown>,
) {
  const personName =
    kind === 'payment'
      ? typeof data.studentName === 'string'
        ? data.studentName
        : ''
      : typeof data.teacherName === 'string'
        ? data.teacherName
        : '';
  const common = {
    id,
    kind,
    personName,
    status: typeof data.status === 'string' ? data.status : '',
    createdAt: timestampToIso(data.createdAt),
  };

  if (kind === 'attendance') {
    return {
      ...common,
      date: typeof data.date === 'string' ? data.date : '',
      idNumber: typeof data.idNumber === 'string' ? data.idNumber : '',
      subject: typeof data.subject === 'string' ? data.subject : '',
      timeBlock: typeof data.timeBlock === 'string' ? data.timeBlock : '',
      checkInTime: typeof data.checkInTime === 'string' ? data.checkInTime : '',
      checkOutTime: typeof data.checkOutTime === 'string' ? data.checkOutTime : '',
      classroom: typeof data.classroom === 'string' ? data.classroom : '',
      details: typeof data.observations === 'string' ? data.observations : '',
    };
  }

  if (kind === 'permission') {
    return {
      ...common,
      idNumber: typeof data.idNumber === 'string' ? data.idNumber : '',
      reasonType: typeof data.reasonType === 'string' ? data.reasonType : '',
      details: typeof data.details === 'string' ? data.details : '',
      startDate: typeof data.startDate === 'string' ? data.startDate : '',
      endDate: typeof data.endDate === 'string' ? data.endDate : '',
      affectedSubjects: Array.isArray(data.affectedSubjects) ? data.affectedSubjects : [],
    };
  }

  return {
    ...common,
    idNumber: typeof data.idNumber === 'string' ? data.idNumber : '',
    referenceNumber: typeof data.referenceNumber === 'string' ? data.referenceNumber : '',
    bankName: typeof data.bankName === 'string' ? data.bankName : '',
    amount: typeof data.amount === 'number' ? data.amount : 0,
    currency: data.currency === 'USD' ? 'USD' : 'VES',
    concept: typeof data.concept === 'string' ? data.concept : '',
    paymentDate: typeof data.paymentDate === 'string' ? data.paymentDate : '',
    invoiceNumber: typeof data.invoiceNumber === 'string' ? data.invoiceNumber : '',
  };
}

async function resolveFirebaseOwnerId(session: AuthSession): Promise<string | null> {
  if (session.uid) return session.uid;
  try {
    const user = await getFirebaseAdminAuth(getFirebaseAdminApp()).getUserByEmail(session.email);
    return user.uid;
  } catch (error: unknown) {
    if (isRecord(error) && error.code === 'auth/user-not-found') return null;
    throw error;
  }
}

function safeStringEqual(left: string, right: string): boolean {
  const leftHash = createHash('sha256').update(left).digest();
  const rightHash = createHash('sha256').update(right).digest();
  return timingSafeEqual(leftHash, rightHash);
}

function createSessionToken(
  email: string,
  sessionSecret: string,
  roles: WorkspaceRole[],
  uid?: string,
): AuthSession & { token: string } {
  const expiresAt = Date.now() + SESSION_DURATION_SECONDS * 1000;
  const payload = Buffer.from(JSON.stringify({ email, expiresAt, roles, uid })).toString('base64url');
  const signature = createHmac('sha256', sessionSecret).update(payload).digest('base64url');
  return { email, expiresAt, roles, uid, token: `${payload}.${signature}` };
}

function readAuthSession(
  req: Request,
  sessionSecret: string,
): AuthSession | null {
  const cookie = req
    .get('cookie')
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${AUTH_COOKIE_NAME}=`))
    ?.slice(AUTH_COOKIE_NAME.length + 1);
  if (!cookie) return null;

  const [payload, signature] = cookie.split('.');
  if (!payload || !signature) return null;
  const expectedSignature = createHmac('sha256', sessionSecret).update(payload).digest();
  const receivedSignature = Buffer.from(signature, 'base64url');
  if (
    receivedSignature.length !== expectedSignature.length ||
    !timingSafeEqual(receivedSignature, expectedSignature)
  ) {
    return null;
  }

  try {
    const session = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as AuthSession;
    if (
      typeof session.email !== 'string' ||
      typeof session.expiresAt !== 'number' ||
      session.expiresAt <= Date.now() ||
      !Array.isArray(session.roles) ||
      session.roles.some((role) => !ALL_WORKSPACE_ROLES.includes(role))
    ) {
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

function setAuthCookie(res: Response, token: string, isProduction: boolean): void {
  const secure = isProduction ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `${AUTH_COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_DURATION_SECONDS}${secure}`,
  );
}

function clearAuthCookie(res: Response, isProduction: boolean): void {
  const secure = isProduction ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `${AUTH_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure}`,
  );
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    throw new Error('MISSING_GEMINI_API_KEY');
  }
  return new GoogleGenAI({
    apiKey: apiKey.trim(),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getAssistantProvider(): 'gemini' | 'groq' | 'cloudflare' {
  const provider = process.env.AI_PROVIDER?.trim().toLowerCase() || 'gemini';
  if (provider !== 'gemini' && provider !== 'groq' && provider !== 'cloudflare') {
    throw new Error('INVALID_ASSISTANT_PROVIDER');
  }
  return provider;
}

function getGroqApiKey(): string {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    throw new Error('MISSING_GROQ_API_KEY');
  }
  return apiKey.trim();
}

async function generateWithGroq(
  apiKey: string,
  history: ChatMessageInput[],
  currentRequest: string,
): Promise<string | undefined> {
  const model = process.env.GROQ_MODEL?.trim() || DEFAULT_GROQ_MODEL;
  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: SYSTEM_INSTRUCTION },
        ...history.map((item) => ({
          role: item.role === 'user' ? 'user' : 'assistant',
          content: item.text,
        })),
        { role: 'user', content: currentRequest },
      ],
    }),
  });

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw Object.assign(new Error(`Groq returned an invalid response (${response.status}).`), {
      status: response.status,
    });
  }

  if (!response.ok) {
    throw Object.assign(new Error(`Groq API request failed (${response.status}).`), {
      status: response.status,
    });
  }

  if (!payload || typeof payload !== 'object' || !('choices' in payload)) {
    throw new Error('Groq returned an unexpected response shape.');
  }
  const choices = payload.choices;
  if (!Array.isArray(choices) || !choices[0] || typeof choices[0] !== 'object') {
    return undefined;
  }
  const message = choices[0].message;
  if (!message || typeof message !== 'object' || !('content' in message)) {
    return undefined;
  }
  return typeof message.content === 'string' ? message.content : undefined;
}

function getCloudflareCredentials(): { accountId: string; apiToken: string } {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
  if (!accountId) {
    throw new Error('MISSING_CLOUDFLARE_ACCOUNT_ID');
  }
  if (!apiToken) {
    throw new Error('MISSING_CLOUDFLARE_API_TOKEN');
  }
  return { accountId, apiToken };
}

async function generateWithCloudflare(
  accountId: string,
  apiToken: string,
  history: ChatMessageInput[],
  currentRequest: string,
): Promise<string | undefined> {
  const model = process.env.CLOUDFLARE_MODEL?.trim() || DEFAULT_CLOUDFLARE_MODEL;
  const response = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${model}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messages: [
          { role: 'system', content: SYSTEM_INSTRUCTION },
          ...history.map((item) => ({
            role: item.role === 'user' ? 'user' : 'assistant',
            content: item.text,
          })),
          { role: 'user', content: currentRequest },
        ],
        max_tokens: 1024,
      }),
    },
  );

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw Object.assign(
      new Error(`Cloudflare Workers AI returned an invalid response (${response.status}).`),
      { status: response.status },
    );
  }

  if (!response.ok) {
    throw Object.assign(
      new Error(`Cloudflare Workers AI request failed (${response.status}).`),
      { status: response.status },
    );
  }

  if (!payload || typeof payload !== 'object' || !('result' in payload)) {
    throw new Error('Cloudflare Workers AI returned an unexpected response shape.');
  }
  const result = payload.result;
  if (!result || typeof result !== 'object' || !('response' in result)) {
    return undefined;
  }
  return typeof result.response === 'string' ? result.response : undefined;
}

function getGeminiErrorStatus(err: unknown): number | undefined {
  if (err instanceof ApiError) {
    return err.status;
  }
  if (typeof err === 'object' && err !== null) {
    if ('status' in err && typeof err.status === 'number') {
      return err.status;
    }
    if (
      'error' in err &&
      typeof err.error === 'object' &&
      err.error !== null &&
      'code' in err.error &&
      typeof err.error.code === 'number'
    ) {
      return err.error.code;
    }
  }

  const errorMessage = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(errorMessage) as { error?: { code?: unknown } };
    return typeof parsed.error?.code === 'number' ? parsed.error.code : undefined;
  } catch {
    return undefined;
  }
}

function getMailboxConfig(workspace: WorkspaceRole): MailboxConfig {
  const key: MailboxKey =
    workspace === 'control-studies'
      ? 'control-studies'
      : workspace === 'secretariat'
        ? 'secretariat'
        : 'direction';
  const mailboxSettings: Record<MailboxKey, { envKey: string; fallbackEnvKey: string; label: string }> = {
    direction: {
      envKey: 'DIRECTION_MAILBOX_EMAIL',
      fallbackEnvKey: 'ADMIN_EMAIL',
      label: 'IUTIRLA Dirección / Coordinación',
    },
    'control-studies': {
      envKey: 'CONTROL_STUDIES_MAILBOX_EMAIL',
      fallbackEnvKey: 'CONTROL_STUDIES_EMAILS',
      label: 'IUTIRLA Control de Estudios',
    },
    secretariat: {
      envKey: 'SECRETARIAT_MAILBOX_EMAIL',
      fallbackEnvKey: 'SECRETARIAT_EMAILS',
      label: 'IUTIRLA Secretaría',
    },
  };
  const settings = mailboxSettings[key];
  const configuredEmail =
    process.env[settings.envKey]?.trim() ||
    process.env[settings.fallbackEnvKey]?.split(',')[0]?.trim() ||
    '';
  return { key, email: configuredEmail.toLowerCase(), label: settings.label };
}

function isValidEmail(value: string): boolean {
  return value.length <= 254 && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value);
}

function extractEmailAddress(value: string): string | null {
  const match = value.match(/[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  if (!match) return null;
  const normalized = match[0].toLowerCase();
  return isValidEmail(normalized) ? normalized : null;
}

function readWorkspace(value: unknown): WorkspaceRole | null {
  return typeof value === 'string' && ALL_WORKSPACE_ROLES.includes(value as WorkspaceRole)
    ? (value as WorkspaceRole)
    : null;
}

function getMailWorkspaceAccess(
  req: Request,
  res: Response,
  value: unknown,
): { session: AuthSession; mailbox: MailboxConfig; workspace: WorkspaceRole } | null {
  const sessionSecret = getSessionSecret();
  const session = sessionSecret ? readAuthSession(req, sessionSecret) : null;
  if (!session) {
    res.status(401).json({ error: 'Inicie sesión para acceder al correo institucional.' });
    return null;
  }

  const workspace = readWorkspace(value);
  if (!workspace) {
    res.status(400).json({ error: 'Seleccione un área válida.' });
    return null;
  }
  const currentRoles = getRolesForEmail(session.email);
  if (!session.roles.includes(workspace) || !currentRoles.includes(workspace)) {
    res.status(403).json({ error: 'Su cuenta no tiene acceso al correo de esta área.' });
    return null;
  }

  const mailbox = getMailboxConfig(workspace);
  if (!isValidEmail(mailbox.email)) {
    res.status(503).json({ error: 'El correo institucional de esta área no está configurado.' });
    return null;
  }
  return { session, mailbox, workspace };
}

function getMailOAuthSettings(): {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  encryptionKey: Buffer;
} {
  const clientId = process.env.GMAIL_OAUTH_CLIENT_ID?.trim();
  const clientSecret = process.env.GMAIL_OAUTH_CLIENT_SECRET?.trim();
  const redirectUri = process.env.GMAIL_OAUTH_REDIRECT_URI?.trim();
  const rawEncryptionKey = process.env.GMAIL_TOKEN_ENCRYPTION_KEY?.trim();
  const encryptionKey = rawEncryptionKey ? Buffer.from(rawEncryptionKey, 'base64') : Buffer.alloc(0);
  if (
    !clientId ||
    !clientSecret ||
    !redirectUri ||
    encryptionKey.length !== 32
  ) {
    throw new MailIntegrationError('GMAIL_OAUTH_NOT_CONFIGURED', 503);
  }
  let parsedRedirect: URL;
  try {
    parsedRedirect = new URL(redirectUri);
  } catch {
    throw new MailIntegrationError('GMAIL_OAUTH_NOT_CONFIGURED', 503);
  }
  const isLocalHttp =
    parsedRedirect.protocol === 'http:' &&
    ['localhost', '127.0.0.1'].includes(parsedRedirect.hostname);
  if (
    (parsedRedirect.protocol !== 'https:' && !isLocalHttp) ||
    parsedRedirect.pathname !== '/api/mail/oauth/callback' ||
    parsedRedirect.search !== '' ||
    parsedRedirect.hash !== ''
  ) {
    throw new MailIntegrationError('GMAIL_OAUTH_NOT_CONFIGURED', 503);
  }
  return { clientId, clientSecret, redirectUri, encryptionKey };
}

function createMailOAuthState(
  workspace: WorkspaceRole,
  email: string,
  sessionSecret: string,
): string {
  const state: MailOAuthState = {
    workspace,
    email,
    issuedAt: Date.now(),
    nonce: randomUUID(),
  };
  const payload = Buffer.from(JSON.stringify(state)).toString('base64url');
  const signature = createHmac('sha256', sessionSecret).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}

function readMailOAuthState(
  rawState: string,
  sessionSecret: string,
): MailOAuthState | null {
  const [payload, signature] = rawState.split('.');
  if (!payload || !signature) return null;
  const expected = createHmac('sha256', sessionSecret).update(payload).digest();
  const received = Buffer.from(signature, 'base64url');
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) return null;
  try {
    const state = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as MailOAuthState;
    if (
      !readWorkspace(state.workspace) ||
      typeof state.email !== 'string' ||
      typeof state.issuedAt !== 'number' ||
      Date.now() - state.issuedAt > 10 * 60 * 1000 ||
      state.issuedAt > Date.now() + 30_000 ||
      typeof state.nonce !== 'string'
    ) {
      return null;
    }
    return state;
  } catch {
    return null;
  }
}

function encryptMailRefreshToken(token: string, key: Buffer) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()]);
  return {
    iv: iv.toString('base64'),
    authTag: cipher.getAuthTag().toString('base64'),
    ciphertext: encrypted.toString('base64'),
  };
}

function decryptMailRefreshToken(
  value: Record<string, unknown>,
  key: Buffer,
): string {
  if (
    typeof value.iv !== 'string' ||
    typeof value.authTag !== 'string' ||
    typeof value.ciphertext !== 'string'
  ) {
    throw new MailIntegrationError('GMAIL_TOKEN_INVALID', 503);
  }
  try {
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(value.iv, 'base64'));
    decipher.setAuthTag(Buffer.from(value.authTag, 'base64'));
    return Buffer.concat([
      decipher.update(Buffer.from(value.ciphertext, 'base64')),
      decipher.final(),
    ]).toString('utf8');
  } catch {
    throw new MailIntegrationError('GMAIL_TOKEN_INVALID', 503);
  }
}

async function getStoredMailRefreshToken(mailbox: MailboxConfig): Promise<string> {
  let settings;
  try {
    settings = getMailOAuthSettings();
  } catch (error: unknown) {
    if (error instanceof MailIntegrationError) throw error;
    throw new MailIntegrationError('GMAIL_OAUTH_NOT_CONFIGURED', 503);
  }
  let document;
  try {
    document = await getFirestoreDatabase()
      .collection('system_integrations')
      .doc(`gmail_${mailbox.key}`)
      .get();
  } catch {
    throw new MailIntegrationError('FIREBASE_UNAVAILABLE', 503);
  }
  const stored = document.data();
  if (!document.exists || !stored) {
    throw new MailIntegrationError('GMAIL_MAILBOX_NOT_CONNECTED', 409);
  }
  if (typeof stored.email !== 'string' || stored.email.toLowerCase() !== mailbox.email) {
    throw new MailIntegrationError('GMAIL_MAILBOX_IDENTITY_MISMATCH', 503);
  }
  return decryptMailRefreshToken(stored, settings.encryptionKey);
}

async function getGmailAccessToken(mailbox: MailboxConfig): Promise<string> {
  const settings = getMailOAuthSettings();
  const refreshToken = await getStoredMailRefreshToken(mailbox);
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: settings.clientId,
      client_secret: settings.clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new MailIntegrationError('GMAIL_TOKEN_REFRESH_FAILED', 503);
  }
  if (
    !response.ok ||
    !isRecord(payload) ||
    typeof payload.access_token !== 'string'
  ) {
    const expired = isRecord(payload) && payload.error === 'invalid_grant';
    throw new MailIntegrationError(
      expired ? 'GMAIL_AUTH_REVOKED' : 'GMAIL_TOKEN_REFRESH_FAILED',
      expired ? 409 : 503,
    );
  }
  return payload.access_token;
}

async function gmailApiRequest(
  accessToken: string,
  pathAndQuery: string,
  init?: RequestInit,
): Promise<Record<string, unknown>> {
  const response = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/${pathAndQuery}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init?.headers ?? {}),
    },
  });
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    if (!response.ok) {
      throw new MailIntegrationError('GMAIL_API_REQUEST_FAILED', 502);
    }
    return {};
  }
  if (!response.ok) {
    if (response.status === 401) {
      throw new MailIntegrationError('GMAIL_AUTH_REVOKED', 409);
    }
    if (response.status === 404) {
      throw new MailIntegrationError('GMAIL_MESSAGE_NOT_FOUND', 404);
    }
    if (response.status === 403) {
      throw new MailIntegrationError('GMAIL_API_SCOPE_OR_PERMISSION_ERROR', 503);
    }
    throw new MailIntegrationError('GMAIL_API_REQUEST_FAILED', 502);
  }
  if (!isRecord(payload)) {
    throw new MailIntegrationError('GMAIL_API_INVALID_RESPONSE', 502);
  }
  return payload;
}

function decodeMimeHeader(value: string): string {
  return value.replace(
    /=\?([^?]+)\?([bq])\?([^?]*)\?=/gi,
    (_match, charset: string, encoding: string, content: string) => {
      try {
        const bytes =
          encoding.toLowerCase() === 'b'
            ? Buffer.from(content, 'base64')
            : Buffer.from(
                content
                  .replace(/_/g, ' ')
                  .replace(/=([0-9a-f]{2})/gi, (_hex, code: string) =>
                    String.fromCharCode(parseInt(code, 16)),
                  ),
                'binary',
              );
        return charset.toLowerCase() === 'iso-8859-1' || charset.toLowerCase() === 'windows-1252'
          ? bytes.toString('latin1')
          : bytes.toString('utf8');
      } catch {
        return content;
      }
    },
  );
}

function getGmailHeader(payload: unknown, name: string): string {
  if (!isRecord(payload) || !Array.isArray(payload.headers)) return '';
  const header = payload.headers.find(
    (item) =>
      isRecord(item) &&
      typeof item.name === 'string' &&
      item.name.toLowerCase() === name.toLowerCase() &&
      typeof item.value === 'string',
  );
  return isRecord(header) && typeof header.value === 'string'
    ? decodeMimeHeader(header.value)
    : '';
}

function decodeBase64Url(value: string): string {
  return Buffer.from(value, 'base64url').toString('utf8');
}

function htmlEmailToText(value: string): string {
  return value
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>|<\/(p|div|li|tr|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function extractGmailBody(payload: unknown): string {
  const plainParts: string[] = [];
  const htmlParts: string[] = [];
  const visit = (part: unknown) => {
    if (!isRecord(part)) return;
    const mimeType = typeof part.mimeType === 'string' ? part.mimeType : '';
    const body = isRecord(part.body) ? part.body : {};
    if (typeof body.data === 'string') {
      if (mimeType === 'text/plain') plainParts.push(decodeBase64Url(body.data));
      else if (mimeType === 'text/html') htmlParts.push(decodeBase64Url(body.data));
    }
    if (Array.isArray(part.parts)) part.parts.forEach(visit);
  };
  visit(payload);
  const plain = plainParts.join('\n').trim();
  return (plain || htmlParts.map(htmlEmailToText).join('\n')).slice(0, 40_000);
}

function mapGmailSummary(value: Record<string, unknown>): MailMessageSummary {
  const payload = isRecord(value.payload) ? value.payload : {};
  const labels = Array.isArray(value.labelIds) ? value.labelIds : [];
  return {
    id: typeof value.id === 'string' ? value.id.slice(0, 256) : '',
    threadId: typeof value.threadId === 'string' ? value.threadId.slice(0, 256) : '',
    from: getGmailHeader(payload, 'From').slice(0, 500),
    subject: (getGmailHeader(payload, 'Subject') || '(Sin asunto)').slice(0, 180),
    date: getGmailHeader(payload, 'Date').slice(0, 100),
    snippet: typeof value.snippet === 'string' ? value.snippet.slice(0, 1000) : '',
    unread: labels.includes('UNREAD'),
  };
}

function mapGmailDetail(value: Record<string, unknown>): MailMessageDetail {
  const summary = mapGmailSummary(value);
  const payload = isRecord(value.payload) ? value.payload : {};
  return {
    ...summary,
    to: getGmailHeader(payload, 'To').slice(0, 500),
    replyTo: getGmailHeader(payload, 'Reply-To').slice(0, 500),
    body: extractGmailBody(payload) || summary.snippet,
    rfcMessageId: getGmailHeader(payload, 'Message-ID').slice(0, 500),
    references: getGmailHeader(payload, 'References').slice(0, 2000),
  };
}

function encodeMimeHeader(value: string): string {
  return `=?UTF-8?B?${Buffer.from(value, 'utf8').toString('base64')}?=`;
}

function foldBase64(value: string): string {
  return value.match(/.{1,76}/g)?.join('\r\n') ?? '';
}

async function createMailPdf(title: string, content: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    const document = new PDFDocument({ size: 'A4', margin: 54, bufferPages: false });
    document.on('data', (chunk: Buffer) => chunks.push(chunk));
    document.on('error', reject);
    document.on('end', () => resolve(Buffer.concat(chunks)));
    document.fillColor('#8B0000').font('Helvetica-Bold').fontSize(13)
      .text('IUTIRLA · EXTENSIÓN PUERTO ORDAZ', { align: 'center' });
    document.moveDown(0.35);
    document.moveTo(54, document.y).lineTo(541, document.y).lineWidth(1.5)
      .strokeColor('#8B0000').stroke();
    document.moveDown();
    document.fillColor('#111827').fontSize(14).text(title, { align: 'center' });
    document.moveDown();
    document.font('Helvetica').fontSize(10.5).fillColor('#1f2937')
      .text(content, { align: 'left', lineGap: 3 });
    document.end();
  });
}

function decodeMailAttachment(
  value: unknown,
  filenameValue: unknown,
  contentTypeValue: unknown,
): MailAttachment | null {
  if (typeof value !== 'string') return null;
  if (
    value.length > 8_400_000 ||
    !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)
  ) {
    return null;
  }
  const bytes = Buffer.from(value, 'base64');
  if (
    bytes.length === 0 ||
    bytes.length > 6 * 1024 * 1024 ||
    typeof filenameValue !== 'string'
  ) {
    return null;
  }
  const filename = filenameValue.replace(/[^\w.-]/g, '_').slice(0, 100);
  const extension = path.extname(filename).toLowerCase();
  const contentTypes: Record<string, string> = {
    '.pdf': 'application/pdf',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
  };
  const contentType = contentTypes[extension];
  if (!filename || !contentType || contentTypeValue !== contentType) return null;

  const zipContents =
    extension === '.docx' || extension === '.xlsx'
      ? bytes.toString('latin1').toLowerCase()
      : '';
  const validSignature =
    extension === '.pdf'
      ? bytes.toString('ascii', 0, 5) === '%PDF-'
      : extension === '.png'
        ? bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
        : extension === '.jpg' || extension === '.jpeg'
          ? bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
          : bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
  const validOpenXmlFile =
    extension !== '.docx' && extension !== '.xlsx'
      ? true
      : zipContents.includes('[content_types].xml') &&
        (extension === '.docx'
          ? zipContents.includes('word/document.xml')
          : zipContents.includes('xl/workbook.xml')) &&
        !zipContents.includes('vbaproject.bin');
  return validSignature && validOpenXmlFile ? { bytes, filename, contentType } : null;
}

function parseMailComposition(value: unknown): {
  message: string;
  documentTitle: string;
  documentContent: string;
  attachment?: MailAttachment;
} | null {
  if (!isRecord(value)) return null;
  const message = readBoundedString(value.message, 1, 3000);
  const documentContent =
    typeof value.documentContent === 'string' ? value.documentContent.trim() : '';
  const documentTitle =
    typeof value.documentTitle === 'string' ? value.documentTitle.trim() : '';
  const hasAttachment = typeof value.attachmentBase64 === 'string';
  const attachment = hasAttachment
    ? decodeMailAttachment(
        value.attachmentBase64,
        value.attachmentName,
        value.attachmentContentType,
      )
    : undefined;
  if (
    !message ||
    documentContent.length > 30_000 ||
    documentTitle.length > 160 ||
    (hasAttachment && !attachment) ||
    (attachment && documentContent) ||
    (documentContent.length > 0 && !documentTitle)
  ) {
    return null;
  }
  return {
    message,
    documentTitle,
    documentContent,
    ...(attachment ? { attachment } : {}),
  };
}

function buildRawMail(
  mailbox: MailboxConfig,
  input: MailSendInput,
  attachment?: MailAttachment,
): string {
  const headers = [
    `From: ${encodeMimeHeader(mailbox.label)} <${mailbox.email}>`,
    `To: ${input.to}`,
    ...(input.cc ? [`Cc: ${input.cc}`] : []),
    `Subject: ${encodeMimeHeader(input.subject)}`,
    'MIME-Version: 1.0',
  ];
  if (input.inReplyTo && /^<[^<>\s]+>$/.test(input.inReplyTo)) {
    headers.push(`In-Reply-To: ${input.inReplyTo}`);
  }
  if (input.references && /^[<>\w.@\s-]{1,2000}$/.test(input.references)) {
    headers.push(`References: ${input.references}`);
  }
  if (!attachment) {
    headers.push('Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64');
    return Buffer.from(
      `${headers.join('\r\n')}\r\n\r\n${foldBase64(Buffer.from(input.message, 'utf8').toString('base64'))}`,
      'utf8',
    ).toString('base64url');
  }

  const boundary = `iutirla_${randomUUID().replace(/-/g, '')}`;
  headers.push(`Content-Type: multipart/mixed; boundary="${boundary}"`);
  const body = [
    `--${boundary}`,
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    foldBase64(Buffer.from(input.message, 'utf8').toString('base64')),
    `--${boundary}`,
    `Content-Type: ${attachment.contentType}`,
    `Content-Disposition: attachment; filename="${attachment.filename}"`,
    'Content-Transfer-Encoding: base64',
    '',
    foldBase64(attachment.bytes.toString('base64')),
    `--${boundary}--`,
    '',
  ].join('\r\n');
  return Buffer.from(`${headers.join('\r\n')}\r\n\r\n${body}`, 'utf8').toString('base64url');
}

async function sendGmailMessage(
  mailbox: MailboxConfig,
  input: MailSendInput,
  attachment?: MailAttachment,
): Promise<string> {
  const accessToken = await getGmailAccessToken(mailbox);
  const response = await gmailApiRequest(accessToken, 'messages/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      raw: buildRawMail(mailbox, input, attachment),
      ...(input.threadId ? { threadId: input.threadId } : {}),
    }),
  });
  return typeof response.id === 'string' ? response.id : '';
}

function getDocumentCopyRecipients(workspace: WorkspaceRole): string {
  const recipients = [
    process.env.ADMIN_EMAIL?.trim().toLowerCase() ?? '',
    getMailboxConfig(workspace).email,
  ];
  const uniqueRecipients = [...new Set(recipients)];
  if (!uniqueRecipients.every(isValidEmail)) {
    throw new MailIntegrationError('INSTITUTIONAL_MAIL_RECIPIENTS_NOT_CONFIGURED', 503);
  }
  return uniqueRecipients.join(', ');
}

async function sendControlStudiesRecordNotification(kind: ControlRecordKind): Promise<void> {
  const mailbox = getMailboxConfig('control-studies');
  const recipients = [
    process.env.ADMIN_EMAIL?.trim().toLowerCase() ?? '',
    mailbox.email,
  ];
  const uniqueRecipients = [...new Set(recipients)];
  if (!uniqueRecipients.every(isValidEmail)) {
    throw new MailIntegrationError('INSTITUTIONAL_MAIL_RECIPIENTS_NOT_CONFIGURED', 503);
  }

  const recordLabels: Record<ControlRecordKind, string> = {
    attendance: 'asistencia',
    permission: 'permiso',
    payment: 'pago',
  };
  const appUrl = process.env.RENDER_EXTERNAL_URL?.trim();
  const safeAppUrl =
    appUrl && /^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(appUrl) ? appUrl : '';
  const message = [
    `Se registró nueva información de ${recordLabels[kind]} en Control de Estudios.`,
    '',
    'Este aviso no contiene datos personales. Inicia sesión en la suite con una cuenta autorizada para consultar el registro.',
    ...(safeAppUrl ? ['', safeAppUrl] : []),
  ].join('\n');

  await sendGmailMessage(mailbox, {
    to: uniqueRecipients.join(', '),
    subject: 'Nuevo registro en Control de Estudios',
    message,
  });
}

function getMailApiErrorResponse(error: unknown): { status: number; message: string } {
  if (!(error instanceof MailIntegrationError)) {
    return { status: 500, message: 'No se pudo completar la operación de correo.' };
  }
  const messages: Record<string, string> = {
    GMAIL_OAUTH_NOT_CONFIGURED: 'La conexión Google OAuth aún no está configurada en Render.',
    GMAIL_MAILBOX_NOT_CONNECTED: 'La cuenta de correo de esta área todavía no está conectada.',
    GMAIL_MAILBOX_IDENTITY_MISMATCH: 'La cuenta conectada no coincide con el correo institucional del área.',
    GMAIL_AUTH_REVOKED: 'Google revocó la autorización. Vuelva a conectar la cuenta de esta área.',
    GMAIL_TOKEN_INVALID: 'No se pudo validar la conexión segura del correo.',
    GMAIL_TOKEN_REFRESH_FAILED: 'Google no pudo renovar el acceso. Vuelva a conectar la cuenta.',
    GMAIL_API_SCOPE_OR_PERMISSION_ERROR: 'Google rechazó el acceso a Gmail. Verifique la API y los permisos OAuth configurados.',
    GMAIL_API_REQUEST_FAILED: 'Gmail no pudo completar la solicitud. Intente nuevamente.',
    GMAIL_API_INVALID_RESPONSE: 'Gmail devolvió una respuesta inesperada.',
    GMAIL_MESSAGE_NOT_FOUND: 'No se encontró el mensaje solicitado en esta bandeja.',
    FIREBASE_UNAVAILABLE: 'No se pudo acceder al almacenamiento seguro de la conexión.',
    INSTITUTIONAL_MAIL_RECIPIENTS_NOT_CONFIGURED: 'Los correos institucionales para las copias no están configurados.',
  };
  return {
    status: error.statusCode,
    message: messages[error.message] || 'No se pudo completar la operación de correo.',
  };
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;
  const isProduction =
    process.env.NODE_ENV === 'production' || process.env.npm_lifecycle_event === 'start';

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '9mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'iutirla-suite-api' });
  });

  app.get('/api/auth/session', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const sessionSecret = getSessionSecret();
    if (!sessionSecret) {
      res.status(503).json({ error: 'El acceso institucional aún no está configurado en el servidor.' });
      return;
    }

    const session = readAuthSession(req, sessionSecret);
    if (!session) {
      res.status(401).json({ authenticated: false });
      return;
    }
    const roles = session.roles.filter((role) => getRolesForEmail(session.email).includes(role));
    if (roles.length === 0) {
      res.status(401).json({ authenticated: false });
      return;
    }
    res.json({
      authenticated: true,
      email: session.email,
      expiresAt: session.expiresAt,
      roles,
    });
  });

  app.post('/api/auth/login', authLoginLimiter, (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const authConfig = getAuthConfiguration();
    if (!authConfig) {
      res.status(503).json({ error: 'El acceso institucional aún no está configurado en el servidor.' });
      return;
    }

    const body = (req.body ?? {}) as LoginRequestBody;
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const validEmail = email === authConfig.email.toLowerCase();
    const validPassword = safeStringEqual(password, authConfig.password);
    if (!validEmail || !validPassword) {
      res.status(401).json({ error: 'Correo o contraseña incorrectos.' });
      return;
    }

    const session = createSessionToken(
      authConfig.email,
      authConfig.sessionSecret,
      ALL_WORKSPACE_ROLES,
    );
    setAuthCookie(res, session.token, isProduction);
    res.json({
      authenticated: true,
      email: session.email,
      expiresAt: session.expiresAt,
      roles: session.roles,
    });
  });

  const handleFirebaseLogin = async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const sessionSecret = getSessionSecret();
    if (!sessionSecret) {
      res.status(503).json({ error: 'La autenticación institucional no está configurada en el servidor.' });
      return;
    }

    const body = (req.body ?? {}) as LoginRequestBody;
    const idToken = typeof body.idToken === 'string' ? body.idToken.trim() : '';
    if (!idToken || idToken.length > 12000) {
      res.status(400).json({ error: 'No se recibió un token de acceso Firebase válido.' });
      return;
    }

    try {
      const decodedToken = await getFirebaseAdminAuth(getFirebaseAdminApp()).verifyIdToken(
        idToken,
        true,
      );
      const email = decodedToken.email?.trim().toLowerCase();
      const signInProvider = decodedToken.firebase?.sign_in_provider;
      if (
        !email ||
        decodedToken.email_verified !== true ||
        (signInProvider !== 'google.com' && signInProvider !== 'password')
      ) {
        res.status(403).json({
          error: 'Use una cuenta Google o Firebase con correo verificado y autorizada.',
        });
        return;
      }

      const roles = getRolesForEmail(email);
      if (roles.length === 0) {
        res.status(403).json({ error: 'Esta cuenta no tiene acceso autorizado a la suite.' });
        return;
      }

      const session = createSessionToken(email, sessionSecret, roles, decodedToken.uid);
      setAuthCookie(res, session.token, isProduction);
      res.json({
        authenticated: true,
        email: session.email,
        expiresAt: session.expiresAt,
        roles: session.roles,
      });
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      if (
        errorMessage === 'MISSING_FIREBASE_SERVICE_ACCOUNT' ||
        errorMessage === 'INVALID_FIREBASE_SERVICE_ACCOUNT'
      ) {
        res.status(503).json({
          error: 'La autenticación Firebase todavía no está configurada correctamente en Render.',
        });
        return;
      }
      console.error('[auth/firebase] Firebase token verification failed:', errorMessage);
      res.status(401).json({ error: 'No se pudo validar la sesión Firebase. Vuelva a iniciar sesión.' });
    }
  };

  app.post('/api/auth/firebase', authLoginLimiter, handleFirebaseLogin);
  app.post('/api/auth/google', authLoginLimiter, handleFirebaseLogin);

  app.post('/api/auth/logout', (_req: Request, res: Response) => {
    clearAuthCookie(res, isProduction);
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true });
  });

  const requireAuth = (req: Request, res: Response, next: NextFunction) => {
    const sessionSecret = getSessionSecret();
    if (!sessionSecret) {
      res.status(503).json({ error: 'El acceso institucional aún no está configurado en el servidor.' });
      return;
    }
    const session = readAuthSession(req, sessionSecret);
    if (
      !session ||
      !session.roles.some((role) => getRolesForEmail(session.email).includes(role))
    ) {
      res.status(401).json({ error: 'Inicie sesión para continuar.' });
      return;
    }
    next();
  };

  const requireRoles = (...allowedRoles: WorkspaceRole[]) =>
    (req: Request, res: Response, next: NextFunction) => {
      const sessionSecret = getSessionSecret();
      if (!sessionSecret) {
        res.status(503).json({ error: 'El acceso institucional aún no está configurado en el servidor.' });
        return;
      }
      const session = readAuthSession(req, sessionSecret);
      if (!session) {
        res.status(401).json({ error: 'Inicie sesión para continuar.' });
        return;
      }
      const currentRoles = getRolesForEmail(session.email);
      if (
        !allowedRoles.some(
          (role) => session.roles.includes(role) && currentRoles.includes(role),
        )
      ) {
        res.status(403).json({ error: 'Su cuenta no tiene permisos para esta operación.' });
        return;
      }
      next();
    };

  app.get(
    '/api/control-studies/records',
    requireRoles('control-studies', 'direction'),
    async (_req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'private, no-store');
      try {
        const db = getFirestoreDatabase();
        const collections: Array<{ kind: ControlRecordKind; name: string }> = [
          { kind: 'attendance', name: 'attendance_records' },
          { kind: 'permission', name: 'teacher_permissions' },
          { kind: 'payment', name: 'payments' },
        ];
        const snapshots = await Promise.all(
          collections.map(({ name }) =>
            db.collection(name).orderBy('createdAt', 'desc').limit(200).get(),
          ),
        );
        const records = snapshots.flatMap((snapshot, index) =>
          snapshot.docs.map((document) =>
            mapControlRecord(
              collections[index].kind,
              document.id,
              document.data() as Record<string, unknown>,
            ),
          ),
        );
        records.sort((left, right) => right.createdAt.localeCompare(left.createdAt));
        res.json({ records });
      } catch (error: unknown) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        console.error('[control-studies] Failed to read records:', errorMessage);
        const status =
          errorMessage === 'MISSING_FIREBASE_SERVICE_ACCOUNT' ||
          errorMessage === 'INVALID_FIREBASE_SERVICE_ACCOUNT'
            ? 503
            : 500;
        res.status(status).json({
          error:
            status === 503
              ? 'Firebase aún no está configurado correctamente en el servidor.'
              : 'No se pudieron cargar los registros de Control de Estudios.',
        });
      }
    },
  );

  app.post(
    '/api/control-studies/records',
    requireRoles('control-studies', 'direction'),
    async (req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'private, no-store');
      const input = parseControlRecordInput(req.body);
      if (!input) {
        res.status(400).json({ error: 'Revise los campos e intente nuevamente.' });
        return;
      }
      const sessionSecret = getSessionSecret();
      const session = sessionSecret ? readAuthSession(req, sessionSecret) : null;
      if (!session) {
        res.status(401).json({ error: 'Inicie sesión para continuar.' });
        return;
      }

      const id = randomUUID();
      try {
        const app = getFirebaseAdminApp();
        const ownerId = await resolveFirebaseOwnerId(session);
        if (!ownerId) {
          res.status(403).json({
            error: 'Esta cuenta debe estar registrada en Firebase Authentication para crear registros.',
          });
          return;
        }

        const db = getFirestoreDatabase();
        const createdAt = new Date().toISOString();
        let collectionName: string;
        let firestoreRecord: Record<string, unknown>;
        if (input.kind === 'attendance') {
          collectionName = 'attendance_records';
          const { kind: _kind, ...attendance } = input;
          firestoreRecord = {
            ...attendance,
            id,
            ownerId,
            createdAt: FieldValue.serverTimestamp(),
          };
        } else if (input.kind === 'permission') {
          collectionName = 'teacher_permissions';
          const { kind: _kind, ...permission } = input;
          firestoreRecord = {
            ...permission,
            id,
            ownerId,
            status: 'En Revisión',
            submittedAt: createdAt,
            createdAt: FieldValue.serverTimestamp(),
          };
        } else {
          collectionName = 'payments';
          const { kind: _kind, ...payment } = input;
          firestoreRecord = {
            ...payment,
            id,
            ownerId,
            status: 'en_revision',
            invoiceNumber: '',
            createdAt: FieldValue.serverTimestamp(),
          };
        }
        await db.collection(collectionName).doc(id).create(firestoreRecord);
        let notification: { sent: boolean; error?: string } = { sent: true };
        try {
          await sendControlStudiesRecordNotification(input.kind);
        } catch (notificationError: unknown) {
          const failure = getMailApiErrorResponse(notificationError);
          notification = { sent: false, error: failure.message };
          console.error(
            '[control-studies/notification] Failed to send record notification:',
            notificationError instanceof MailIntegrationError
              ? notificationError.message
              : 'Unexpected Gmail API error',
          );
        }
        res.status(201).json({
          record: mapControlRecord(input.kind, id, {
            ...firestoreRecord,
            createdAt,
          }),
          notification,
        });
      } catch (error: unknown) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        console.error('[control-studies] Failed to save record:', errorMessage);
        const status =
          errorMessage === 'MISSING_FIREBASE_SERVICE_ACCOUNT' ||
          errorMessage === 'INVALID_FIREBASE_SERVICE_ACCOUNT'
            ? 503
            : 500;
        res.status(status).json({
          error:
            status === 503
              ? 'Firebase aún no está configurado correctamente en el servidor.'
              : 'No se pudo guardar el registro. Intente nuevamente.',
        });
      }
    },
  );

  app.patch(
    '/api/control-studies/records/:kind/:id/status',
    requireRoles('control-studies', 'direction'),
    async (req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'private, no-store');
      const kind = req.params.kind;
      const id = req.params.id;
      const body = isRecord(req.body) ? req.body : {};
      const status = readBoundedString(body.status, 1, 32);
      if (!isControlRecordKind(kind) || !/^[a-zA-Z0-9_-]{1,128}$/.test(id) || !status) {
        res.status(400).json({ error: 'El identificador o estado del registro no es válido.' });
        return;
      }

      if (
        (kind === 'attendance' && !isAttendanceStatus(status)) ||
        (kind === 'permission' && !isPermissionStatus(status)) ||
        (kind === 'payment' && !isPaymentStatus(status))
      ) {
        res.status(400).json({ error: 'El estado no es válido para este tipo de registro.' });
        return;
      }

      const invoiceNumber =
        kind === 'payment' && status === 'verificado'
          ? readBoundedString(body.invoiceNumber, 1, 64)
          : null;
      if (kind === 'payment' && status === 'verificado' && !invoiceNumber) {
        res.status(400).json({
          error: 'Ingrese el número de factura emitido por la institución para verificar el pago.',
        });
        return;
      }

      try {
        const document = getFirestoreDatabase()
          .collection(controlCollectionName(kind))
          .doc(id);
        const current = await document.get();
        const record = current.data() as Record<string, unknown> | undefined;
        if (!current.exists || !record) {
          res.status(404).json({ error: 'No se encontró el registro solicitado.' });
          return;
        }

        const update: Record<string, unknown> = { status };
        if (kind !== 'attendance') update.updatedAt = FieldValue.serverTimestamp();
        if (kind === 'payment' && status === 'verificado') {
          update.invoiceNumber = invoiceNumber;
          update.verifiedAt = new Date().toISOString();
        }
        await document.update(update);
        res.json({
          id,
          kind,
          status,
          updatedAt: new Date().toISOString(),
        });
      } catch (error: unknown) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        console.error('[control-studies] Failed to update record status:', errorMessage);
        const statusCode =
          errorMessage === 'MISSING_FIREBASE_SERVICE_ACCOUNT' ||
          errorMessage === 'INVALID_FIREBASE_SERVICE_ACCOUNT'
            ? 503
            : 500;
        res.status(statusCode).json({
          error:
            statusCode === 503
              ? 'Firebase aún no está configurado correctamente en el servidor.'
              : 'No se pudo actualizar el estado del registro.',
        });
      }
    },
  );

  app.get('/api/mail/status', requireAuth, mailReadLimiter, async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'private, no-store');
    const access = getMailWorkspaceAccess(req, res, req.query.workspace);
    if (!access) return;
    let oauthConfigured = true;
    try {
      getMailOAuthSettings();
    } catch {
      oauthConfigured = false;
    }
    if (!oauthConfigured) {
      res.json({
        oauthConfigured: false,
        connected: false,
        mailboxEmail: access.mailbox.email,
      });
      return;
    }
    try {
      const document = await getFirestoreDatabase()
        .collection('system_integrations')
        .doc(`gmail_${access.mailbox.key}`)
        .get();
      const stored = document.data();
      res.json({
        oauthConfigured: true,
        connected:
          document.exists &&
          typeof stored?.email === 'string' &&
          stored.email.toLowerCase() === access.mailbox.email,
        mailboxEmail: access.mailbox.email,
      });
    } catch {
      res.status(503).json({
        error: 'No se pudo consultar la conexión de correo en el almacenamiento seguro.',
      });
    }
  });

  app.get('/api/mail/connect', requireAuth, mailReadLimiter, (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const access = getMailWorkspaceAccess(req, res, req.query.workspace);
    if (!access) return;
    let settings;
    try {
      settings = getMailOAuthSettings();
    } catch {
      res.status(503).json({
        error: 'Configure OAuth de Gmail y la clave de cifrado en Render antes de conectar cuentas.',
      });
      return;
    }
    const sessionSecret = getSessionSecret();
    if (!sessionSecret) {
      res.status(503).json({ error: 'La sesión institucional no está configurada.' });
      return;
    }
    const authorizationUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    authorizationUrl.search = new URLSearchParams({
      client_id: settings.clientId,
      redirect_uri: settings.redirectUri,
      response_type: 'code',
      scope:
        'openid email https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/gmail.send',
      access_type: 'offline',
      prompt: 'consent select_account',
      include_granted_scopes: 'true',
      state: createMailOAuthState(access.workspace, access.session.email, sessionSecret),
    }).toString();
    res.json({ authorizationUrl: authorizationUrl.toString() });
  });

  app.get('/api/mail/oauth/callback', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const sessionSecret = getSessionSecret();
    const state =
      sessionSecret && typeof req.query.state === 'string'
        ? readMailOAuthState(req.query.state, sessionSecret)
        : null;
    const redirectBack = (result: string, workspace?: WorkspaceRole) => {
      const configuredRedirect = process.env.GMAIL_OAUTH_REDIRECT_URI?.trim();
      let destination = '/';
      try {
        if (configuredRedirect) destination = new URL('/', configuredRedirect).toString();
      } catch {
        destination = '/';
      }
      const url = new URL(destination, 'http://localhost');
      url.searchParams.set('mailStatus', result);
      if (workspace) url.searchParams.set('workspace', workspace);
      res.redirect(url.origin === 'http://localhost' ? `${url.pathname}${url.search}` : url.toString());
    };

    if (!state || !sessionSecret) {
      redirectBack('invalid_state');
      return;
    }
    const currentRoles = getRolesForEmail(state.email);
    if (!currentRoles.includes(state.workspace)) {
      redirectBack('not_authorized', state.workspace);
      return;
    }
    if (typeof req.query.error === 'string') {
      redirectBack('cancelled', state.workspace);
      return;
    }
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    if (!code || code.length > 4096) {
      redirectBack('oauth_error', state.workspace);
      return;
    }

    const mailbox = getMailboxConfig(state.workspace);
    try {
      const settings = getMailOAuthSettings();
      const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: settings.clientId,
          client_secret: settings.clientSecret,
          redirect_uri: settings.redirectUri,
          grant_type: 'authorization_code',
        }),
      });
      let tokenPayload: unknown;
      try {
        tokenPayload = await tokenResponse.json();
      } catch {
        redirectBack('oauth_error', state.workspace);
        return;
      }
      if (
        !tokenResponse.ok ||
        !isRecord(tokenPayload) ||
        typeof tokenPayload.access_token !== 'string'
      ) {
        redirectBack('oauth_error', state.workspace);
        return;
      }

      const profileResponse = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
        headers: { Authorization: `Bearer ${tokenPayload.access_token}` },
      });
      let profile: unknown;
      try {
        profile = await profileResponse.json();
      } catch {
        redirectBack('oauth_error', state.workspace);
        return;
      }
      if (
        !profileResponse.ok ||
        !isRecord(profile) ||
        typeof profile.email !== 'string' ||
        profile.email.toLowerCase() !== mailbox.email ||
        profile.email_verified !== true
      ) {
        redirectBack('wrong_account', state.workspace);
        return;
      }

      let refreshToken =
        typeof tokenPayload.refresh_token === 'string' ? tokenPayload.refresh_token : '';
      if (!refreshToken) {
        const existing = await getFirestoreDatabase()
          .collection('system_integrations')
          .doc(`gmail_${mailbox.key}`)
          .get();
        const existingData = existing.data();
        if (existing.exists && existingData && existingData.email === mailbox.email) {
          refreshToken = decryptMailRefreshToken(existingData, settings.encryptionKey);
        }
      }
      if (!refreshToken) {
        redirectBack('reauthorize', state.workspace);
        return;
      }

      await getFirestoreDatabase()
        .collection('system_integrations')
        .doc(`gmail_${mailbox.key}`)
        .set({
          email: mailbox.email,
          ...encryptMailRefreshToken(refreshToken, settings.encryptionKey),
          updatedAt: FieldValue.serverTimestamp(),
        });
      redirectBack('connected', state.workspace);
    } catch (error: unknown) {
      console.error(
        '[mail/oauth] Connection failed:',
        error instanceof MailIntegrationError ? error.message : 'Unexpected OAuth connection error',
      );
      redirectBack('connection_error', state.workspace);
    }
  });

  app.get('/api/mail/messages', requireAuth, mailReadLimiter, async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'private, no-store');
    const access = getMailWorkspaceAccess(req, res, req.query.workspace);
    if (!access) return;
    try {
      const accessToken = await getGmailAccessToken(access.mailbox);
      const list = await gmailApiRequest(
        accessToken,
        'messages?labelIds=INBOX&maxResults=25',
      );
      const messageRefs = Array.isArray(list.messages)
        ? list.messages.filter(
            (item): item is Record<string, unknown> =>
              isRecord(item) && typeof item.id === 'string',
          )
        : [];
      const messages = await Promise.all(
        messageRefs.map(async (item) => {
          const detail = await gmailApiRequest(
            accessToken,
            `messages/${encodeURIComponent(item.id as string)}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date`,
          );
          return mapGmailSummary(detail);
        }),
      );
      res.json({ messages });
    } catch (error: unknown) {
      const failure = getMailApiErrorResponse(error);
      if (failure.status >= 500) {
        console.error(
          '[mail/inbox] Failed to load messages:',
          error instanceof MailIntegrationError ? error.message : 'Unexpected Gmail API error',
        );
      }
      res.status(failure.status).json({ error: failure.message });
    }
  });

  app.get('/api/mail/messages/:id', requireAuth, mailReadLimiter, async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'private, no-store');
    const access = getMailWorkspaceAccess(req, res, req.query.workspace);
    if (!access) return;
    const id = req.params.id;
    if (!/^[A-Za-z0-9_-]{1,256}$/.test(id)) {
      res.status(400).json({ error: 'El identificador del correo no es válido.' });
      return;
    }
    try {
      const accessToken = await getGmailAccessToken(access.mailbox);
      const detail = await gmailApiRequest(
        accessToken,
        `messages/${encodeURIComponent(id)}?format=full`,
      );
      res.json({ message: mapGmailDetail(detail) });
    } catch (error: unknown) {
      const failure = getMailApiErrorResponse(error);
      if (failure.status >= 500) {
        console.error(
          '[mail/message] Failed to load message:',
          error instanceof MailIntegrationError ? error.message : 'Unexpected Gmail API error',
        );
      }
      res.status(failure.status).json({ error: failure.message });
    }
  });

  app.post('/api/mail/send', requireAuth, mailSendLimiter, async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'private, no-store');
    const access = getMailWorkspaceAccess(req, res, req.body?.workspace);
    if (!access) return;
    const body = isRecord(req.body) ? req.body : {};
    const to = readBoundedString(body.to, 3, 254);
    const subject = readBoundedString(body.subject, 1, 180);
    const composition = parseMailComposition(body);
    if (
      !to ||
      !isValidEmail(to) ||
      !subject ||
      /[\r\n]/.test(subject) ||
      !composition
    ) {
      res.status(400).json({
        error: 'Indique un destinatario válido, asunto y mensaje; los adjuntos permitidos son PDF, DOCX, XLSX, JPG o PNG de hasta 6 MB.',
      });
      return;
    }
    try {
      let attachment = composition.attachment;
      if (!attachment && composition.documentContent) {
        attachment = {
          bytes: await createMailPdf(composition.documentTitle, composition.documentContent),
          filename: `${composition.documentTitle.replace(/[^\w.-]/g, '_').slice(0, 80) || 'documento'}.pdf`,
          contentType: 'application/pdf',
        };
        if (attachment.bytes.length > 6 * 1024 * 1024) {
          res.status(400).json({ error: 'El documento generado excede el límite de 6 MB.' });
          return;
        }
      }
      const messageId = await sendGmailMessage(
        access.mailbox,
        {
          to,
          ...(attachment || composition.documentContent
            ? { cc: getDocumentCopyRecipients(access.workspace) }
            : {}),
          subject,
          message: composition.message,
        },
        attachment,
      );
      res.json({ ok: true, messageId });
    } catch (error: unknown) {
      const failure = getMailApiErrorResponse(error);
      console.error(
        '[mail/send] Failed to send message:',
        error instanceof MailIntegrationError ? error.message : 'Unexpected Gmail API error',
      );
      res.status(failure.status).json({ error: failure.message });
    }
  });

  app.post(
    '/api/mail/messages/:id/reply',
    requireAuth,
    mailSendLimiter,
    async (req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'private, no-store');
      const access = getMailWorkspaceAccess(req, res, req.body?.workspace);
      if (!access) return;
      const id = req.params.id;
      if (!/^[A-Za-z0-9_-]{1,256}$/.test(id)) {
        res.status(400).json({ error: 'El identificador del correo no es válido.' });
        return;
      }
      const composition = parseMailComposition(req.body);
      if (!composition) {
        res.status(400).json({
          error: 'Escriba una respuesta breve y adjunte, si lo requiere, un PDF, DOCX, XLSX, JPG o PNG válido de hasta 6 MB.',
        });
        return;
      }
      try {
        const accessToken = await getGmailAccessToken(access.mailbox);
        const original = await gmailApiRequest(
          accessToken,
          `messages/${encodeURIComponent(id)}?format=full`,
        );
        const originalDetail = mapGmailDetail(original);
        const recipient = extractEmailAddress(originalDetail.replyTo || originalDetail.from);
        if (!recipient) {
          res.status(400).json({ error: 'El remitente original no tiene una dirección de correo válida.' });
          return;
        }
        const subject = /^re:/i.test(originalDetail.subject)
          ? originalDetail.subject
          : `Re: ${originalDetail.subject}`;
        let attachment = composition.attachment;
        if (!attachment && composition.documentContent) {
          attachment = {
            bytes: await createMailPdf(composition.documentTitle, composition.documentContent),
            filename: `${composition.documentTitle.replace(/[^\w.-]/g, '_').slice(0, 80) || 'documento'}.pdf`,
            contentType: 'application/pdf',
          };
          if (attachment.bytes.length > 6 * 1024 * 1024) {
            res.status(400).json({ error: 'El documento generado excede el límite de 6 MB.' });
            return;
          }
        }
        const references = [originalDetail.references, originalDetail.rfcMessageId]
          .filter((value) => value && /^<[^<>\s]+>$/.test(value))
          .join(' ')
          .slice(0, 2000);
        const messageId = await sendGmailMessage(
          access.mailbox,
          {
            to: recipient,
            subject,
            message: composition.message,
            threadId: originalDetail.threadId,
            inReplyTo: originalDetail.rfcMessageId,
            references,
          },
          attachment,
        );
        res.json({ ok: true, messageId });
      } catch (error: unknown) {
        const failure = getMailApiErrorResponse(error);
        console.error(
          '[mail/reply] Failed to reply:',
          error instanceof MailIntegrationError ? error.message : 'Unexpected Gmail API error',
        );
        res.status(failure.status).json({ error: failure.message });
      }
    },
  );

  app.post('/api/assistant/chat', requireAuth, assistantChatLimiter, async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as ChatRequestBody;
      const rawMessage = typeof body.message === 'string' ? body.message.trim() : '';

      if (!rawMessage) {
        res.status(400).json({ error: 'Debe ingresar una consulta o instrucción para el asistente.' });
        return;
      }
      if (rawMessage.length > 8000) {
        res.status(400).json({ error: 'El mensaje excede el límite permitido de 8.000 caracteres.' });
        return;
      }

      const rawHistory = Array.isArray(body.history) ? body.history : [];
      const sanitizedHistory: ChatMessageInput[] = rawHistory
        .filter((item): item is ChatMessageInput => {
          if (!item || typeof item !== 'object') return false;
          const candidate = item as Record<string, unknown>;
          return (
            (candidate.role === 'user' || candidate.role === 'model') &&
            typeof candidate.text === 'string' &&
            candidate.text.trim().length > 0
          );
        })
        .slice(-16)
        .map((item) => ({
          role: item.role,
          text: item.text.slice(0, 8000),
        }));

      const workspaceContext =
        typeof body.workspaceContext === 'string' && body.workspaceContext.trim()
          ? body.workspaceContext.trim().slice(0, 2000)
          : '';

      const conversationHistory = sanitizedHistory
        .map((item) => `${item.role === 'user' ? 'Usuario' : 'Asistente'}: ${item.text}`)
        .join('\n\n');
      const currentRequest = workspaceContext
        ? `Contexto operativo actual del sistema:\n${workspaceContext}\n\nSolicitud del usuario:\n${rawMessage}`
        : rawMessage;
      const input = conversationHistory
        ? `${conversationHistory}\n\nUsuario: ${currentRequest}`
        : currentRequest;

      let generatedText: string | undefined;
      const provider = getAssistantProvider();
      if (provider === 'cloudflare') {
        const { accountId, apiToken } = getCloudflareCredentials();
        generatedText = await generateWithCloudflare(
          accountId,
          apiToken,
          sanitizedHistory,
          currentRequest,
        );
      } else if (provider === 'groq') {
        generatedText = await generateWithGroq(
          getGroqApiKey(),
          sanitizedHistory,
          currentRequest,
        );
      } else {
        const ai = getGeminiClient();
        const contents = [
          ...sanitizedHistory.map((item) => ({
            role: item.role,
            parts: [{ text: item.text }],
          })),
          {
            role: 'user' as const,
            parts: [{ text: currentRequest }],
          },
        ];

        const generateWithModel = async (model: string): Promise<string | undefined> => {
          try {
            const response = await ai.interactions.create({
              model,
              input,
              system_instruction: SYSTEM_INSTRUCTION,
              store: false,
            });
            return response.output_text;
          } catch (err: unknown) {
            const errorStatus = getGeminiErrorStatus(err);
            const errorMessage = err instanceof Error ? err.message : String(err);
            console.error(
              `[assistant/chat] ${model} Interactions API error (${errorStatus ?? 'unknown'}):`,
              errorMessage,
            );
            if (errorStatus === undefined || ![400, 404, 405].includes(errorStatus)) {
              throw err;
            }

            console.warn(
              `[assistant/chat] Retrying ${model} with generateContent after Interactions API returned ${errorStatus}.`,
            );
            try {
              const fallbackResponse = await ai.models.generateContent({
                model,
                contents,
                config: {
                  systemInstruction: SYSTEM_INSTRUCTION,
                },
              });
              return fallbackResponse.text;
            } catch (fallbackError: unknown) {
              const fallbackStatus = getGeminiErrorStatus(fallbackError);
              const fallbackMessage =
                fallbackError instanceof Error ? fallbackError.message : String(fallbackError);
              console.error(
                `[assistant/chat] ${model} generateContent error (${fallbackStatus ?? 'unknown'}):`,
                fallbackMessage,
              );
              throw fallbackError;
            }
          }
        };

        const models = [PRIMARY_GEMINI_MODEL, ...FALLBACK_GEMINI_MODELS];
        for (let index = 0; index < models.length; index += 1) {
          const model = models[index];
          try {
            generatedText = await generateWithModel(model);
            break;
          } catch (err: unknown) {
            if (getGeminiErrorStatus(err) !== 503 || index === models.length - 1) {
              throw err;
            }
            console.warn(
              `[assistant/chat] ${model} is unavailable; trying ${models[index + 1]}.`,
            );
          }
        }
      }

      const replyText = generatedText?.trim();
      if (!replyText) {
        res.status(502).json({
          error: 'El proveedor de IA no devolvió contenido textual en esta respuesta.',
        });
        return;
      }

      res.json({ reply: replyText });
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      const status = getGeminiErrorStatus(err);
      const configuredProvider = process.env.AI_PROVIDER?.trim().toLowerCase();
      const providerName =
        configuredProvider === 'groq'
          ? 'Groq'
          : configuredProvider === 'cloudflare'
            ? 'Cloudflare Workers AI'
            : 'Gemini';

      if (errorMessage === 'MISSING_GEMINI_API_KEY') {
        res.status(503).json({
          error:
            'No se ha configurado GEMINI_API_KEY en el entorno del servidor. Guarde la clave como secreto en Render para habilitar el Asistente IA.',
        });
        return;
      }

      if (errorMessage === 'MISSING_GROQ_API_KEY') {
        res.status(503).json({
          error: 'No se ha configurado GROQ_API_KEY en el entorno del servidor. Guarde la clave como secreto en Render.',
        });
        return;
      }

      if (errorMessage === 'MISSING_CLOUDFLARE_ACCOUNT_ID') {
        res.status(503).json({
          error: 'No se ha configurado CLOUDFLARE_ACCOUNT_ID en el entorno del servidor.',
        });
        return;
      }

      if (errorMessage === 'MISSING_CLOUDFLARE_API_TOKEN') {
        res.status(503).json({
          error: 'No se ha configurado CLOUDFLARE_API_TOKEN en el entorno del servidor. Guarde el token como secreto en Render.',
        });
        return;
      }

      if (errorMessage === 'INVALID_ASSISTANT_PROVIDER') {
        res.status(503).json({
          error: 'AI_PROVIDER debe tener el valor "gemini", "groq" o "cloudflare".',
        });
        return;
      }

      if (status === 401 || status === 403) {
        res.status(403).json({
          error: `La clave de ${providerName} fue rechazada o carece de permisos. Verifique su configuración en Render.`,
        });
        return;
      }

      if (status === 429) {
        res.status(429).json({
          error: `${providerName} alcanzó su cuota o límite temporal. Espere e intente nuevamente o revise la cuota del proveedor.`,
        });
        return;
      }

      if (status !== undefined && status >= 500) {
        console.error(`[assistant/chat] ${providerName} API error (${status}):`, errorMessage);
        res.status(503).json({
          error: `El servicio de ${providerName} está temporalmente indisponible. Intente nuevamente en unos instantes.`,
        });
        return;
      }

      console.error('[assistant/chat] Error:', errorMessage);
      res.status(502).json({
        error: `${providerName} no pudo procesar la solicitud. Verifique el mensaje y la configuración del proveedor.`,
      });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build no encontrado. Ejecute npm run build primero.');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`IUTIRLA Suite server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
