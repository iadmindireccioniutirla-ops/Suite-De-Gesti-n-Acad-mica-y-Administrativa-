import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
  ChevronDown,
  Clock,
  FileText,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { AssistantModule } from './components/AssistantModule';
import { BulletinProceduresModule } from './components/BulletinProceduresModule';
import { ControlStudiesModule } from './components/ControlStudiesModule';
import { DashboardModule } from './components/DashboardModule';
import { DocumentsModule } from './components/DocumentsModule';
import { InstitutionalLogo } from './components/InstitutionalMedia';
import { InstitutionalMailModule } from './components/InstitutionalMailModule';
import { LoginScreen } from './components/LoginScreen';
import { SchedulesModule } from './components/SchedulesModule';
import {
  DEFAULT_QUARTER,
  DOCUMENT_TEMPLATES,
  INITIAL_CALENDAR_MILESTONES,
  INITIAL_NOTICES,
  INITIAL_SCHEDULES,
  STUDENT_PROCEDURES,
} from './data/initialData';
import { SCHEDULE_DATA } from './data/iutirlaData';
import type {
  AssistantArea,
  BulletinNotice,
  CalendarMilestone,
  ChatMessage,
  MailComposeDraft,
  ModuleId,
  OfficialDocumentDraft,
  ScheduleEntry,
  Specialty,
  StudentProcedure,
  WorkspaceRole,
} from './types/academic';
import { detectScheduleConflicts } from './utils/scheduleConflicts';

interface SessionState {
  email: string;
  expiresAt: number;
  roles: WorkspaceRole[];
}

type PrimaryRole = 'direction' | 'coordination' | 'control-studies' | 'secretariat';

const ADMIN_MASTER_EMAIL = 'iadmindireccioniutirla@gmail.com';

const STORAGE_KEYS = {
  schedules: 'iutirla_pzo_schedules_v1',
  milestones: 'iutirla_pzo_milestones_v1',
  notices: 'iutirla_pzo_notices_v1',
  draft: 'iutirla_pzo_doc_draft_v1',
  chat: 'iutirla_pzo_chat_v1',
  coordinationChat: 'iutirla_pzo_chat_coordination_v1',
  controlStudyChat: 'iutirla_pzo_chat_control_study_v1',
  secretariatChat: 'iutirla_pzo_chat_secretariat_v1',
  session: 'iutirla_pzo_session_v1',
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function readValidSession(): SessionState | null {
  const saved = readStorage<SessionState | null>(STORAGE_KEYS.session, null);
  if (!saved || typeof saved.email !== 'string' || typeof saved.expiresAt !== 'number') {
    return null;
  }
  if (Date.now() >= saved.expiresAt) {
    try {
      window.localStorage.removeItem(STORAGE_KEYS.session);
    } catch {
      // ignore storage errors
    }
    return null;
  }
  return saved;
}

function isAdminMasterAccount(session: SessionState | null): boolean {
  if (!session) return false;
  return session.email.trim().toLowerCase() === ADMIN_MASTER_EMAIL;
}

function resolveAccountRole(session: SessionState | null): PrimaryRole {
  if (!session) return 'direction';
  const email = session.email.trim().toLowerCase();
  if (email === ADMIN_MASTER_EMAIL) {
    return 'direction';
  }
  if (
    email.includes('controldeestudio') ||
    email.includes('controlestudio') ||
    session.roles.some((r) => r === 'control-studies' || r === 'control_estudios')
  ) {
    return 'control-studies';
  }
  if (email.includes('secretaria') || session.roles.includes('secretariat')) {
    return 'secretariat';
  }
  if (session.roles.includes('coordination')) return 'coordination';
  return 'direction';
}

function roleBadgeLabel(role: PrimaryRole): string {
  if (role === 'control-studies') return 'Control de estudio';
  if (role === 'secretariat') return 'Secretaría';
  if (role === 'coordination') return 'Coordinación';
  return 'Dirección';
}

function mapRoleToAssistantArea(role: PrimaryRole): AssistantArea {
  if (role === 'control-studies') return 'control_estudios';
  if (role === 'coordination') return 'coordinacion';
  if (role === 'secretariat') return 'secretaria';
  return 'direccion';
}

function mapAssistantAreaToRole(area: AssistantArea): PrimaryRole {
  if (area === 'control_estudios') return 'control-studies';
  if (area === 'coordinacion') return 'coordination';
  if (area === 'secretaria') return 'secretariat';
  return 'direction';
}

function isAssistantArea(value: unknown): value is AssistantArea {
  return (
    value === 'direccion' ||
    value === 'coordinacion' ||
    value === 'control_estudios' ||
    value === 'secretaria'
  );
}

function defaultModuleForRole(role: PrimaryRole): ModuleId {
  if (role === 'control-studies') return 'control-study';
  if (role === 'secretariat') return 'documents';
  return 'dashboard';
}

function isModuleAvailableForRole(role: PrimaryRole, module: ModuleId): boolean {
  if (module === 'dashboard' || module === 'schedules') {
    return role === 'direction' || role === 'coordination';
  }
  if (module === 'bulletin') return role !== 'control-studies';
  if (module === 'control-study') return role === 'direction' || role === 'control-studies';
  return true;
}

const DEFAULT_DRAFT: OfficialDocumentDraft = {
  ...DOCUMENT_TEMPLATES.Memorando,
  cityAndDate: 'Puerto Ordaz, Estado Bolívar, [FECHA]',
};

const ALL_NAV_ITEMS: Array<{
  id: ModuleId;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Panel Principal', icon: LayoutDashboard },
  { id: 'documents', label: 'Documentos Oficiales', icon: FileText },
  { id: 'schedules', label: 'Horarios y Carga', icon: Clock },
  { id: 'bulletin', label: 'Cartelera y Trámites', icon: CalendarDays },
  { id: 'assistant', label: 'Asistente IA', icon: Sparkles },
  { id: 'mail', label: 'Correo Institucional', icon: Mail },
];

const CONTROL_STUDY_NAV_ITEMS: Array<{
  id: ModuleId;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'documents', label: 'Documentos Oficiales', icon: FileText },
  { id: 'mail', label: 'Correo Institucional', icon: Mail },
  { id: 'assistant', label: 'Asistente IA', icon: Sparkles },
];

