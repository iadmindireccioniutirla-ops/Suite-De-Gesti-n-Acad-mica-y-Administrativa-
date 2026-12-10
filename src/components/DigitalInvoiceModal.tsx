/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import type { PaymentSubmission } from '../data/iutirlaData';
import {
  X,
  Printer,
  CheckCircle,
  Clock,
  XCircle,
  ShieldCheck,
  FileCheck,
  Copy,
} from 'lucide-react';
import { copyPaymentSummaryToClipboard } from '../utils/paymentFormatting';

interface DigitalInvoiceModalProps {
  submission: PaymentSubmission | null;
  onClose: () => void;
}

export const DigitalInvoiceModal: React.FC<DigitalInvoiceModalProps> = ({ submission, onClose }) => {
  const [copied, setCopied] = useState<boolean>(false);

  if (!submission) return null;

  const handlePrint = () => {
    window.print();
  };

  const statusMeta =
    submission.status === 'verificado'
      ? {
          label: 'VERIFICADO EN REGISTRO LOCAL',
          colorClass: 'text-emerald-700 ',
          icon: <CheckCircle className="w-3.5 h-3.5" />,
        }
      : submission.status === 'rechazado'
      ? {
          label: 'RECHAZADO / OBSERVADO',
          colorClass: 'text-rose-700 ',
          icon: <XCircle className="w-3.5 h-3.5" />,
        }
      : {
          label: 'EN REVISIÓN',
          colorClass: 'text-[#8B0000] ',
          icon: <Clock className="w-3.5 h-3.5" />,
        };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#4b0d1a]/35 backdrop-blur-xs overflow-y-auto print:static print:p-0 print:bg-white print:overflow-visible">
      <div className="relative w-full max-w-2xl bg-white  rounded-2xl shadow-2xl border border-slate-200  overflow-hidden my-8 print:my-0 print:border-none print:shadow-none print:max-w-full">
        {/* Modal Header Controls (hidden on print) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 border-b border-slate-200  bg-slate-50  no-print">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600  shrink-0" />
            <span className="text-xs font-bold text-slate-900  uppercase tracking-wider">
              {submission.status === 'verificado'
                ? 'Registro de pago verificado localmente'
                : submission.status === 'en_revision'
                  ? 'Comprobante registrado · Pendiente de verificación'
                  : 'Comprobante rechazado · Revisar observaciones'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                const ok = await copyPaymentSummaryToClipboard(submission);
                if (ok) {
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2500);
                }
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700  bg-slate-200  hover:bg-slate-300  rounded-md transition-colors"
              title="Copiar resumen del pago al portapapeles"
            >
              <Copy className="w-3.5 h-3.5 text-[#8B0000]" />
              <span>{copied ? '¡Copiado!' : 'Copiar Resumen'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#720000] hover:bg-[#8B0000]    rounded-md transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Imprimir / PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-500 hover:text-slate-700  rounded-md transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable local payment record */}
        <div className="p-8 space-y-6 text-slate-900  bg-white  print:p-0 print:text-black">
          {/* Institutional reference header */}
          <div className="text-center pb-5 border-b-2 border-slate-200  space-y-1">
            <span className="text-[10px] uppercase tracking-widest text-slate-500 block">
              REPÚBLICA BOLIVARIANA DE VENEZUELA · MINISTERIO DEL PODER POPULAR PARA LA EDUCACIÓN UNIVERSITARIA
            </span>
            <h2 className="text-base sm:text-lg font-black tracking-tight text-[#720000] ">
              INSTITUTO UNIVERSITARIO DE TECNOLOGÍA INDUSTRIAL &quot;RODOLFO LOERO ARISMENDI&quot; (IUTIRLA)
            </h2>
            <p className="text-xs font-semibold text-slate-700 ">
              DEPARTAMENTO DE CONTROL DE ESTUDIO · SISTEMA INTEGRADO SAA
            </p>
            <div className="pt-2">
              <span className="inline-block px-3 py-1 bg-slate-100  border border-slate-300  rounded text-xs font-mono font-bold">
                {submission.status === 'verificado'
                  ? `REGISTRO VERIFICADO N° ${submission.invoiceNumber}`
                  : `REGISTRO DE COMPROBANTE N° ${submission.invoiceNumber}`}
              </span>
            </div>
            <p className="text-[10px] text-[#8B0000]  font-medium">
              {submission.status === 'verificado'
                ? '* Estado marcado en el registro local. No constituye por sí solo una verificación o emisión institucional.'
                : '* Registro pendiente de revisión; no constituye un aval ni una factura digital emitida.'}
            </p>
          </div>

          {/* Certificate Body Metadata Grid */}
          <div className="grid grid-cols-2 gap-4 text-xs">
            <div className="p-3 rounded-lg bg-slate-50  border border-slate-200 ">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                Datos del Titular
              </span>
              <p className="font-bold text-slate-900  text-sm">
                {submission.studentName}
              </p>
              <p className="text-slate-600  font-mono mt-0.5">
                C.I.: {submission.idNumber}
              </p>
              <p className="text-slate-500 text-[11px] mt-1">
                Carrera: Informática (Segundo Trimestre)
              </p>
            </div>

            <div className="p-3 rounded-lg bg-slate-50  border border-slate-200 ">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                Datos de la Transacción SAA
              </span>
              <p className="font-mono font-semibold text-slate-900 ">
                Ref: {submission.referenceNumber}
              </p>
              <p className="text-slate-600 ">
                Banco Emisor: {submission.bankName}
              </p>
              <p className="text-slate-500 text-[11px] mt-1 font-mono">
                Fecha Operación: {submission.paymentDate}
              </p>
            </div>
          </div>

          {/* Detailed Concept Breakdown Table */}
          <div className="border border-slate-200  rounded-lg overflow-hidden text-xs">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-100  border-b border-slate-200  text-slate-700  font-semibold">
                  <th className="py-2.5 px-3">Descripción del Trámite Institucional</th>
                  <th className="py-2.5 px-3 text-center">Estado</th>
                  <th className="py-2.5 px-3 text-right">Monto Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 ">
                <tr>
                  <td className="py-3 px-3">
                    <strong className="block text-slate-900 ">{submission.concept}</strong>
                    <span className="text-[11px] text-slate-500">
                      Archivo adjunto: {submission.fileName} ({(submission.fileSizeBytes / (1024 * 1024)).toFixed(2)} MB ≤ 6 MB)
                    </span>
                  </td>
                  <td className="py-3 px-3 text-center">
                    <span className={`inline-flex items-center gap-1 font-bold text-[11px] ${statusMeta.colorClass}`}>
                      {statusMeta.icon}
                      <span>{statusMeta.label}</span>
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right font-mono font-bold text-sm text-slate-900 ">
                    {submission.currency === 'VES' ? `Bs. ${submission.amount.toFixed(2)}` : `$ ${submission.amount.toFixed(2)}`}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Session Capture Preview if available */}
          {submission.fileDataUrl && submission.fileDataUrl.startsWith('data:image/') && (
            <div className="p-3 rounded-lg bg-slate-50  border border-slate-200  space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                Captura de Comprobante Adjunta
              </span>
              <img
                src={submission.fileDataUrl}
                alt={`Comprobante ${submission.fileName}`}
                className="max-h-48 rounded border border-slate-200  object-contain mx-auto"
              />
            </div>
          )}

          {/* Local reference and institutional validation notice */}
          <div className="pt-4 border-t border-slate-200  flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-3">
              <div className="w-14 h-14 bg-slate-100  border border-slate-300  rounded-md flex items-center justify-center p-1">
                <FileCheck className="w-10 h-10 text-slate-700 " />
              </div>
              <div className="text-[10px] text-slate-500 space-y-0.5">
                <span className="font-bold text-slate-700  block">
                  REFERENCIA DEL REGISTRO LOCAL
                </span>
                <span className="font-mono block">VERIF: {submission.id}</span>
                <span>Registro almacenado localmente en este navegador.</span>
              </div>
            </div>

            <div className="text-center sm:text-right">
              <div className="inline-block border-t-2 border-slate-200  pt-1 px-4 text-center">
                <span className="text-xs font-serif italic text-slate-800  block">
                  Dpto. de Control de Estudio
                </span>
                <span className="text-[10px] text-slate-500 block">
                  Copia informativa · Sin firma ni sello institucional
                </span>
                <span className={`text-[9px] font-mono block ${statusMeta.colorClass}`}>
                  {submission.status === 'verificado' ? '✓ CONCILIADO' : statusMeta.label}:{' '}
                  {submission.verifiedAt || submission.paymentDate}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
