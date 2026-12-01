import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock3,
  CreditCard,
  HelpCircle,
  LoaderCircle,
  Plus,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import type { ModuleId } from '../types/academic';

interface ControlStudiesModuleProps {
  onNavigate: (module: ModuleId) => void;
}

type ControlRecordKind = 'attendance' | 'permission' | 'payment';
const CONTROL_RECORD_KINDS: ControlRecordKind[] = ['attendance', 'permission', 'payment'];
type AttendanceStatus = 'presente' | 'retraso' | 'falta_justificada' | 'falta_injustificada';
type PaymentCurrency = 'VES' | 'USD';

interface ControlStudyRecord {
  id: string;
  kind: ControlRecordKind;
  personName: string;
  idNumber?: string;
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
  status: string;
  details?: string;
  referenceNumber?: string;
  bankName?: string;
  amount?: number;
  currency?: PaymentCurrency;
  concept?: string;
  paymentDate?: string;
  invoiceNumber?: string;
  createdAt: string;
}

interface RecordsResponse {
  records?: ControlStudyRecord[];
  error?: string;
}

const OPTIONS = [
  {
    id: 1,
    title: 'Horarios y horas de ingreso',
    description: 'Hora de entrada y horario suministrado para Informática, segundo trimestre.',
    icon: Clock3,
  },
  {
    id: 2,
    title: 'Pagos e instrucciones SAA',
    description: 'Pasos generales para reportar una transferencia y recibir el aval digital.',
    icon: CreditCard,
  },
  {
    id: 3,
    title: 'Mora y materias pendientes',
    description: 'Orientación general y derivación cuando se requiere validación institucional.',
    icon: CalendarDays,
  },
  {
    id: 4,
    title: 'Asistencia, permisos y ayuda',
    description: 'Alcance actual y orientación para el personal docente y autorizado.',
    icon: HelpCircle,
  },
] as const;

const SCHEDULE_ROWS = [
  {
    time: '07:30–08:15',
    monday: 'Organización y Estructura del Computador (15)',
    tuesday: 'Inglés Instrumental II (15)',
    wednesday: 'Matemática II (20)',
    thursday: 'Sin actividad asignada',
    friday: 'Matemática II (20)',
  },
  {
    time: '08:15–09:00',
    monday: 'Organización y Estructura del Computador (15)',
    tuesday: 'Inglés Instrumental II (15)',
    wednesday: 'Matemática II (20)',
    thursday: 'Sin actividad asignada',
    friday: 'Matemática II (20)',
  },
  {
    time: '09:05–09:50',
    monday: 'Inteligencia Emocional (20)',
    tuesday: 'Estructura de Datos (13)',
    wednesday: 'Análisis y Diseño de Sistemas I (16)',
    thursday: 'Análisis y Diseño de Sistemas I (20)',
    friday: 'Programación I (20)',
  },
  {
    time: '09:50–10:35',
    monday: 'Inteligencia Emocional (20)',
    tuesday: 'Estructura de Datos (13)',
    wednesday: 'Análisis y Diseño de Sistemas I (16)',
    thursday: 'Análisis y Diseño de Sistemas I (20)',
    friday: 'Programación I (20)',
  },
  {
    time: '10:40–11:25',
    monday: 'Sin actividad asignada',
    tuesday: 'Organización y Estructura del Computador (15)',
    wednesday: 'Estructura de Datos (13)',
    thursday: 'Programación I (20)',
    friday: 'Inglés Instrumental II (15)',
  },
  {
    time: '11:25–12:10',
    monday: 'Sin actividad asignada',
    tuesday: 'Organización y Estructura del Computador (15)',
    wednesday: 'Estructura de Datos (13)',
    thursday: 'Programación I (20)',
    friday: 'Inglés Instrumental II (15)',
  },
] as const;

