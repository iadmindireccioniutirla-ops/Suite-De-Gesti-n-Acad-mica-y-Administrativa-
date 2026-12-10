export type ControlRecordKind = 'attendance' | 'permission' | 'payment';
export type ControlRecordStatus =
  | 'presente'
  | 'retraso'
  | 'falta_justificada'
  | 'falta_injustificada'
  | 'En Revisión'
  | 'Aprobado'
  | 'Rechazado'
  | 'en_revision'
  | 'verificado'
  | 'rechazado';

export interface NewControlStudyRecord {
  kind: ControlRecordKind;
  personName: string;
  idNumber: string;
  status: ControlRecordStatus;
  createdAt: string;
  date?: string;
  subject?: string;
  timeBlock?: string;
  checkInTime?: string;
  checkOutTime?: string;
  classroom?: string;
  startDate?: string;
  endDate?: string;
  reasonType?: string;
  affectedSubjects?: string[];
  details?: string;
  referenceNumber?: string;
  bankName?: string;
  amount?: number;
  currency?: 'VES' | 'USD';
  concept?: string;
  paymentDate?: string;
}

const RECORD_KINDS: readonly ControlRecordKind[] = [
  'attendance',
  'permission',
  'payment',
];

const ATTENDANCE_STATUSES = [
  'presente',
  'retraso',
  'falta_justificada',
  'falta_injustificada',
] as const;

const PERMISSION_STATUSES = ['En Revisión', 'Aprobado', 'Rechazado'] as const;
const PAYMENT_STATUSES = ['en_revision', 'verificado', 'rechazado'] as const;
const PERMISSION_REASONS = ['Médico', 'Académico', 'Institucional', 'Fuerza Mayor'] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requiredText(
  value: unknown,
  label: string,
  maxLength: number,
): { value: string } | { error: string } {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > maxLength) {
    return { error: `${label} es obligatorio y no puede superar ${maxLength} caracteres.` };
  }
  return { value: value.trim() };
}

function optionalText(value: unknown, label: string, maxLength: number): string | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value !== 'string' || value.trim().length > maxLength) {
    throw new Error(`${label} no puede superar ${maxLength} caracteres.`);
  }
  return value.trim();
}

function isIsoDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function requiredDate(value: unknown, label: string): { value: string } | { error: string } {
  return isIsoDate(value)
    ? { value }
    : { error: `${label} debe ser una fecha válida.` };
}

export function isControlRecordKind(value: unknown): value is ControlRecordKind {
  return RECORD_KINDS.includes(value as ControlRecordKind);
}

export function parseControlRecordStatus(
  kind: ControlRecordKind,
  value: unknown,
): ControlRecordStatus | null {
  if (kind === 'attendance') {
    return ATTENDANCE_STATUSES.find((status) => status === value) ?? null;
  }
  if (kind === 'permission') {
    return PERMISSION_STATUSES.find((status) => status === value) ?? null;
  }
  return PAYMENT_STATUSES.find((status) => status === value) ?? null;
}

export function requiresInstitutionInvoice(
  kind: ControlRecordKind,
  status: ControlRecordStatus,
): boolean {
  return kind === 'payment' && status === 'verificado';
}

export function parseNewControlStudyRecord(
  value: unknown,
): { record: NewControlStudyRecord } | { error: string } {
  if (!isRecord(value) || !isControlRecordKind(value.kind)) {
    return { error: 'El tipo de registro no es válido.' };
  }
  const kind = value.kind;
  const personField = kind === 'payment' ? 'studentName' : 'teacherName';
  const personLabel = kind === 'payment' ? 'El nombre del estudiante' : 'El nombre del docente';
  const person = requiredText(value[personField], personLabel, 120);
  if ('error' in person) return person;
  const idNumber = requiredText(value.idNumber, 'La identificación', 30);
  if ('error' in idNumber) return idNumber;

  const record: NewControlStudyRecord = {
    kind,
    personName: person.value,
    idNumber: idNumber.value,
    status: kind === 'attendance' ? 'presente' : kind === 'permission' ? 'En Revisión' : 'en_revision',
    createdAt: new Date().toISOString(),
  };

  try {
    if (kind === 'attendance') {
      const date = requiredDate(value.date, 'La fecha');
      if ('error' in date) return date;
      const subject = requiredText(value.subject, 'La asignatura', 120);
      if ('error' in subject) return subject;
      const timeBlock = requiredText(value.timeBlock, 'El bloque horario', 40);
      if ('error' in timeBlock) return timeBlock;
      const checkInTime = requiredText(value.checkInTime, 'La hora de entrada', 20);
      if ('error' in checkInTime) return checkInTime;
      const classroom = requiredText(value.classroom, 'El aula', 20);
      if ('error' in classroom) return classroom;
      const status = parseControlRecordStatus(kind, value.status);
      if (!status) return { error: 'El estado de asistencia no es válido.' };
      record.date = date.value;
      record.subject = subject.value;
      record.timeBlock = timeBlock.value;
      record.checkInTime = checkInTime.value;
      record.checkOutTime = optionalText(value.checkOutTime, 'La hora de salida', 20);
      record.classroom = classroom.value;
      record.details = optionalText(value.observations, 'La observación', 500);
      record.status = status;
    } else if (kind === 'permission') {
      const startDate = requiredDate(value.startDate, 'La fecha inicial');
      if ('error' in startDate) return startDate;
      const endDate = requiredDate(value.endDate, 'La fecha final');
      if ('error' in endDate) return endDate;
      if (endDate.value < startDate.value) {
        return { error: 'La fecha final del permiso no puede ser anterior a la fecha inicial.' };
      }
      if (
        typeof value.reasonType !== 'string' ||
        !PERMISSION_REASONS.some((reason) => reason === value.reasonType)
      ) {
        return { error: 'El tipo de motivo del permiso no es válido.' };
      }
      if (
        !Array.isArray(value.affectedSubjects) ||
        value.affectedSubjects.length === 0 ||
        value.affectedSubjects.length > 30 ||
        value.affectedSubjects.some(
          (subject) => typeof subject !== 'string' || !subject.trim() || subject.length > 120,
        )
      ) {
        return { error: 'Indique al menos una asignatura afectada (máximo 30).'};
      }
      const details = requiredText(value.details, 'El motivo', 1000);
      if ('error' in details) return details;
      record.startDate = startDate.value;
      record.endDate = endDate.value;
      record.reasonType = value.reasonType;
      record.affectedSubjects = value.affectedSubjects.map((subject) => subject.trim());
      record.details = details.value;
    } else {
      const referenceNumber = requiredText(value.referenceNumber, 'La referencia de pago', 40);
      if ('error' in referenceNumber) return referenceNumber;
      const bankName = requiredText(value.bankName, 'El banco emisor', 80);
      if ('error' in bankName) return bankName;
      const paymentDate = requiredDate(value.paymentDate, 'La fecha del pago');
      if ('error' in paymentDate) return paymentDate;
      const amount = typeof value.amount === 'number' ? value.amount : Number(value.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        return { error: 'El monto debe ser un número mayor que cero.' };
      }
      if (value.currency !== 'VES' && value.currency !== 'USD') {
        return { error: 'La moneda debe ser VES o USD.' };
      }
      const concept = requiredText(value.concept, 'El concepto', 200);
      if ('error' in concept) return concept;
      record.referenceNumber = referenceNumber.value;
      record.bankName = bankName.value;
      record.paymentDate = paymentDate.value;
      record.amount = amount;
      record.currency = value.currency;
      record.concept = concept.value;
    }
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : 'El registro contiene datos inválidos.',
    };
  }
  return { record };
}