const CONTROL_STUDY_RECORDS_NAV_ITEM = {
  id: 'control-study',
  label: 'Control de Estudios',
  icon: CalendarDays,
} as const;

const SECRETARIAT_NAV_ITEMS: Array<{
  id: ModuleId;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'documents', label: 'Documentos Oficiales', icon: FileText },
  { id: 'mail', label: 'Correo Institucional', icon: Mail },
  { id: 'bulletin', label: 'Cartelera y Trámites', icon: CalendarDays },
  { id: 'assistant', label: 'Asistente IA', icon: Sparkles },
];

export default function App() {
  const [session, setSession] = useState<SessionState | null>(() => readValidSession());
  const [loginError, setLoginError] = useState<string | null>(null);

  const accountRole = useMemo(() => resolveAccountRole(session), [session]);
  const canSwitchAreas = useMemo(() => isAdminMasterAccount(session), [session]);

  const [inspectedRole, setInspectedRole] = useState<PrimaryRole>(() =>
    resolveAccountRole(readValidSession()),
  );

  const effectiveRole: PrimaryRole = canSwitchAreas ? inspectedRole : accountRole;

  const navItems = useMemo(() => {
    if (effectiveRole === 'control-studies') {
      return [...CONTROL_STUDY_NAV_ITEMS, CONTROL_STUDY_RECORDS_NAV_ITEM];
    }
    if (effectiveRole === 'secretariat') return SECRETARIAT_NAV_ITEMS;
    if (effectiveRole === 'direction') {
      return [...ALL_NAV_ITEMS, CONTROL_STUDY_RECORDS_NAV_ITEM];
    }
    return ALL_NAV_ITEMS;
  }, [effectiveRole]);

  const isSecretariatSharedRole =
    effectiveRole === 'direction' || effectiveRole === 'secretariat';

  const [activeModule, setActiveModule] = useState<ModuleId>(() => {
    const initialRole = resolveAccountRole(readValidSession());
    if (initialRole === 'control-studies') return 'control-study';
    if (initialRole === 'secretariat') return 'documents';
    return 'dashboard';
  });

  useEffect(() => {
    if (!isModuleAvailableForRole(effectiveRole, activeModule)) {
      setActiveModule(defaultModuleForRole(effectiveRole));
    }
  }, [effectiveRole, activeModule]);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [assistantArea, setAssistantArea] = useState<AssistantArea>(() =>
    mapRoleToAssistantArea(resolveAccountRole(readValidSession())),
  );
  const assistantAreaRef = useRef(assistantArea);
  const areaPreferenceSavingRef = useRef(false);
  const areaPreferenceRevisionRef = useRef(0);
  const [areaPreferenceError, setAreaPreferenceError] = useState<string | null>(null);
  const [areaPreferenceSaving, setAreaPreferenceSaving] = useState(false);
  const [areaPreferenceLoaded, setAreaPreferenceLoaded] = useState(
    () => !isAdminMasterAccount(readValidSession()),
  );

  const [schedules, setSchedules] = useState<ScheduleEntry[]>(() =>
    readStorage(STORAGE_KEYS.schedules, INITIAL_SCHEDULES),
  );
  const [milestones, setMilestones] = useState<CalendarMilestone[]>(() =>
    readStorage(STORAGE_KEYS.milestones, INITIAL_CALENDAR_MILESTONES),
  );
  const [notices, setNotices] = useState<BulletinNotice[]>(() =>
    readStorage(STORAGE_KEYS.notices, INITIAL_NOTICES),
  );
  const [docDraft, setDocDraft] = useState<OfficialDocumentDraft>(() =>
    readStorage(STORAGE_KEYS.draft, DEFAULT_DRAFT),
  );
  const [secretariatSyncStatus, setSecretariatSyncStatus] = useState<
    'idle' | 'loading' | 'ready' | 'error'
  >('idle');
  const [secretariatSavePending, setSecretariatSavePending] = useState(false);
  const [secretariatSyncError, setSecretariatSyncError] = useState<string | null>(null);
  const [secretariatSyncConflict, setSecretariatSyncConflict] = useState(false);
  const [secretariatSaveAttempt, setSecretariatSaveAttempt] = useState(0);
  const secretariatRevisionRef = useRef(0);
  const secretariatSaveInProgressRef = useRef(false);
  const lastSharedSecretariatSnapshotRef = useRef('');
  const currentSharedSecretariatSnapshotRef = useRef('');
  const [mailComposeDraft, setMailComposeDraft] = useState<MailComposeDraft | null>(null);

  currentSharedSecretariatSnapshotRef.current = JSON.stringify({
    documentDraft: docDraft,
    milestones,
    notices,
  });

  const getChatKeyForCurrentUser = (area: AssistantArea, role: PrimaryRole): string => {
    if (role === 'control-studies' || area === 'control_estudios') {
      return STORAGE_KEYS.controlStudyChat;
    }
    if (role === 'coordination' || area === 'coordinacion') {
      return STORAGE_KEYS.coordinationChat;
    }
    if (role === 'secretariat') {
      return STORAGE_KEYS.secretariatChat;
    }
    return STORAGE_KEYS.chat;
  };

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() =>
    readStorage(
      getChatKeyForCurrentUser(
        mapRoleToAssistantArea(resolveAccountRole(readValidSession())),
        resolveAccountRole(readValidSession()),
      ),
      [],
    ),
  );

  const [scheduleSpecialtyFilter, setScheduleSpecialtyFilter] = useState<
    Specialty | 'Todas'
  >('Todas');

  useEffect(() => {
    try {
      if (session) {
        window.localStorage.setItem(STORAGE_KEYS.session, JSON.stringify(session));
      } else {
        window.localStorage.removeItem(STORAGE_KEYS.session);
      }
    } catch {
      // ignore storage quota issues
    }
  }, [session]);

  useEffect(() => {
    if (!session) return;
    const remainingMs = session.expiresAt - Date.now();
    if (remainingMs <= 0) {
      setSession(null);
      setLoginError('Su sesión expiró. Inicie sesión nuevamente.');
      return;
    }
    const timer = window.setTimeout(() => {
      setSession(null);
      setLoginError('Su sesión expiró. Inicie sesión nuevamente.');
    }, remainingMs);
    return () => window.clearTimeout(timer);
  }, [session]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.schedules, JSON.stringify(schedules));
    } catch {
      // ignore storage quota issues
    }
  }, [schedules]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.milestones, JSON.stringify(milestones));
    } catch {
      // ignore storage quota issues
    }
  }, [milestones]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.notices, JSON.stringify(notices));
    } catch {
      // ignore storage quota issues
    }
  }, [notices]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.draft, JSON.stringify(docDraft));
    } catch {
      // ignore storage quota issues
    }
  }, [docDraft]);

  useEffect(() => {
    if (!session || !isSecretariatSharedRole) {
      setSecretariatSyncStatus('idle');
      setSecretariatSyncError(null);
      setSecretariatSyncConflict(false);
      setSecretariatSavePending(false);
      return;
    }

    let active = true;
    setSecretariatSyncStatus('loading');
    setSecretariatSyncError(null);
    setSecretariatSyncConflict(false);
    setSecretariatSavePending(false);

    const loadSharedWorkspace = async () => {
      try {
        const response = await fetch('/api/secretariat/shared-workspace', {
          credentials: 'same-origin',
          cache: 'no-store',
        });
        const data = (await response.json()) as {
          workspace?: {
            documentDraft: OfficialDocumentDraft;
            milestones: CalendarMilestone[];
            notices: BulletinNotice[];
          } | null;
          revision?: number;
          error?: string;
        };
        if (!response.ok || !Number.isSafeInteger(data.revision)) {
          throw new Error(data.error || 'No se pudo consultar el espacio compartido de Secretaría.');
        }
        if (!active) return;

        if (data.workspace) {
          setDocDraft(data.workspace.documentDraft);
          setMilestones(data.workspace.milestones);
          setNotices(data.workspace.notices);
          secretariatRevisionRef.current = data.revision as number;
          lastSharedSecretariatSnapshotRef.current = JSON.stringify(data.workspace);
          setSecretariatSavePending(false);
        } else {
          const initialWorkspace = {
            documentDraft: readStorage(STORAGE_KEYS.draft, DEFAULT_DRAFT),
            milestones: readStorage(STORAGE_KEYS.milestones, INITIAL_CALENDAR_MILESTONES),
            notices: readStorage(STORAGE_KEYS.notices, INITIAL_NOTICES),
          };
          const seedResponse = await fetch('/api/secretariat/shared-workspace', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            cache: 'no-store',
            body: JSON.stringify({ workspace: initialWorkspace, expectedRevision: data.revision }),
          });
          const seedData = (await seedResponse.json()) as { revision?: number; error?: string };
          if (!seedResponse.ok || !Number.isSafeInteger(seedData.revision)) {
            throw new Error(seedData.error || 'No se pudo inicializar el espacio de Secretaría en Firebase.');
          }
          if (!active) return;
          secretariatRevisionRef.current = seedData.revision as number;
          lastSharedSecretariatSnapshotRef.current = JSON.stringify(initialWorkspace);
        }

        if (active) {
          setSecretariatSavePending(false);
          setSecretariatSyncStatus('ready');
        }
      } catch (error) {
        if (!active) return;
        setSecretariatSyncError(
          error instanceof Error
            ? error.message
            : 'No se pudo sincronizar el espacio de Secretaría con Firebase.',
        );
        setSecretariatSyncStatus('error');
      }
    };

    void loadSharedWorkspace();
    return () => {
      active = false;
    };
  }, [session, isSecretariatSharedRole]);

  useEffect(() => {
    if (!session || !isSecretariatSharedRole || secretariatSyncStatus !== 'ready') return;

    let active = true;
    let requestPending = false;
    const refreshSharedWorkspace = async () => {
      if (requestPending || secretariatSaveInProgressRef.current) return;
      requestPending = true;
      try {
        const response = await fetch('/api/secretariat/shared-workspace', {
          credentials: 'same-origin',
          cache: 'no-store',
        });
        const data = (await response.json()) as {
          workspace?: {
            documentDraft: OfficialDocumentDraft;
            milestones: CalendarMilestone[];
            notices: BulletinNotice[];
          } | null;
          revision?: number;
          error?: string;
        };
        if (!response.ok || !Number.isSafeInteger(data.revision)) {
          throw new Error(data.error || 'No se pudo actualizar el espacio compartido de Secretaría.');
        }
        if (!active || (data.revision as number) <= secretariatRevisionRef.current) return;

        if (currentSharedSecretariatSnapshotRef.current !== lastSharedSecretariatSnapshotRef.current) {
          setSecretariatSyncConflict(true);
          setSecretariatSyncError(
            'Otra sesión guardó cambios en Secretaría mientras este navegador tenía cambios pendientes.',
          );
          setSecretariatSyncStatus('error');
          return;
        }
        if (!data.workspace) {
          throw new Error('Firebase reportó una versión de Secretaría sin contenido.');
        }

        setDocDraft(data.workspace.documentDraft);
        setMilestones(data.workspace.milestones);
        setNotices(data.workspace.notices);
        secretariatRevisionRef.current = data.revision as number;
        lastSharedSecretariatSnapshotRef.current = JSON.stringify(data.workspace);
      } catch (error) {
        if (!active) return;
        setSecretariatSyncError(
          error instanceof Error
            ? error.message
            : 'No se pudo actualizar el espacio compartido de Secretaría.',
        );
        setSecretariatSyncStatus('error');
      } finally {
        requestPending = false;
      }
    };

    const intervalId = window.setInterval(() => void refreshSharedWorkspace(), 15000);
    window.addEventListener('focus', refreshSharedWorkspace);
    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener('focus', refreshSharedWorkspace);
    };
  }, [session, isSecretariatSharedRole, secretariatSyncStatus]);

  useEffect(() => {
    if (!session || !isSecretariatSharedRole || secretariatSyncStatus !== 'ready') return;

    const workspace = { documentDraft: docDraft, milestones, notices };
    const snapshot = JSON.stringify(workspace);
    if (snapshot === lastSharedSecretariatSnapshotRef.current) return;

    setSecretariatSavePending(true);
    let active = true;
    let requestStarted = false;
    const timer = window.setTimeout(() => {
      if (secretariatSaveInProgressRef.current) return;
      secretariatSaveInProgressRef.current = true;
      requestStarted = true;

      const saveSharedWorkspace = async () => {
        try {
          const response = await fetch('/api/secretariat/shared-workspace', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            cache: 'no-store',
            body: JSON.stringify({
              workspace,
              expectedRevision: secretariatRevisionRef.current,
            }),
          });
          const data = (await response.json()) as { revision?: number; error?: string };
          if (response.status === 409) {
            setSecretariatSyncConflict(true);
            throw new Error(
              'Otra sesión guardó cambios en Secretaría. Tus cambios locales siguen visibles, pero no se sobrescribieron en Firebase; conserva lo necesario y vuelve a cargar la Suite para resolver el conflicto.',
            );
          }
          if (!response.ok || !Number.isSafeInteger(data.revision)) {
            throw new Error(data.error || 'No se pudo guardar el espacio compartido de Secretaría.');
          }
          if (!active) return;
          secretariatRevisionRef.current = data.revision as number;
          lastSharedSecretariatSnapshotRef.current = snapshot;
          setSecretariatSavePending(false);
        } catch (error) {
          if (!active) return;
          setSecretariatSavePending(false);
          setSecretariatSyncError(
            error instanceof Error
              ? error.message
              : 'No se pudo guardar el espacio de Secretaría en Firebase.',
          );
          setSecretariatSyncStatus('error');
        } finally {
          secretariatSaveInProgressRef.current = false;
          if (
            active &&
            secretariatSyncStatus === 'ready' &&
            currentSharedSecretariatSnapshotRef.current !== lastSharedSecretariatSnapshotRef.current
          ) {
            setSecretariatSaveAttempt((attempt) => attempt + 1);
          }
        }
      };

      void saveSharedWorkspace();
    }, 500);
    return () => {
      if (!requestStarted) {
        active = false;
        window.clearTimeout(timer);
      }
    };
  }, [
    session,
    isSecretariatSharedRole,
    secretariatSyncStatus,
    docDraft,
    milestones,
    notices,
    secretariatSaveAttempt,
  ]);

  useEffect(() => {
    try {
      const storageKey = getChatKeyForCurrentUser(assistantArea, effectiveRole);
      window.localStorage.setItem(storageKey, JSON.stringify(chatMessages.slice(-40)));
    } catch {
      // ignore storage quota issues
    }
  }, [assistantArea, effectiveRole, chatMessages]);

  useEffect(() => {
    assistantAreaRef.current = assistantArea;
  }, [assistantArea]);

  useEffect(() => {
    if (!canSwitchAreas || !session) return;
    let active = true;
    setAreaPreferenceLoaded(false);
    const syncWorkspaceArea = async () => {
      if (areaPreferenceSavingRef.current) return;
      const requestRevision = areaPreferenceRevisionRef.current;
      try {
        const response = await fetch('/api/workspace/assistant-area', {
          credentials: 'same-origin',
          cache: 'no-store',
        });
        const data = (await response.json()) as {
          assistantArea?: unknown;
          error?: string;
        };
        if (!response.ok || !isAssistantArea(data.assistantArea)) {
          throw new Error(data.error || 'No se pudo consultar el área compartida.');
        }
        if (
          !active ||
          areaPreferenceSavingRef.current ||
          requestRevision !== areaPreferenceRevisionRef.current
        ) {
          return;
        }
        setAreaPreferenceError(null);
        setAreaPreferenceLoaded(true);
        if (assistantAreaRef.current !== data.assistantArea) {
          const nextRole = mapAssistantAreaToRole(data.assistantArea);
          assistantAreaRef.current = data.assistantArea;
          setAssistantArea(data.assistantArea);
          setInspectedRole(nextRole);
          setChatMessages(
            readStorage(getChatKeyForCurrentUser(data.assistantArea, nextRole), []),
          );
          setActiveModule(defaultModuleForRole(nextRole));
        }
      } catch (error) {
        if (active) {
          setAreaPreferenceLoaded(false);
          setAreaPreferenceError(
            error instanceof Error
              ? error.message
              : 'No se pudo consultar el área compartida en Firebase.',
          );
        }
      }
    };

    void syncWorkspaceArea();
    const intervalId = window.setInterval(() => void syncWorkspaceArea(), 15000);
    const handleFocus = () => void syncWorkspaceArea();
    window.addEventListener('focus', handleFocus);
    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleFocus);
    };
  }, [canSwitchAreas, session]);

  const { conflicts, conflictingEntryIds } = useMemo(
    () => detectScheduleConflicts(schedules),
    [schedules],
  );

  const workspaceContext = useMemo(() => {
    const sectionsCount = new Set(schedules.map((s) => `${s.specialty}-${s.section}`)).size;
    const teachersCount = new Set(schedules.map((s) => s.teacher.trim()).filter(Boolean)).size;
    return [
      `Período configurado: ${DEFAULT_QUARTER}`,
      `Bloques horarios registrados: ${schedules.length} (${sectionsCount} secciones activas, ${teachersCount} docentes asignados).`,
      `Cruces horarios detectados actualmente: ${conflicts.length}.`,
      `Avisos activos en cartelera: ${notices.length}.`,
    ].join('\n');
  }, [schedules, conflicts.length, notices.length]);

  const assistantWorkspaceContext = useMemo(() => {
    const areaLabel = {
      direccion: 'Dirección',
      coordinacion: 'Coordinación Académica',
      control_estudios: 'Control de Estudios',
      secretaria: 'Secretaría',
    }[assistantArea];
    const contextLines = [`Área de respuesta seleccionada: ${areaLabel}.`];

    if (assistantArea === 'control_estudios') {
      const controlStudySchedule = SCHEDULE_DATA.map((block) =>
        [
          block.timeRange,
          ...(['lunes', 'martes', 'miercoles', 'jueves', 'viernes'] as const).map(
            (day) =>
              `${day}: ${block.days[day] ?? 'Sin actividad'}${block.rooms[day] ? ` (Aula ${block.rooms[day]})` : ''}`,
          ),
        ].join(' | '),
      );
      contextLines.push(
        'Ingreso institucional registrado: 07:30 AM.',
        'Horario: Informática, Segundo Trimestre.',
        ...controlStudySchedule,
        'La Suite permite a las cuentas autorizadas de Dirección y Control de Estudios guardar y consultar registros de asistencia, permisos y reportes de pago en Firestore. No afirmes que consultaste un registro concreto salvo que el usuario haya incluido sus datos en esta conversación.',
        'Los reportes de pago no adjuntan comprobantes, no consultan SAA ni verifican transferencias. La emisión oficial de avales o facturas requiere validación institucional.',
        'Asistencia y permisos: no hay requisitos específicos confirmados; usar [DATO PENDIENTE DE CONFIRMAR].',
      );
    } else if (assistantArea === 'secretaria') {
      contextLines.push(
        'Funciones visibles: preparación de documentos, cartelera/trámites y correo institucional de solo envío.',
        'El borrador de documento, los avisos y los hitos se sincronizan mediante Firestore entre las cuentas autorizadas de Secretaría y Dirección; si la Suite muestra un error de sincronización, no afirmes que los cambios quedaron compartidos.',
        'No afirmes que un documento fue enviado, registrado o aprobado sin confirmación explícita.',
      );
    } else if (assistantArea === 'coordinacion') {
      contextLines.push(
        'Funciones visibles: planificación de horarios/carga, seguimiento académico, cartelera/trámites y preparación de documentos.',
        'Los datos operativos disponibles en el contexto son locales al navegador y pueden no estar actualizados en otros dispositivos.',
        'No afirmes que un horario, carga docente o decisión fue aprobada si el contexto no lo confirma.',
      );
    }

    contextLines.push(workspaceContext);
    return contextLines.join('\n');
  }, [assistantArea, workspaceContext]);

  const handleAuthenticated = (email: string, expiresAt: number, roles: WorkspaceRole[]) => {
    const nextSession: SessionState = { email, expiresAt, roles };
    const nextRole = resolveAccountRole(nextSession);
    const nextArea = mapRoleToAssistantArea(nextRole);

    setSession(nextSession);
    setInspectedRole(nextRole);
    setLoginError(null);
    setAreaPreferenceError(null);
    setAssistantArea(nextArea);
    assistantAreaRef.current = nextArea;
    setAreaPreferenceLoaded(!isAdminMasterAccount(nextSession));
    setChatMessages(readStorage(getChatKeyForCurrentUser(nextArea, nextRole), []));

    setActiveModule(defaultModuleForRole(nextRole));
  };

  const handleLogout = async () => {
    try {
      const response = await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
    } catch (error) {
      console.error('No se pudo invalidar la cookie de sesión:', error);
    } finally {
      setSession(null);
      setInspectedRole('direction');
      setMobileMenuOpen(false);
    }
  };

  const handleSwitchAreaAsAdmin = async (
    targetRole: PrimaryRole,
    targetModule?: ModuleId,
  ) => {
    if (!canSwitchAreas || areaPreferenceSavingRef.current) return;
    const nextArea = mapRoleToAssistantArea(targetRole);
    areaPreferenceSavingRef.current = true;
    areaPreferenceRevisionRef.current += 1;
    setAreaPreferenceSaving(true);
    setAreaPreferenceError(null);
    try {
      const response = await fetch('/api/workspace/assistant-area', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        cache: 'no-store',
        body: JSON.stringify({ assistantArea: nextArea }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(data.error || 'No se pudo guardar el área compartida.');
      }
      assistantAreaRef.current = nextArea;
      setInspectedRole(targetRole);
      setAssistantArea(nextArea);
      setAreaPreferenceLoaded(true);
      setChatMessages(readStorage(getChatKeyForCurrentUser(nextArea, targetRole), []));
      setActiveModule(targetModule ?? defaultModuleForRole(targetRole));
    } catch (error) {
      setAreaPreferenceError(
        error instanceof Error
          ? error.message
          : 'No se pudo guardar el área compartida en Firebase.',
      );
    } finally {
      areaPreferenceSavingRef.current = false;
      setAreaPreferenceSaving(false);
    }
  };

  const handleNavigate = (module: ModuleId) => {
    if (module === 'control-study') {
      if (canSwitchAreas && effectiveRole !== 'control-studies') {
        void handleSwitchAreaAsAdmin('control-studies', 'control-study');
        return;
      }
    }
    if (!isModuleAvailableForRole(effectiveRole, module)) return;
    if (module !== 'schedules') {
      setScheduleSpecialtyFilter('Todas');
    }
    setActiveModule(module);
    setMobileMenuOpen(false);
  };

  const handleAssistantAreaChange = (nextArea: AssistantArea) => {
    if (!canSwitchAreas || nextArea === assistantArea) return;
    void handleSwitchAreaAsAdmin(mapAssistantAreaToRole(nextArea));
  };

  const handleSynchronizedAssistantArea = (nextArea: AssistantArea) => {
    if (!canSwitchAreas || assistantAreaRef.current === nextArea) return;
    const nextRole = mapAssistantAreaToRole(nextArea);
    assistantAreaRef.current = nextArea;
    setAssistantArea(nextArea);
    setInspectedRole(nextRole);
    setChatMessages(readStorage(getChatKeyForCurrentUser(nextArea, nextRole), []));
    setActiveModule((module) =>
      module === 'assistant' ? module : defaultModuleForRole(nextRole),
    );
    setAreaPreferenceLoaded(true);
    setAreaPreferenceError(null);
  };

  const handleInspectSpecialtySchedule = (specialty: Specialty) => {
    setScheduleSpecialtyFilter(specialty);
    setActiveModule('schedules');
    setMobileMenuOpen(false);
  };

  const handleAddSchedule = (entry: Omit<ScheduleEntry, 'id'>) => {
    setSchedules((prev) => [...prev, { id: `sch-${Date.now()}`, ...entry }]);
  };

  const handleUpdateSchedule = (updated: ScheduleEntry) => {
    setSchedules((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
  };

  const handleDeleteSchedule = (id: string) => {
    setSchedules((prev) => prev.filter((item) => item.id !== id));
  };

  const handleUpdateMilestone = (updated: CalendarMilestone) => {
    setMilestones((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
  };

  const handleAddNotice = (notice: Omit<BulletinNotice, 'id'>) => {
    setNotices((prev) => [{ id: `not-${Date.now()}`, ...notice }, ...prev]);
  };

  const handleDeleteNotice = (id: string) => {
    setNotices((prev) => prev.filter((n) => n.id !== id));
  };

  const handleCreateDocFromProcedure = (procedure: StudentProcedure) => {
    const requirementsBullets = procedure.requirements.map((r) => `- ${r}`).join('\n');
    const approvalsLine = procedure.approvals.join(', ');

    setDocDraft({
      docType: 'Circular',
      correlative: 'CIRCULAR N° [EJEMPLO]',
      cityAndDate: 'Puerto Ordaz, Estado Bolívar, [FECHA]',
      senderOffice: 'Dirección / Coordinación Académica — Extensión Puerto Ordaz',
      recipient: 'Personal Coordinador y Estudiantado del IUTIRLA Extensión Puerto Ordaz',
      subject: `Lineamientos operativos para el trámite: ${procedure.title}`,
      body: `Se informa a la comunidad estudiantil y coordinaciones de carrera los lineamientos vigentes para el trámite de ${procedure.title} (${procedure.category}):

${procedure.description}

RECAUDOS OBLIGATORIOS:
${requirementsBullets}

LAPSO OPERATIVO: ${procedure.timeframe}
INSTANCIAS DE APROBACIÓN: ${approvalsLine}

Los interesados deberán consignar su expediente completo ante las oficinas correspondientes dentro del período señalado, sujeto a verificación administrativa y académica.`,
      signerName: '[NOMBRE DE LA AUTORIDAD]',
      signerRole: 'Dirección / Coordinación Académica — Extensión Puerto Ordaz',
      isConfidential: false,
    });
    setActiveModule('documents');
  };

  const handleSendAssistantDraft = (partial: Partial<OfficialDocumentDraft>) => {
    setDocDraft((prev) => ({
      ...prev,
      ...partial,
      cityAndDate: prev.cityAndDate || 'Puerto Ordaz, Estado Bolívar, [FECHA]',
    }));
    setActiveModule('documents');
  };

  const handleSendDocumentByEmail = (draft: MailComposeDraft) => {
    setMailComposeDraft(draft);
    setActiveModule('mail');
  };

  const handleConsumeMailDraft = () => {
    setMailComposeDraft(null);
  };

  const handleResetWorkspaceData = () => {
    setSchedules(INITIAL_SCHEDULES);
    setMilestones(INITIAL_CALENDAR_MILESTONES);
    setNotices(INITIAL_NOTICES);
    setDocDraft(DEFAULT_DRAFT);
  };

  if (!session) {
    return <LoginScreen initialError={loginError} onAuthenticated={handleAuthenticated} />;
  }

  const safeActiveModule = activeModule;
  const currentNavLabel =
    navItems.find((item) => item.id === safeActiveModule)?.label ??
    ALL_NAV_ITEMS.find((item) => item.id === safeActiveModule)?.label ??
    'Panel Principal';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Backdrop móvil */}
      {mobileMenuOpen && (
        <div
          className="no-print fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Barra Lateral Todo-en-Uno */}
      <aside
        className={`no-print fixed lg:sticky top-0 left-0 z-40 h-screen w-[264px] shrink-0 bg-white border-r border-slate-200 flex flex-col justify-between transition-transform duration-200 lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex flex-col min-h-0">
          {/* Identidad en Sidebar */}
          <div className="px-4 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <InstitutionalLogo className="w-10 h-10" />
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#8B0000] truncate">
                  IUTIRLA · Puerto Ordaz
                </p>
                <p className="text-[11px] font-medium text-slate-700 truncate">
                  {roleBadgeLabel(effectiveRole)}
                </p>
                <p className="text-[10px] text-slate-500 truncate">
                  {session.email}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-md"
              aria-label="Cerrar menú lateral"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Navegación filtrada por rol/correo */}
          <nav className="p-3 space-y-1 overflow-y-auto" aria-label="Módulos del sistema">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = safeActiveModule === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-[#8B0000] text-white'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-white' : 'text-slate-500'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>

                  {item.id === 'schedules' && conflicts.length > 0 && (
                    <span
                      className={`text-[11px] font-mono tabular-nums font-semibold ${
                        isActive ? 'text-[#FAF4E1]' : 'text-[#DC2626]'
                      }`}
                    >
                      {conflicts.length}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Pie Institucional del Menú */}
        <div className="p-4 border-t border-slate-200 space-y-3 bg-slate-50/70">
          <div className="space-y-0.5 text-[11px] text-slate-500 leading-relaxed">
            <p className="font-semibold text-slate-700">
              Suite de Gestión Académica
            </p>
            <p>Diseñada originalmente por Leonardo Salazar</p>
            <p>Control de Estudio: Reyes Farías y Jesús Muñoz</p>
            <p>Secretaría: Yoendry Ollarves</p>
            <p>Ciudad Guayana, Estado Bolívar</p>
          </div>
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={handleResetWorkspaceData}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-[11px] font-medium text-slate-600 bg-white border border-slate-300 rounded-md hover:bg-slate-100 transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              Restablecer datos base
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-[11px] font-medium text-[#8B0000] bg-white border border-red-200 rounded-md hover:bg-red-50 transition-colors"
            >
              <LogOut className="w-3 h-3" />
              Cerrar sesión
            </button>
          </div>
        </div>
      </aside>

      {/* Área Principal */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Barra Superior de Contrato 3 Zonas */}
        <header className="no-print sticky top-0 z-20 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-md"
              aria-label="Abrir menú lateral"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
              <span className="font-medium text-slate-500 hidden sm:inline whitespace-nowrap">
                Suite IUTIRLA PZO
              </span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-semibold text-slate-900 truncate">{currentNavLabel}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {canSwitchAreas ? (
              <div className="hidden md:flex items-center gap-2 text-xs font-mono text-slate-600 whitespace-nowrap">
                <div className="relative inline-flex items-center">
                  <select
                    aria-label="Cambiar área institucional"
                    value={inspectedRole}
                    onChange={(e) =>
                      void handleSwitchAreaAsAdmin(e.target.value as PrimaryRole)
                    }
                    className="appearance-none bg-slate-100 hover:bg-slate-200/80 text-slate-800 font-sans text-xs font-medium pl-2.5 pr-6 py-1 rounded-md border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#8B0000]/30 cursor-pointer"
                    disabled={areaPreferenceSaving || !areaPreferenceLoaded}
                  >
                    <option value="direction">Dirección</option>
                    <option value="coordination">Coordinación</option>
                    <option value="control-studies">Control de estudio</option>
                    <option value="secretariat">Secretaría</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-600 pointer-events-none absolute right-1.5" />
                </div>
                <span className="text-slate-400">•</span>
                <span>{DEFAULT_QUARTER}</span>
              </div>
            ) : (
              <span className="hidden md:inline text-xs font-mono text-slate-500 whitespace-nowrap">
                {roleBadgeLabel(effectiveRole)} • {DEFAULT_QUARTER}
              </span>
            )}

            {safeActiveModule !== 'assistant' && (
              <button
                type="button"
                onClick={() => handleNavigate('assistant')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#8B0000] rounded-lg hover:bg-[#6E0000] transition-colors whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Asistente IA
              </button>
            )}
          </div>
        </header>

        {/* Contenido Activo */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-[1320px] w-full mx-auto print:p-0 print:m-0 print:max-w-none">
          {areaPreferenceError && canSwitchAreas && (
            <div
              role="alert"
              className="mb-5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950"
            >
              No se pudo sincronizar el panel compartido: {areaPreferenceError}
            </div>
          )}

          {isSecretariatSharedRole &&
            secretariatSyncStatus === 'ready' &&
            !secretariatSyncError && (
              <p
                role="status"
                className="mb-5 text-xs text-slate-500"
              >
                {secretariatSavePending
                  ? 'Guardando cambios compartidos de Secretaría en Firebase...'
                  : 'Espacio compartido de Secretaría sincronizado con Firebase.'}
              </p>
            )}

          {isSecretariatSharedRole &&
            secretariatSyncStatus === 'error' &&
            secretariatSyncError && (
              <div
                role="alert"
                className="mb-5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950"
              >
                No se pudo sincronizar Secretaría con Firebase: {secretariatSyncError}{' '}
                {secretariatSyncConflict
                  ? 'Los cambios de esta sesión siguen visibles, pero no se guardaron en la versión compartida. Conserva la información local antes de recargar.'
                  : 'Los cambios pueden permanecer solo en este navegador; no se confirmó su sincronización.'}
              </div>
            )}

          {isSecretariatSharedRole &&
          secretariatSyncStatus !== 'ready' &&
          secretariatSyncStatus !== 'error' ? (
            <div
              role="status"
              className="rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-950"
            >
              Cargando el espacio compartido de Secretaría desde Firebase...
            </div>
          ) : (
            <>
              {safeActiveModule === 'dashboard' &&
                (effectiveRole === 'direction' || effectiveRole === 'coordination') && (
                  <DashboardModule
                    schedules={schedules}
                    conflicts={conflicts}
                    notices={notices}
                    milestones={milestones}
                    proceduresCount={STUDENT_PROCEDURES.length}
                    activeQuarter={DEFAULT_QUARTER}
                    onNavigate={handleNavigate}
                    onInspectSpecialtySchedule={handleInspectSpecialtySchedule}
                  />
                )}

              {safeActiveModule === 'control-study' &&
                (effectiveRole === 'direction' || effectiveRole === 'control-studies') && (
                  <ControlStudiesModule onNavigate={handleNavigate} />
                )}

              {safeActiveModule === 'documents' && (
                <DocumentsModule
                  draft={docDraft}
                  onChangeDraft={setDocDraft}
                  onSendByEmail={handleSendDocumentByEmail}
                />
              )}

              {safeActiveModule === 'mail' && (
                <InstitutionalMailModule
                  workspace={effectiveRole}
                  initialDraft={mailComposeDraft}
                  onConsumeDraft={handleConsumeMailDraft}
                />
              )}

              {safeActiveModule === 'schedules' &&
                (effectiveRole === 'direction' || effectiveRole === 'coordination') && (
                  <SchedulesModule
                    key={scheduleSpecialtyFilter}
                    entries={schedules}
                    conflicts={conflicts}
                    conflictingEntryIds={conflictingEntryIds}
                    initialSpecialtyFilter={scheduleSpecialtyFilter}
                    onAddEntry={handleAddSchedule}
                    onUpdateEntry={handleUpdateSchedule}
                    onDeleteEntry={handleDeleteSchedule}
                  />
                )}

              {safeActiveModule === 'bulletin' && effectiveRole !== 'control-studies' && (
                <BulletinProceduresModule
                  milestones={milestones}
                  notices={notices}
                  onUpdateMilestone={handleUpdateMilestone}
                  onAddNotice={handleAddNotice}
                  onDeleteNotice={handleDeleteNotice}
                  onCreateDocumentFromProcedure={handleCreateDocFromProcedure}
                />
              )}

              {safeActiveModule === 'assistant' && (
                <AssistantModule
                  messages={chatMessages}
                  workspaceContext={assistantWorkspaceContext}
                  assistantArea={assistantArea}
                  canChangeAssistantArea={canSwitchAreas}
                  areaPreferenceSaving={areaPreferenceSaving}
                  assistantAreaReady={areaPreferenceLoaded}
                  onChangeAssistantArea={handleAssistantAreaChange}
                  onSynchronizedAssistantArea={handleSynchronizedAssistantArea}
                  onUpdateMessages={setChatMessages}
                  onSendDraftToDocuments={handleSendAssistantDraft}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
