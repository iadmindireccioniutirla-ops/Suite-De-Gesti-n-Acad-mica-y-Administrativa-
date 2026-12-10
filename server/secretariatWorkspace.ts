import { getFirestoreDatabase } from './firestore';
import type {
  BulletinNotice,
  CalendarMilestone,
  OfficialDocumentDraft,
} from '../src/types/academic';

export interface SharedSecretariatWorkspace {
  documentDraft: OfficialDocumentDraft;
  milestones: CalendarMilestone[];
  notices: BulletinNotice[];
}

export interface VersionedSecretariatWorkspace {
  workspace: SharedSecretariatWorkspace | null;
  revision: number;
}

const DOCUMENT_TYPES: readonly OfficialDocumentDraft['docType'][] = [
  'Memorando',
  'Circular',
  'Oficio',
  'Acta de Reunión',
  'Informe de Gestión',
  'Comunicado',
];

const MILESTONE_STATUSES: readonly CalendarMilestone['status'][] = [
  'Programado',
  'En curso',
  'Pendiente de fecha',
];

const NOTICE_AUDIENCES: readonly BulletinNotice['audience'][] = [
  'Docentes',
  'Estudiantes',
  'Toda la Comunidad',
];

const NOTICE_PRIORITIES: readonly BulletinNotice['priority'][] = [
  'Ordinario',
  'Prioritario',
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isBoundedString(value: unknown, maxLength: number): value is string {
  return typeof value === 'string' && value.trim().length <= maxLength;
}

function parseDocumentDraft(value: unknown): OfficialDocumentDraft | null {
  if (!isRecord(value) || !DOCUMENT_TYPES.includes(value.docType as OfficialDocumentDraft['docType'])) {
    return null;
  }
  const stringFields = [
    'correlative',
    'cityAndDate',
    'senderOffice',
    'recipient',
    'subject',
    'body',
    'signerName',
    'signerRole',
  ] as const;
  const limits: Record<(typeof stringFields)[number], number> = {
    correlative: 80,
    cityAndDate: 120,
    senderOffice: 160,
    recipient: 240,
    subject: 240,
    body: 20000,
    signerName: 160,
    signerRole: 160,
  };
  if (
    stringFields.some((field) => !isBoundedString(value[field], limits[field])) ||
    typeof value.isConfidential !== 'boolean'
  ) {
    return null;
  }
  return {
    docType: value.docType as OfficialDocumentDraft['docType'],
    correlative: value.correlative as string,
    cityAndDate: value.cityAndDate as string,
    senderOffice: value.senderOffice as string,
    recipient: value.recipient as string,
    subject: value.subject as string,
    body: value.body as string,
    signerName: value.signerName as string,
    signerRole: value.signerRole as string,
    isConfidential: value.isConfidential,
  };
}

function parseMilestones(value: unknown): CalendarMilestone[] | null {
  if (!Array.isArray(value) || value.length > 100) return null;
  const milestones: CalendarMilestone[] = [];
  for (const item of value) {
    if (
      !isRecord(item) ||
      !isBoundedString(item.id, 100) ||
      !item.id.trim() ||
      !isBoundedString(item.phase, 120) ||
      !isBoundedString(item.activity, 1000) ||
      !isBoundedString(item.dateLabel, 120) ||
      !isBoundedString(item.responsible, 160) ||
      !MILESTONE_STATUSES.includes(item.status as CalendarMilestone['status'])
    ) {
      return null;
    }
    milestones.push({
      id: item.id,
      phase: item.phase,
      activity: item.activity,
      dateLabel: item.dateLabel,
      responsible: item.responsible,
      status: item.status as CalendarMilestone['status'],
    });
  }
  return milestones;
}

function parseNotices(value: unknown): BulletinNotice[] | null {
  if (!Array.isArray(value) || value.length > 100) return null;
  const notices: BulletinNotice[] = [];
  for (const item of value) {
    if (
      !isRecord(item) ||
      !isBoundedString(item.id, 100) ||
      !item.id.trim() ||
      !isBoundedString(item.title, 180) ||
      !NOTICE_AUDIENCES.includes(item.audience as BulletinNotice['audience']) ||
      !isBoundedString(item.dateLabel, 120) ||
      !isBoundedString(item.summary, 2000) ||
      !NOTICE_PRIORITIES.includes(item.priority as BulletinNotice['priority'])
    ) {
      return null;
    }
    notices.push({
      id: item.id,
      title: item.title,
      audience: item.audience as BulletinNotice['audience'],
      dateLabel: item.dateLabel,
      summary: item.summary,
      priority: item.priority as BulletinNotice['priority'],
    });
  }
  return notices;
}

export function parseSharedSecretariatWorkspace(
  value: unknown,
): { workspace: SharedSecretariatWorkspace } | { error: string } {
  if (!isRecord(value)) return { error: 'El espacio compartido no es válido.' };
  const documentDraft = parseDocumentDraft(value.documentDraft);
  const milestones = parseMilestones(value.milestones);
  const notices = parseNotices(value.notices);
  if (!documentDraft || !milestones || !notices) {
    return {
      error:
        'El borrador, los hitos o los avisos contienen datos inválidos o superan los límites permitidos.',
    };
  }
  return { workspace: { documentDraft, milestones, notices } };
}

const workspaceRef = () =>
  getFirestoreDatabase().collection('secretariatWorkspaces').doc('shared');

export async function getSharedSecretariatWorkspace(): Promise<VersionedSecretariatWorkspace> {
  const snapshot = await workspaceRef().get();
  if (!snapshot.exists) return { workspace: null, revision: 0 };
  const data = snapshot.data();
  const revision = data?.revision;
  const parsed = parseSharedSecretariatWorkspace(data?.workspace);
  if (!Number.isSafeInteger(revision) || (revision as number) < 1 || !parsed || 'error' in parsed) {
    throw new Error('INVALID_STORED_SECRETARIAT_WORKSPACE');
  }
  return { workspace: parsed.workspace, revision: revision as number };
}

export async function saveSharedSecretariatWorkspace(
  workspace: SharedSecretariatWorkspace,
  expectedRevision: number,
): Promise<{ saved: true; revision: number } | { saved: false; revision: number }> {
  const ref = workspaceRef();
  return getFirestoreDatabase().runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);
    const currentRevision = snapshot.exists ? snapshot.data()?.revision : 0;
    if (!Number.isSafeInteger(currentRevision) || currentRevision !== expectedRevision) {
      return {
        saved: false as const,
        revision: Number.isSafeInteger(currentRevision) ? (currentRevision as number) : -1,
      };
    }
    const revision = currentRevision + 1;
    transaction.set(ref, {
      workspace,
      revision,
      updatedAt: new Date().toISOString(),
    });
    return { saved: true as const, revision };
  });
}
