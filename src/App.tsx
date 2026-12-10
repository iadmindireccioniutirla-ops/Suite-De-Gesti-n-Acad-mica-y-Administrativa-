import { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  ChevronDown,
  Clock,
  FileText,
  GraduationCap,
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
import { ControlStudyModule } from './components/ControlStudyModule';
import { DashboardModule } from './components/DashboardModule';
import { DocumentsModule } from './components/DocumentsModule';
import { InstitutionalLogo } from './components/InstitutionalMedia';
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

type PrimaryRole = 'direction' | 'control-studies' | 'secretariat';

const ADMIN_MASTER_EMAIL = 'iadmindireccioniutirla@gmail.com';

const STORAGE_KEYS = {
  schedules: 'iutirla_pzo_schedules_v1',
  milestones: 'iutirla_pzo_milestones_v1',
  notices: 'iutirla_pzo_notices_v1',
  draft: 'iutirla_pzo_doc_draft_v1',
  chat: 'iutirla_pzo_chat_v1',
  controlStudyChat: 'iutirla_pzo_chat_control_study_v1',
  secretariatChat: 'iutirla_pzo_chat_secretariat_v1',
  assistantArea: 'iutirla_pzo_assistant_area_v1',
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

function isMasterAdminSession(session: SessionState | null): boolean {
  if (!session) return false;
  return session.email.trim().toLowerCase() === ADMIN_MASTER_EMAIL;
}

function resolveAccountRole(session: SessionState | null): PrimaryRole {
  if (!session) return 'direction';
  const email = session.email.trim().toLowerCase();
  if (email === ADMIN_MASTER_EMAIL) {
    return 'direction';
  }
  if (email.includes('secretaria') || session.roles.includes('secretariat')) {
    return 'secretariat';
  }
  if (
    email.includes('controldeestudio') ||
    email.includes('controlestudio') ||
    session.roles.some((r) => r === 'control-studies' || r === 'control_estudios')
  ) {
    return 'control-studies';
  }
  return 'direction';
}

function roleBadgeLabel(role: PrimaryRole): string {
  if (role === 'control-studies') return 'Control de Estudios';
  if (role === 'secretariat') return 'Secretaría';
  return 'Dirección';
}

function mapRoleToAssistantArea(role: PrimaryRole): AssistantArea {
  if (role === 'control-studies') return 'control_estudios';
  return 'direccion';
}

const DEFAULT_DRAFT: OfficialDocumentDraft = {
  ...DOCUMENT_TEMPLATES.Memorando,
  cityAndDate: 'Puerto Ordaz, Estado Bolívar, [FECHA]',
};

const DIRECTION_NAV_ITEMS: Array<{
  id: ModuleId;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Panel Principal', icon: LayoutDashboard },
  { id: 'documents', label: 'Documentos Oficiales', icon: FileText },
  { id: 'schedules', label: 'Horarios y Carga', icon: Clock },
  { id: 'bulletin', label: 'Cartelera y Trámites', icon: CalendarDays },
  { id: 'assistant', label: 'Asistente IA', icon: Sparkles },
  { id: 'control-study', label: 'Control de Estudio', icon: GraduationCap },
];

const CONTROL_STUDY_NAV_ITEMS: Array<{
  id: ModuleId;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'documents', label: 'Correo Institucional', icon: Mail },
  { id: 'control-study', label: 'Control de Estudios', icon: GraduationCap },
  { id: 'assistant', label: 'Asistente IA', icon: Sparkles },
];

const SECRETARIAT_NAV_ITEMS: Array<{
  id: ModuleId;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'documents', label: 'Correo y Documentos', icon: Mail },
  { id: 'bulletin', label: 'Cartelera y Trámites', icon: CalendarDays },
  { id: 'assistant', label: 'Asistente IA', icon: Sparkles },
];

function navItemsForViewRole(role: PrimaryRole) {
  if (role === 'control-studies') return CONTROL_STUDY_NAV_ITEMS;
  if (role === 'secretariat') return SECRETARIAT_NAV_ITEMS;
  return DIRECTION_NAV_ITEMS;
}

function defaultModuleForViewRole(role: PrimaryRole): ModuleId {
  if (role === 'control-studies') return 'control-study';
  if (role === 'secretariat') return 'documents';
  return 'dashboard';
}

