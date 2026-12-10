/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Datos Oficiales del Departamento de Control de Estudio - IUTIRLA
 * Desarrollado por: Reyes Farías y Jesús Muñoz
 */

export interface ScheduleBlock {
  id: string;
  timeRange: string;
  startTime: string; // "07:30"
  endTime: string;   // "08:15"
  days: {
    lunes: string | null;
    martes: string | null;
    miercoles: string | null;
    jueves: string | null;
    viernes: string | null;
  };
  rooms: {
    lunes: string | null;
    martes: string | null;
    miercoles: string | null;
    jueves: string | null;
    viernes: string | null;
  };
}

export interface SubjectMeta {
  code: string;
  name: string;
  room: string;
  credits: number;
  color: string;
  teacher?: string;
  description?: string;
}

export const INSTITUTION_INFO = {
  name: 'Instituto Universitario de Tecnología Industrial "Rodolfo Loero Arismendi"',
  acronym: 'IUTIRLA',
  department: 'Departamento de Control de Estudio',
  subDepartment: 'Personal Docente y Autorizado',
  authors: ['Reyes Farías', 'Jesús Muñoz'],
  entryTime: '07:30 AM',
  exitTimePolicy: 'Corresponde a la finalización de la última materia en ejecución según el horario.',
  career: 'Informática',
  quarter: 'Segundo Trimestre',
  maxUploadSizeMB: 6,
  maxUploadSizeBytes: 6 * 1024 * 1024,
  paymentEmail: 'iacontroldeestudioiutirlag@gmail.com',
  menuHeader: 'A continuación te daré una serie de opciones con funciones correspondientes a la función de departamento de control de estudio:',
  menuOptions: [
    {
      id: 1,
      title: 'Horarios y horas de ingreso de la institución',
      description: 'Consulta de hora de ingreso (07:30 AM), salida y cronograma semanal de Informática (Segundo Trimestre).'
    },
    {
      id: 2,
      title: 'Registro de comprobantes de pagos',
      description: 'Carga local de transferencias, validación de captura (máx. 6 MB) y copia del resumen para remisión manual.'
    },
    {
      id: 3,
      title: 'Aval (Facturación y Aval Oficial)',
      description: 'Registro local de solicitudes y copias imprimibles; la emisión y validación oficial requieren revisión institucional.'
    },
    {
      id: 4,
      title: 'Mora y materias pendientes',
      description: 'Calculadora de lapsos reglamentarios (15 días), alerta de mora y derivación obligatoria al Departamento de Atención al Cliente.'
    }
  ]
};

export const DAILY_EXIT_TIMES: Record<string, { exitTime: string; lastSubject: string; classroom: string; totalBlocks: number }> = {
  lunes: {
    exitTime: '10:35 AM',
    lastSubject: 'Inteligencia Emocional',
    classroom: '20',
    totalBlocks: 4
  },
  martes: {
    exitTime: '12:10 PM',
    lastSubject: 'Organización y Estructura del Computador',
    classroom: '20',
    totalBlocks: 6
  },
  miercoles: {
    exitTime: '12:10 PM',
    lastSubject: 'Estructura de Datos',
    classroom: '20',
    totalBlocks: 6
  },
  jueves: {
    exitTime: '12:10 PM',
    lastSubject: 'Programación I',
    classroom: '20',
    totalBlocks: 4 // Note: Blocks 1 and 2 are Sin actividad on Thursdays, classes run 09:05 to 12:10
  },
  viernes: {
    exitTime: '12:10 PM',
    lastSubject: 'Inglés Instrumental II',
    classroom: '20',
    totalBlocks: 6
  }
};

export const SUBJECTS_LIST: Record<string, SubjectMeta> = {
  'Organización y Estructura del Computador': {
    code: 'INF-201',
    name: 'Organización y Estructura del Computador',
    room: '20',
    credits: 3,
    color: 'border-blue-500/40 bg-blue-500/10 text-blue-900',
    description: 'Arquitectura interna de hardware, buses de datos, registros, memoria y microprocesadores.'
  },
  'Inglés Instrumental II': {
    code: 'ING-202',
    name: 'Inglés Instrumental II',
    room: '20',
    credits: 2,
    color: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-900',
    description: 'Comprensión de manuales técnicos, documentación informática y sintaxis en idioma inglés.'
  },
  'Matemática II': {
    code: 'MAT-203',
    name: 'Matemática II',
    room: '20',
    credits: 4,
    color: 'border-amber-500/40 bg-amber-500/10 text-amber-900',
    description: 'Cálculo diferencial e integral, límites, continuidad y aplicaciones analíticas a la ingeniería de sistemas.'
  },
  'Inteligencia Emocional': {
    code: 'HUM-204',
    name: 'Inteligencia Emocional',
    room: '20',
    credits: 2,
    color: 'border-rose-500/40 bg-rose-500/10 text-rose-900',
    description: 'Habilidades blandas, liderazgo ético, resiliencia y trabajo colaborativo para el profesional tecnológico.'
  },
  'Estructura de Datos': {
    code: 'INF-205',
    name: 'Estructura de Datos',
    room: '20',
    credits: 4,
    color: 'border-indigo-500/40 bg-indigo-500/10 text-indigo-900',
    description: 'Listas enlazadas, pilas, colas, árboles binarios, grafos y algoritmos de optimización de memoria.'
  },
  'Análisis y Diseño de Sistemas I': {
    code: 'INF-206',
    name: 'Análisis y Diseño de Sistemas I',
    room: '20',
    credits: 4,
    color: 'border-cyan-500/40 bg-cyan-500/10 text-cyan-900',
    description: 'Modelado orientado a objetos (UML), ciclo de vida del software, diagramas de flujo y requerimientos.'
  },
  'Programación I': {
    code: 'INF-207',
    name: 'Programación I',
    room: '20',
    credits: 4,
    color: 'border-violet-500/40 bg-violet-500/10 text-violet-900',
    description: 'Paradigmas de desarrollo de software, estructuras de control, funciones, modularidad y depuración.'
  }
};

