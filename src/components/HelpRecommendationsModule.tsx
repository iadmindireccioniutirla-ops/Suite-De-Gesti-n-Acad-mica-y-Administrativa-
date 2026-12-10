/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { INSTITUTION_INFO } from '../data/iutirlaData';
import { 
  HelpCircle, 
  ShieldCheck, 
  Users, 
  Building, 
  CheckCircle2, 
  ChevronDown, 
  ChevronUp, 
  ExternalLink,
  PhoneCall
} from 'lucide-react';

export const HelpRecommendationsModule: React.FC = () => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const faqs = [
    {
      q: '¿Cuál es la hora oficial de ingreso y salida en la institución?',
      a: 'La hora reglamentaria de ingreso es a las 07:30 AM. La hora de salida corresponde a la culminación de la última materia asignada según el horario oficial del Segundo Trimestre de Informática.'
    },
    {
      q: '¿Por qué no aparece el número de cuenta bancaria directamente en pantalla?',
      a: 'Por la estricta política de "Seguridad Institucional y Fidelidad de Datos", el número de cuenta bancaria para transferencias oficiales debe ser solicitado en taquillas de Control de Estudio o consignarse en línea mediante asesoría autorizada. El sistema jamás proporciona números bancarios arbitrarios.'
    },
    {
      q: '¿Cuál es el peso máximo admitido para la captura de pago en SAA IUTIRLA?',
      a: 'El peso máximo permitido es de 6 MB por imagen o archivo (formatos PNG, JPG, WEBP o PDF). El sistema rechaza automáticamente archivos de mayor tamaño para garantizar la agilidad en la verificación.'
    },
    {
      q: '¿Puedo solicitar una factura física en taquilla después de pagar?',
      a: 'No. Las facturas son únicamente de manera digital; el IUTIRLA ya no implementa facturación física. Una vez conciliado el comprobante en SAA, se emitirá su factura digital o aval correspondiente.'
    },
    {
      q: '¿Qué sucede si se vence el lapso de tiempo admitido para cancelar una materia pendiente?',
      a: 'Si el lapso reglamentario ha expirado, no podrá efectuar el pago directo por el SAA y deberá dirigirse obligatoriamente al Departamento de Atención al Cliente para solicitar una extensión o regularización de su expediente.'
    },
    {
      q: '¿Quiénes desarrollaron esta solución para el IUTIRLA?',
      a: 'Este sistema de Control de Estudio para Personal Docente y Autorizado fue desarrollado por los alumnos Reyes Farías y Jesús Muñoz como aporte a la modernización tecnológica de la institución.'
    }
  ];

  return (
    <div className="space-y-8">
      {/* Policy Box */}
      <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex items-center gap-2 text-xs font-semibold text-blue-900 dark:text-amber-400 mb-1">
          <HelpCircle className="w-4 h-4 shrink-0" />
          <span>ASISTENCIA TÉCNICA Y LINEAMIENTOS DEL DEPARTAMENTO</span>
        </div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
          4. Ayuda y Recomendaciones
        </h2>
        <p className="text-xs text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
          Sección orientada a brindar asistencia técnica, pautas generales y orientación adicional sobre el uso del sistema y los procesos administrativos del departamento para el personal docente y autorizado.
        </p>

        {/* Authorship Box */}
        <div className="mt-4 p-4 rounded-lg bg-blue-50/70 dark:bg-slate-800/80 border border-blue-200 dark:border-slate-700 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-950 text-amber-400 font-bold flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <span className="text-xs font-bold text-slate-900 dark:text-white block">
                Autoría y Desarrollo del Sistema
              </span>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Desarrollado por los alumnos <strong className="text-blue-950 dark:text-amber-400">{INSTITUTION_INFO.authors.join(' y ')}</strong> para asistir al personal docente y autorizado del IUTIRLA.
              </p>
            </div>
          </div>

          <div className="text-xs font-mono text-slate-500 shrink-0">
            Fidelidad Absoluta a Datos Provistos
          </div>
        </div>
      </div>

      {/* Rules of Governance */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-2">
          <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 text-xs font-bold uppercase">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>1. Fidelidad Institucional</span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Se mantienen estrictamente los datos verificados del departamento. Si un dato no consta, se solicita acudir a la oficina correspondiente o consultar por los canales autorizados.
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-2">
          <div className="flex items-center gap-2 text-blue-900 dark:text-blue-400 text-xs font-bold uppercase">
            <Building className="w-4 h-4 shrink-0" />
            <span>2. Tono Institucional</span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Tono formal, administrativo y estructuras ordenadas (viñetas, tablas, memorandos claros) para facilitar la labor del personal docente y directivo.
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-2">
          <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 text-xs font-bold uppercase">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>3. Menú Numérico (1-4)</span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Estructuración fija de 4 áreas cardinales para resolución rápida: Horarios, Pagos SAA, Mora/Materias y Ayuda técnica.
          </p>
        </div>
      </div>

      {/* Institutional Directory */}
      <div className="bg-white dark:bg-slate-900 rounded-xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <PhoneCall className="w-4 h-4 text-blue-900 dark:text-amber-400" />
          <span>Directorio de Canales Oficiales y Departamentos</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1">
            <span className="text-xs font-bold text-slate-900 dark:text-white block">
              Control de Estudio
            </span>
            <p className="text-[11px] text-slate-500">
              Gestión académica, notas, horarios y avales digitales.
            </p>
            <span className="text-[11px] font-mono text-blue-900 dark:text-amber-400 block pt-1">
              Taquilla Edif. Central
            </span>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1">
            <span className="text-xs font-bold text-slate-900 dark:text-white block">
              Atención al Cliente
            </span>
            <p className="text-[11px] text-slate-500">
              Desbloqueo de mora, prórrogas y convenios de pago.
            </p>
            <span className="text-[11px] font-mono text-blue-900 dark:text-amber-400 block pt-1">
              Planta Baja · Taquilla 1 a 4
            </span>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1">
            <span className="text-xs font-bold text-slate-900 dark:text-white block">
              Coordinación Informática
            </span>
            <p className="text-[11px] text-slate-500">
              Planificación docente, laboratorios y aulas 13, 15, 16, 20.
            </p>
            <span className="text-[11px] font-mono text-blue-900 dark:text-amber-400 block pt-1">
              Piso 2 · Coordinación
            </span>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1">
            <span className="text-xs font-bold text-slate-900 dark:text-white block">
              Soporte de Desarrolladores
            </span>
            <p className="text-[11px] text-slate-500">
              Reyes Farías y Jesús Muñoz · Mantenimiento técnico.
            </p>
            <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 block pt-1">
              Canal Autorizado IUTIRLA
            </span>
          </div>
        </div>
      </div>

      {/* Accordion FAQ */}
      <div className="bg-white dark:bg-slate-900 rounded-xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          Preguntas Frecuentes Reglamentarias (FAQ)
        </h3>

        <div className="space-y-2">
          {faqs.map((faq, index) => {
            const isOpen = openFaq === index;
            return (
              <div
                key={index}
                className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden transition-colors"
              >
                <button
                  onClick={() => setOpenFaq(isOpen ? null : index)}
                  className="w-full text-left p-3.5 bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between gap-4 text-xs font-semibold text-slate-900 dark:text-white transition-colors"
                >
                  <span>{faq.q}</span>
                  {isOpen ? (
                    <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                  )}
                </button>
                {isOpen && (
                  <div className="p-3.5 bg-white dark:bg-slate-900 text-xs text-slate-600 dark:text-slate-300 leading-relaxed border-t border-slate-100 dark:border-slate-800">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