export function ControlStudiesModule({ onNavigate }: ControlStudiesModuleProps) {
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [records, setRecords] = useState<ControlStudyRecord[]>([]);
  const [recordsLoading, setRecordsLoading] = useState(false);
  const [recordError, setRecordError] = useState<string | null>(null);
  const [recordNotice, setRecordNotice] = useState<string | null>(null);
  const [recordNoticeWarning, setRecordNoticeWarning] = useState(false);
  const [recordKind, setRecordKind] = useState<ControlRecordKind>('attendance');
  const [personName, setPersonName] = useState('');
  const [idNumber, setIdNumber] = useState('');
  const [attendanceDate, setAttendanceDate] = useState('');
  const [attendanceSubject, setAttendanceSubject] = useState('');
  const [attendanceTimeBlock, setAttendanceTimeBlock] = useState('');
  const [attendanceCheckIn, setAttendanceCheckIn] = useState('');
  const [attendanceCheckOut, setAttendanceCheckOut] = useState('');
  const [attendanceStatus, setAttendanceStatus] = useState<AttendanceStatus>('presente');
  const [attendanceClassroom, setAttendanceClassroom] = useState('');
  const [permissionReason, setPermissionReason] = useState('Médico');
  const [permissionStartDate, setPermissionStartDate] = useState('');
  const [permissionEndDate, setPermissionEndDate] = useState('');
  const [permissionSubjects, setPermissionSubjects] = useState('');
  const [recordDetails, setRecordDetails] = useState('');
  const [paymentReference, setPaymentReference] = useState('');
  const [paymentBank, setPaymentBank] = useState('');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentCurrency, setPaymentCurrency] = useState<PaymentCurrency>('VES');
  const [paymentDate, setPaymentDate] = useState('');
  const [recordSaving, setRecordSaving] = useState(false);
  const [refreshRecords, setRefreshRecords] = useState(0);
  const [recordStatusDrafts, setRecordStatusDrafts] = useState<Record<string, string>>({});
  const [invoiceNumberDrafts, setInvoiceNumberDrafts] = useState<Record<string, string>>({});
  const [recordStatusSavingId, setRecordStatusSavingId] = useState<string | null>(null);

  useEffect(() => {
    if (selectedOption !== 4) return;
    const controller = new AbortController();
    const loadRecords = async () => {
      setRecordsLoading(true);
      setRecordError(null);
      try {
        const response = await fetch('/api/control-studies/records', {
          credentials: 'same-origin',
          cache: 'no-store',
          signal: controller.signal,
        });
        const data = (await response.json()) as RecordsResponse;
        if (!response.ok || !Array.isArray(data.records)) {
          throw new Error(data.error || 'No se pudieron cargar los registros.');
        }
        setRecords(data.records);
      } catch (error: unknown) {
        if (controller.signal.aborted) return;
        setRecordError(
          error instanceof Error ? error.message : 'No se pudieron cargar los registros.',
        );
      } finally {
        if (!controller.signal.aborted) setRecordsLoading(false);
      }
    };
    void loadRecords();
    return () => controller.abort();
  }, [selectedOption, refreshRecords]);

  const handleCreateRecord = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setRecordError(null);
    setRecordNotice(null);
    setRecordSaving(true);
    try {
      const body: Record<string, unknown> = {
        kind: recordKind,
      };
      if (recordKind === 'attendance') {
        body.teacherName = personName;
        body.idNumber = idNumber;
        body.date = attendanceDate;
        body.subject = attendanceSubject;
        body.timeBlock = attendanceTimeBlock;
        body.checkInTime = attendanceCheckIn;
        body.checkOutTime = attendanceCheckOut;
        body.status = attendanceStatus;
        body.classroom = attendanceClassroom;
        body.observations = recordDetails;
      } else if (recordKind === 'permission') {
        body.teacherName = personName;
        body.idNumber = idNumber;
        body.reasonType = permissionReason;
        body.startDate = permissionStartDate;
        body.endDate = permissionEndDate;
        body.details = recordDetails;
        body.affectedSubjects = permissionSubjects
          .split(',')
          .map((subject) => subject.trim())
          .filter(Boolean);
      } else {
        body.studentName = personName;
        body.idNumber = idNumber;
        body.referenceNumber = paymentReference;
        body.bankName = paymentBank;
        body.amount = Number(paymentAmount);
        body.currency = paymentCurrency;
        body.concept = recordDetails;
        body.paymentDate = paymentDate;
      }

      const response = await fetch('/api/control-studies/records', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        cache: 'no-store',
        body: JSON.stringify(body),
      });
      const data = (await response.json()) as {
        error?: string;
        notification?: { sent?: boolean; error?: string };
      };
      if (!response.ok) {
        throw new Error(data.error || 'No se pudo guardar el registro.');
      }

      event.currentTarget.reset();
      setPersonName('');
      setIdNumber('');
      setAttendanceDate('');
      setAttendanceSubject('');
      setAttendanceTimeBlock('');
      setAttendanceCheckIn('');
      setAttendanceCheckOut('');
      setAttendanceStatus('presente');
      setAttendanceClassroom('');
      setPermissionReason('Médico');
      setPermissionStartDate('');
      setPermissionEndDate('');
      setPermissionSubjects('');
      setRecordDetails('');
      setPaymentReference('');
      setPaymentBank('');
      setPaymentAmount('');
      setPaymentCurrency('VES');
      setPaymentDate('');
      if (data.notification?.sent) {
        setRecordNotice('Registro guardado; aviso enviado a Dirección y Control de Estudios.');
        setRecordNoticeWarning(false);
      } else {
        setRecordNotice(
          `Registro guardado, pero no se pudo enviar el aviso a Gmail: ${
            data.notification?.error || 'revise la conexión de Correo Institucional.'
          }`,
        );
        setRecordNoticeWarning(true);
      }
      setRefreshRecords((value) => value + 1);
    } catch (error: unknown) {
      setRecordError(
        error instanceof Error ? error.message : 'No se pudo guardar el registro.',
      );
    } finally {
      setRecordSaving(false);
    }
  };

  const handleUpdateRecordStatus = async (
    event: FormEvent<HTMLFormElement>,
    record: ControlStudyRecord,
  ) => {
    event.preventDefault();
    const statusKey = `${record.kind}:${record.id}`;
    const status = (recordStatusDrafts[statusKey] ?? record.status).trim();
    const invoiceNumber = invoiceNumberDrafts[record.id]?.trim();
    if (record.kind === 'payment' && status === 'verificado' && !invoiceNumber) {
      setRecordError('Ingrese el número de factura emitido por la institución.');
      return;
    }

    setRecordError(null);
    setRecordNotice(null);
    setRecordStatusSavingId(statusKey);
    try {
      const response = await fetch(
        `/api/control-studies/records/${record.kind}/${encodeURIComponent(record.id)}/status`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          cache: 'no-store',
          body: JSON.stringify({ status, invoiceNumber }),
        },
      );
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(data.error || 'No se pudo actualizar el estado.');
      }
      setRecordStatusDrafts((drafts) => {
        const updatedDrafts = { ...drafts };
        delete updatedDrafts[statusKey];
        return updatedDrafts;
      });
      setInvoiceNumberDrafts((drafts) => {
        const updatedDrafts = { ...drafts };
        delete updatedDrafts[record.id];
        return updatedDrafts;
      });
      setRecordNotice('Estado actualizado correctamente.');
      setRefreshRecords((value) => value + 1);
    } catch (error: unknown) {
      setRecordError(
        error instanceof Error ? error.message : 'No se pudo actualizar el estado.',
      );
    } finally {
      setRecordStatusSavingId(null);
    }
  };

  return (
    <section className="space-y-6">
      <header className="border-b border-slate-200 pb-5">
        <p className="text-xs font-medium text-[#8B0000]">
          Personal docente y autorizado
        </p>
        <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
          Control de Estudios
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          Orientación basada en la información proporcionada por el departamento.
          Confirme con la institución los datos operativos antes de realizar trámites.
        </p>
      </header>

      {selectedOption === null ? (
        <>
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-950">
            <p className="font-semibold">
              A continuación te daré una serie de opciones con funciones correspondientes a la
              función de departamento de control de estudio:
            </p>
            <p className="mt-1">Elija una opción del 1 al 4.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {OPTIONS.map(({ id, title, description, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setSelectedOption(id)}
                className="rounded-xl border border-slate-200 bg-white p-5 text-left transition hover:border-[#8B0000]/50 hover:bg-slate-50"
              >
                <span className="flex items-center gap-2 text-xs font-mono font-semibold text-[#8B0000]">
                  <Icon className="h-4 w-4" />
                  Opción {id}
                </span>
                <span className="mt-2 block text-base font-semibold text-slate-900">
                  {title}
                </span>
                <span className="mt-1 block text-sm leading-relaxed text-slate-600">
                  {description}
                </span>
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className="space-y-5">
          <button
            type="button"
            onClick={() => setSelectedOption(null)}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver a las opciones
          </button>

          {selectedOption === 1 && (
            <article className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
              <div>
                <h3 className="text-lg font-semibold text-slate-900">
                  Horario de Informática — Segundo Trimestre
                </h3>
                <p className="mt-1 text-sm text-slate-600">
                  Hora de ingreso institucional indicada: 07:30 a. m. La salida corresponde
                  al final de la última materia en ejecución según el horario.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                      <th className="p-3 font-semibold">Hora</th>
                      <th className="p-3 font-semibold">Lunes</th>
                      <th className="p-3 font-semibold">Martes</th>
                      <th className="p-3 font-semibold">Miércoles</th>
                      <th className="p-3 font-semibold">Jueves</th>
                      <th className="p-3 font-semibold">Viernes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {SCHEDULE_ROWS.map((row) => (
                      <tr key={row.time}>
                        <th className="whitespace-nowrap p-3 font-mono font-medium text-slate-700">
                          {row.time}
                        </th>
                        <td className="p-3 text-slate-600">{row.monday}</td>
                        <td className="p-3 text-slate-600">{row.tuesday}</td>
                        <td className="p-3 text-slate-600">{row.wednesday}</td>
                        <td className="p-3 text-slate-600">{row.thursday}</td>
                        <td className="p-3 text-slate-600">{row.friday}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-slate-500">
                Los números entre paréntesis se conservan tal como fueron suministrados;
                verifique su significado con el horario oficial del departamento.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('schedules')}
                className="text-sm font-medium text-[#8B0000] underline underline-offset-2"
              >
                Abrir Horarios y Carga de la suite
              </button>
            </article>
          )}

          {selectedOption === 2 && (
            <article className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="text-lg font-semibold text-slate-900">
                Pagos e instrucciones — IUTIRLA SAA
              </h3>
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900">
                Esta suite no publica números de cuenta. Solicite los datos bancarios
                directamente en la institución o mediante asesoría autorizada.
              </div>
              <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-slate-700">
                <li>Obtenga el número de cuenta por un canal institucional autorizado.</li>
                <li>Ingrese al sistema SAA IUTIRLA y abra Inscripción o Pagos pendientes.</li>
                <li>Registre los datos de la transferencia y adjunte la imagen del pago (máximo 6 MB).</li>
                <li>Complete los pasos del sistema y espere la verificación institucional.</li>
              </ol>
              <p className="text-sm text-slate-700">
                Según la información suministrada, el aval o la factura se emite digitalmente
                tras verificar el pago.
              </p>
            </article>
          )}

          {selectedOption === 3 && (
            <article className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="text-lg font-semibold text-slate-900">
                Mora y materias pendientes
              </h3>
              <div className="flex gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-950">
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
                <p>
                  El material recibido no especifica la duración del lapso admitido. Esta
                  pantalla no calcula vencimientos ni determina si una deuda puede pagarse
                  directamente; confirme el plazo y el estado de cuenta con Control de
                  Estudios o Atención al Cliente.
                </p>
              </div>
              <p className="text-sm leading-relaxed text-slate-700">
                Para pagar una materia pendiente, consulte el trámite vigente en SAA, use
                únicamente los datos bancarios entregados por la institución y adjunte el
                comprobante en el sistema para su verificación.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('bulletin')}
                className="text-sm font-medium text-[#8B0000] underline underline-offset-2"
              >
                Revisar Cartelera y Trámites
              </button>
            </article>
          )}

          {selectedOption === 4 && (
            <article className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="text-lg font-semibold text-slate-900">
                Asistencia, permisos y pagos
              </h3>
              <p className="text-sm leading-relaxed text-slate-700">
                Los registros se comparten en Firebase y solo son accesibles desde las
                cuentas autorizadas de Dirección y Control de Estudios. Incluya únicamente
                los datos necesarios para la gestión institucional.
              </p>

              <form
                onSubmit={(event) => void handleCreateRecord(event)}
                className="space-y-4 rounded-lg border border-slate-200 bg-slate-50 p-4"
              >
                <div>
                  <label htmlFor="control-record-kind" className="mb-1 block text-sm font-medium text-slate-700">
                    Tipo de registro
                  </label>
                  <select
                    id="control-record-kind"
                    value={recordKind}
                    onChange={(event) => {
                      const selectedKind = CONTROL_RECORD_KINDS.find(
                        (kind) => kind === event.target.value,
                      );
                      if (selectedKind) setRecordKind(selectedKind);
                      setRecordError(null);
                      setRecordNotice(null);
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="attendance">Asistencia</option>
                    <option value="permission">Permiso</option>
                    <option value="payment">Pago o materia pendiente</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="control-person-name" className="mb-1 block text-sm font-medium text-slate-700">
                    {recordKind === 'payment' ? 'Nombre del estudiante' : 'Nombre del docente'}
                  </label>
                  <input
                    id="control-person-name"
                    required
                    maxLength={120}
                    value={personName}
                    onChange={(event) => setPersonName(event.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="control-id-number" className="mb-1 block text-sm font-medium text-slate-700">
                    Cédula o identificación
                  </label>
                  <input
                    id="control-id-number"
                    required
                    maxLength={30}
                    value={idNumber}
                    onChange={(event) => setIdNumber(event.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>

                {recordKind === 'attendance' && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="attendance-date" className="mb-1 block text-sm font-medium text-slate-700">
                        Fecha
                      </label>
                      <input
                        id="attendance-date"
                        type="date"
                        required
                        value={attendanceDate}
                        onChange={(event) => setAttendanceDate(event.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="attendance-status" className="mb-1 block text-sm font-medium text-slate-700">
                        Estado
                      </label>
                      <select
                        id="attendance-status"
                        value={attendanceStatus}
                        onChange={(event) => {
                          const status = event.target.value;
                          if (
                            status === 'presente' ||
                            status === 'retraso' ||
                            status === 'falta_justificada' ||
                            status === 'falta_injustificada'
                          ) {
                            setAttendanceStatus(status);
                          }
                        }}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      >
                        <option value="presente">Presente</option>
                        <option value="retraso">Retardo</option>
                        <option value="falta_justificada">Falta justificada</option>
                        <option value="falta_injustificada">Falta injustificada</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="attendance-subject" className="mb-1 block text-sm font-medium text-slate-700">
                        Asignatura
                      </label>
                      <input
                        id="attendance-subject"
                        required
                        maxLength={120}
                        value={attendanceSubject}
                        onChange={(event) => setAttendanceSubject(event.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="attendance-time-block" className="mb-1 block text-sm font-medium text-slate-700">
                        Bloque horario
                      </label>
                      <input
                        id="attendance-time-block"
                        required
                        maxLength={40}
                        value={attendanceTimeBlock}
                        onChange={(event) => setAttendanceTimeBlock(event.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="attendance-check-in" className="mb-1 block text-sm font-medium text-slate-700">
                        Hora de entrada
                      </label>
                      <input
                        id="attendance-check-in"
                        required
                        maxLength={20}
                        value={attendanceCheckIn}
                        onChange={(event) => setAttendanceCheckIn(event.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="attendance-check-out" className="mb-1 block text-sm font-medium text-slate-700">
                        Hora de salida (opcional)
                      </label>
                      <input
                        id="attendance-check-out"
                        maxLength={20}
                        value={attendanceCheckOut}
                        onChange={(event) => setAttendanceCheckOut(event.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="attendance-classroom" className="mb-1 block text-sm font-medium text-slate-700">
                        Aula
                      </label>
                      <input
                        id="attendance-classroom"
                        required
                        maxLength={20}
                        value={attendanceClassroom}
                        onChange={(event) => setAttendanceClassroom(event.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                )}

                {recordKind === 'permission' && (
                  <div className="space-y-3">
                    <div>
                      <label htmlFor="permission-reason" className="mb-1 block text-sm font-medium text-slate-700">
                        Tipo de motivo
                      </label>
                      <select
                        id="permission-reason"
                        value={permissionReason}
                        onChange={(event) => setPermissionReason(event.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      >
                        <option>Médico</option>
                        <option>Académico</option>
                        <option>Institucional</option>
                        <option>Fuerza Mayor</option>
                      </select>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                      <label htmlFor="permission-start-date" className="mb-1 block text-sm font-medium text-slate-700">
                        Desde
                      </label>
                      <input
                        id="permission-start-date"
                        type="date"
                        required
                        value={permissionStartDate}
                        onChange={(event) => setPermissionStartDate(event.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                      </div>
                      <div>
                      <label htmlFor="permission-end-date" className="mb-1 block text-sm font-medium text-slate-700">
                        Hasta
                      </label>
                      <input
                        id="permission-end-date"
                        type="date"
                        required
                        value={permissionEndDate}
                        onChange={(event) => setPermissionEndDate(event.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="permission-subjects" className="mb-1 block text-sm font-medium text-slate-700">
                        Asignaturas afectadas (separadas por coma)
                      </label>
                      <input
                        id="permission-subjects"
                        required
                        maxLength={1200}
                        value={permissionSubjects}
                        onChange={(event) => setPermissionSubjects(event.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                )}

                {recordKind === 'payment' && (
                  <>
                    <div>
                      <label htmlFor="payment-reference" className="mb-1 block text-sm font-medium text-slate-700">
                        Referencia de la transacción
                      </label>
                      <input
                        id="payment-reference"
                        required
                        maxLength={40}
                        value={paymentReference}
                        onChange={(event) => setPaymentReference(event.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label htmlFor="payment-bank" className="mb-1 block text-sm font-medium text-slate-700">
                          Banco emisor
                        </label>
                        <input
                          id="payment-bank"
                          required
                          maxLength={80}
                          value={paymentBank}
                          onChange={(event) => setPaymentBank(event.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label htmlFor="payment-date" className="mb-1 block text-sm font-medium text-slate-700">
                          Fecha del pago
                        </label>
                        <input
                          id="payment-date"
                          type="date"
                          required
                          value={paymentDate}
                          onChange={(event) => setPaymentDate(event.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label htmlFor="payment-amount" className="mb-1 block text-sm font-medium text-slate-700">
                          Monto
                        </label>
                        <input
                          id="payment-amount"
                          type="number"
                          min="0.01"
                          step="0.01"
                          required
                          value={paymentAmount}
                          onChange={(event) => setPaymentAmount(event.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label htmlFor="payment-currency" className="mb-1 block text-sm font-medium text-slate-700">
                          Moneda
                        </label>
                        <select
                          id="payment-currency"
                          value={paymentCurrency}
                          onChange={(event) => {
                            if (event.target.value === 'VES' || event.target.value === 'USD') {
                              setPaymentCurrency(event.target.value);
                            }
                          }}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        >
                          <option value="VES">VES</option>
                          <option value="USD">USD</option>
                        </select>
                      </div>
                    </div>
                    <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">
                      La carga de comprobantes está temporalmente desactivada para mantener el servicio en el plan gratuito. El registro quedará en revisión; el comprobante no se guardará en la suite.
                    </p>
                  </>
                )}

                <div>
                  <label htmlFor="control-record-details" className="mb-1 block text-sm font-medium text-slate-700">
                    {recordKind === 'attendance'
                      ? 'Observación (opcional)'
                      : recordKind === 'permission'
                        ? 'Motivo'
                        : 'Concepto'}
                  </label>
                  <textarea
                    id="control-record-details"
                    required={recordKind !== 'attendance'}
                    maxLength={
                      recordKind === 'payment' ? 200 : recordKind === 'permission' ? 1000 : 500
                    }
                    rows={3}
                    value={recordDetails}
                    onChange={(event) => setRecordDetails(event.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
                {recordKind === 'payment' && (
                  <p className="text-xs leading-relaxed text-slate-600">
                    El pago quedará en revisión. La factura solo se registrará cuando la
                    institución lo verifique; esta suite no inventa números de factura.
                  </p>
                )}

                {recordError && (
                  <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                    {recordError}
                  </p>
                )}
                {recordNotice && (
                  <p
                    role={recordNoticeWarning ? 'alert' : 'status'}
                    className={`flex items-center gap-2 text-sm ${
                      recordNoticeWarning ? 'text-amber-800' : 'text-green-800'
                    }`}
                  >
                    {recordNoticeWarning ? (
                      <ShieldAlert className="h-4 w-4 shrink-0" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                    )}
                    {recordNotice}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={recordSaving}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#8B0000] px-4 py-2 text-sm font-semibold text-white hover:bg-[#6E0000] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {recordSaving ? (
                    <LoaderCircle className="h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  {recordSaving ? 'Guardando...' : 'Guardar registro'}
                </button>
              </form>

              <section aria-labelledby="control-records-heading" className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <h4 id="control-records-heading" className="font-semibold text-slate-900">
                    Registros compartidos recientes
                  </h4>
                  <button
                    type="button"
                    onClick={() => setRefreshRecords((value) => value + 1)}
                    disabled={recordsLoading}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${recordsLoading ? 'animate-spin' : ''}`} />
                    Actualizar
                  </button>
                </div>

                {recordsLoading && (
                  <p className="text-sm text-slate-500">Cargando registros...</p>
                )}
                {!recordsLoading && records.length === 0 && !recordError && (
                  <p className="rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-500">
                    Todavía no hay registros compartidos.
                  </p>
                )}
                <div className="space-y-2">
                  {records.map((record) => {
                    const statusKey = `${record.kind}:${record.id}`;
                    const currentStatus = recordStatusDrafts[statusKey] ?? record.status;
                    const statusLabel =
                      record.kind === 'payment'
                        ? record.status === 'en_revision'
                          ? 'En revisión'
                          : record.status === 'verificado'
                            ? 'Verificado'
                            : 'Rechazado'
                        : record.kind === 'attendance'
                          ? record.status.replaceAll('_', ' ')
                          : record.status;
                    return (
                    <article key={statusKey} className="rounded-lg border border-slate-200 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h5 className="font-medium text-slate-900">{record.personName}</h5>
                          <p className="text-xs text-slate-500">
                            {record.kind === 'attendance'
                              ? `Asistencia · ${record.date}`
                              : record.kind === 'permission'
                                ? `Permiso · ${record.startDate} al ${record.endDate}`
                                : `Pago · ${record.paymentDate}`}
                          </p>
                        </div>
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                          {statusLabel}
                        </span>
                      </div>
                      {record.idNumber && (
                        <p className="mt-1 text-xs text-slate-600">
                          Identificación: {record.idNumber}
                        </p>
                      )}
                      {record.kind === 'attendance' && (
                        <p className="mt-2 text-sm text-slate-700">
                          {record.subject} · {record.timeBlock} · Entrada {record.checkInTime}
                          {record.checkOutTime ? ` · Salida ${record.checkOutTime}` : ''}
                          {record.classroom ? ` · Aula ${record.classroom}` : ''}
                        </p>
                      )}
                      {record.kind === 'permission' && (
                        <p className="mt-2 text-xs text-slate-600">
                          Motivo: {record.reasonType}
                          {record.affectedSubjects?.length
                            ? ` · Asignaturas: ${record.affectedSubjects.join(', ')}`
                            : ''}
                        </p>
                      )}
                      {(record.details || record.concept) && (
                        <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">
                          {record.details || record.concept}
                        </p>
                      )}
                      {record.referenceNumber && (
                        <p className="mt-1 text-xs text-slate-600">
                          Referencia: {record.referenceNumber} · Banco: {record.bankName} · Monto:{' '}
                          {record.amount} {record.currency}
                        </p>
                      )}
                      {record.invoiceNumber && (
                        <p className="mt-1 text-xs text-slate-600">
                          Factura institucional: {record.invoiceNumber}
                        </p>
                      )}
                      <form
                        onSubmit={(event) => void handleUpdateRecordStatus(event, record)}
                        className="mt-3 flex flex-wrap items-end gap-2"
                      >
                        <label className="min-w-40 flex-1 text-xs font-medium text-slate-600">
                          Estado
                          <select
                            value={currentStatus}
                            onChange={(event) =>
                              setRecordStatusDrafts((drafts) => ({
                                ...drafts,
                                [statusKey]: event.target.value,
                              }))
                            }
                            className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm text-slate-800"
                          >
                            {record.kind === 'attendance' && (
                              <>
                                <option value="presente">Presente</option>
                                <option value="retraso">Retardo</option>
                                <option value="falta_justificada">Falta justificada</option>
                                <option value="falta_injustificada">Falta injustificada</option>
                              </>
                            )}
                            {record.kind === 'permission' && (
                              <>
                                <option value="En Revisión">En revisión</option>
                                <option value="Aprobado">Aprobado</option>
                                <option value="Rechazado">Rechazado</option>
                              </>
                            )}
                            {record.kind === 'payment' && (
                              <>
                                <option value="en_revision">En revisión</option>
                                <option value="verificado">Verificado</option>
                                <option value="rechazado">Rechazado</option>
                              </>
                            )}
                          </select>
                        </label>
                        {record.kind === 'payment' && currentStatus === 'verificado' && (
                          <label className="min-w-40 flex-1 text-xs font-medium text-slate-600">
                            N.º de factura emitida
                            <input
                              required
                              maxLength={64}
                              value={invoiceNumberDrafts[record.id] ?? record.invoiceNumber ?? ''}
                              onChange={(event) =>
                                setInvoiceNumberDrafts((drafts) => ({
                                  ...drafts,
                                  [record.id]: event.target.value,
                                }))
                              }
                              className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm text-slate-800"
                            />
                          </label>
                        )}
                        <button
                          type="submit"
                          disabled={recordStatusSavingId === statusKey}
                          className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                        >
                          {recordStatusSavingId === statusKey ? 'Guardando...' : 'Guardar estado'}
                        </button>
                      </form>
                      <p className="mt-2 text-[11px] text-slate-400">
                        Registrado {new Date(record.createdAt).toLocaleString()}
                      </p>
                    </article>
                    );
                  })}
                </div>
              </section>
            </article>
          )}
        </div>
      )}
    </section>
  );
}