export const SCHEDULE_DATA: ScheduleBlock[] = [
  {
    id: 'block-1',
    timeRange: '07:30 A 08:15',
    startTime: '07:30',
    endTime: '08:15',
    days: {
      lunes: 'Organización y Estructura del Computador',
      martes: 'Inglés Instrumental II',
      miercoles: 'Matemática II',
      jueves: null,
      viernes: 'Matemática II'
    },
    rooms: {
      lunes: '20',
      martes: '20',
      miercoles: '20',
      jueves: null,
      viernes: '20'
    }
  },
  {
    id: 'block-2',
    timeRange: '08:15 A 09:00',
    startTime: '08:15',
    endTime: '09:00',
    days: {
      lunes: 'Organización y Estructura del Computador',
      martes: 'Inglés Instrumental II',
      miercoles: 'Matemática II',
      jueves: null,
      viernes: 'Matemática II'
    },
    rooms: {
      lunes: '20',
      martes: '20',
      miercoles: '20',
      jueves: null,
      viernes: '20'
    }
  },
  {
    id: 'block-3',
    timeRange: '09:05 A 09:50',
    startTime: '09:05',
    endTime: '09:50',
    days: {
      lunes: 'Inteligencia Emocional',
      martes: 'Estructura de Datos',
      miercoles: 'Análisis y Diseño de Sistemas I',
      jueves: 'Análisis y Diseño de Sistemas I',
      viernes: 'Programación I'
    },
    rooms: {
      lunes: '20',
      martes: '20',
      miercoles: '20',
      jueves: '20',
      viernes: '20'
    }
  },
  {
    id: 'block-4',
    timeRange: '09:50 A 10:35',
    startTime: '09:50',
    endTime: '10:35',
    days: {
      lunes: 'Inteligencia Emocional',
      martes: 'Estructura de Datos',
      miercoles: 'Análisis y Diseño de Sistemas I',
      jueves: 'Análisis y Diseño de Sistemas I',
      viernes: 'Programación I'
    },
    rooms: {
      lunes: '20',
      martes: '20',
      miercoles: '20',
      jueves: '20',
      viernes: '20'
    }
  },
  {
    id: 'block-5',
    timeRange: '10:40 A 11:25',
    startTime: '10:40',
    endTime: '11:25',
    days: {
      lunes: null,
      martes: 'Organización y Estructura del Computador',
      miercoles: 'Estructura de Datos',
      jueves: 'Programación I',
      viernes: 'Inglés Instrumental II'
    },
    rooms: {
      lunes: null,
      martes: '20',
      miercoles: '20',
      jueves: '20',
      viernes: '20'
    }
  },
  {
    id: 'block-6',
    timeRange: '11:25 A 12:10',
    startTime: '11:25',
    endTime: '12:10',
    days: {
      lunes: null,
      martes: 'Organización y Estructura del Computador',
      miercoles: 'Estructura de Datos',
      jueves: 'Programación I',
      viernes: 'Inglés Instrumental II'
    },
    rooms: {
      lunes: null,
      martes: '20',
      miercoles: '20',
      jueves: '20',
      viernes: '20'
    }
  }
];

export interface PaymentSubmission {
  id: string;
  studentName: string;
  idNumber: string;
  referenceNumber: string;
  bankName: string;
  amount: number;
  currency: 'VES' | 'USD';
  concept: string;
  paymentDate: string;
  fileName: string;
  fileSizeBytes: number;
  fileDataUrl?: string;
  status: 'verificado' | 'en_revision' | 'rechazado';
  verifiedAt?: string;
  invoiceNumber: string;
  notes?: string;
  sourceModule?: 'saa_pagos' | 'aval_oficial';
}