export default function App() {
  const [session, setSession] = useState<SessionState | null>(() => readValidSession());
  const [loginError, setLoginError] = useState<string | null>(null);

  const accountRole = useMemo(() => resolveAccountRole(session), [session]);
  const canSwitchAreas = useMemo(() => isMasterAdminSession(session), [session]);

  const [viewedRole, setViewedRole] = useState<PrimaryRole>(() =>
    resolveAccountRole(readValidSession()),
  );

  useEffect(() => {
    setViewedRole(accountRole);
  }, [accountRole]);

  const activeViewRole: PrimaryRole = canSwitchAreas ? viewedRole : accountRole;
  const navItems = useMemo(() => navItemsForViewRole(activeViewRole), [activeViewRole]);

  const [activeModule, setActiveModule] = useState<ModuleId>(() =>
    defaultModuleForViewRole(resolveAccountRole(readValidSession())),
  );

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [assistantArea, setAssistantArea] = useState<AssistantArea>(() =>
    mapRoleToAssistantArea(resolveAccountRole(readValidSession())),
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

  const getChatKeyForCurrentUser = (area: AssistantArea, role: PrimaryRole): string => {
    if (role === 'control-studies' || area === 'control_estudios') {
      return STORAGE_KEYS.controlStudyChat;
    }
    if (role === 'secretariat') {
      return STORAGE_KEYS.secretariatChat;
    }
    return STORAGE_KEYS.chat;
  };

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() => {
    const initialRole = resolveAccountRole(readValidSession());
    const initialArea = mapRoleToAssistantArea(initialRole);
    return readStorage(getChatKeyForCurrentUser(initialArea, initialRole), []);
  });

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
    try {
      const storageKey = getChatKeyForCurrentUser(assistantArea, activeViewRole);
      window.localStorage.setItem(storageKey, JSON.stringify(chatMessages.slice(-40)));
    } catch {
      // ignore storage quota issues
    }
  }, [assistantArea, activeViewRole, chatMessages]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.assistantArea, JSON.stringify(assistantArea));
    } catch {
      // ignore storage quota issues
    }
  }, [assistantArea]);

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
    if (assistantArea !== 'control_estudios') return workspaceContext;
    const controlStudySchedule = SCHEDULE_DATA.map((block) =>
      [
        block.timeRange,
        ...(['lunes', 'martes', 'miercoles', 'jueves', 'viernes'] as const).map(
          (day) =>
            `${day}: ${block.days[day] ?? 'Sin actividad'}${block.rooms[day] ? ` (Aula ${block.rooms[day]})` : ''}`,
        ),
      ].join(' | '),
    );
    return [
      'Área de respuesta seleccionada: Control de Estudios.',
      'Responde de forma conversacional y dinámica (estilo Gemini) con base en los datos disponibles y sin inventar información.',
      'Ingreso institucional registrado: 07:30 AM.',
      'Horario: Informática, Segundo Trimestre.',
      ...controlStudySchedule,
      'Capturas de comprobantes en esta Suite: máximo 6 MB; registro solo local, sin envío automático al SAA ni por correo.',
      'Avales/facturas: solo solicitudes y copias locales; la emisión oficial requiere validación institucional.',
      'Mora: el plazo de 15 días se aplica solo si corresponde al caso confirmado; vencido el plazo, orientar a Atención al Cliente.',
      'Asistencia y permisos: no hay requisitos específicos confirmados; usar [DATO PENDIENTE DE CONFIRMAR].',
      workspaceContext,
    ].join('\n');
  }, [assistantArea, workspaceContext]);

  const handleAuthenticated = (email: string, expiresAt: number, roles: WorkspaceRole[]) => {
    const nextSession: SessionState = { email, expiresAt, roles };
    const nextRole = resolveAccountRole(nextSession);
    const nextArea = mapRoleToAssistantArea(nextRole);

    setSession(nextSession);
    setViewedRole(nextRole);
    setLoginError(null);
    setAssistantArea(nextArea);
    setChatMessages(readStorage(getChatKeyForCurrentUser(nextArea, nextRole), []));
    setActiveModule(defaultModuleForViewRole(nextRole));
  };

  const handleSwitchViewedRole = (nextRole: PrimaryRole) => {
    if (!canSwitchAreas) return;
    setViewedRole(nextRole);
    const nextArea = mapRoleToAssistantArea(nextRole);
    setAssistantArea(nextArea);
    setChatMessages(readStorage(getChatKeyForCurrentUser(nextArea, nextRole), []));
    setScheduleSpecialtyFilter('Todas');
    setActiveModule(defaultModuleForViewRole(nextRole));
  };

  const handleLogout = () => {
    setSession(null);
    setMobileMenuOpen(false);
  };

  const handleNavigate = (module: ModuleId) => {
    if (module !== 'schedules') {
      setScheduleSpecialtyFilter('Todas');
    }
    if (module === 'control-study' && assistantArea !== 'control_estudios') {
      setAssistantArea('control_estudios');
      setChatMessages(readStorage(STORAGE_KEYS.controlStudyChat, []));
    }
    setActiveModule(module);
    setMobileMenuOpen(false);
  };

  const handleAssistantAreaChange = (nextArea: AssistantArea) => {
    if (nextArea === assistantArea) return;
    setAssistantArea(nextArea);
    setChatMessages(readStorage(getChatKeyForCurrentUser(nextArea, activeViewRole), []));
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
    setNotices((prev) => prev.
