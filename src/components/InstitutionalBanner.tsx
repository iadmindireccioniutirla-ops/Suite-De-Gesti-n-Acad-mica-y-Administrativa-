/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { INSTITUTION_INFO } from '../data/iutirlaData';
import { ShieldCheck, Clock, FileCheck } from 'lucide-react';

interface InstitutionalBannerProps {
  onSelectOption?: (id: number) => void;
}

export const InstitutionalBanner: React.FC<InstitutionalBannerProps> = () => {
  return (
    <section className="bg-slate-900 text-white border-b border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10">
        <div className="max-w-4xl space-y-4">
          {/* Main Title & Authority Statement */}
          <div className="flex items-center gap-2 text-xs font-medium text-amber-400">
            <ShieldCheck className="w-4 h-4 shrink-0 text-amber-400" />
            <span>{INSTITUTION_INFO.department}</span>
            <span aria-hidden="true">·</span>
            <span className="text-slate-300">{INSTITUTION_INFO.subDepartment}</span>
          </div>

          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-white leading-tight">
            Control de Estudio — Personal Docente
          </h1>

          <p className="text-sm sm:text-base text-slate-300 max-w-3xl leading-relaxed">
            Sistema integral de gestión institucional para el IUTIRLA. Desarrollado por los alumnos{' '}
            <strong className="text-amber-400 font-semibold">{INSTITUTION_INFO.authors.join(' y ')}</strong>{' '}
            para asistir al personal docente y autorizado en la consulta de horarios, procesos de pago en SAA, registro de avales y control de mora institucional.
          </p>

          {/* Unboxed Institutional Key Metadata */}
          <div className="pt-2 flex flex-wrap items-center gap-y-2 gap-x-4 text-xs text-slate-400">
            <span className="flex items-center gap-1.5 text-slate-200">
              <Clock className="w-3.5 h-3.5 text-amber-400" />
              <span>Ingreso: <strong>{INSTITUTION_INFO.entryTime}</strong></span>
            </span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span>Carrera: <strong className="text-slate-200">{INSTITUTION_INFO.career} ({INSTITUTION_INFO.quarter})</strong></span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="flex items-center gap-1.5 text-slate-200">
              <FileCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>Captura SAA: <strong>Máx. {INSTITUTION_INFO.maxUploadSizeMB} MB</strong></span>
            </span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span>Facturación: <strong className="text-amber-300">Exclusivamente Digital</strong></span>
          </div>
        </div>
      </div>
    </section>
  );
};
