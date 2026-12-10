/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Módulo Interactivo de Registro de Comprobantes de Pagos (IUTIRLA SAA)
 * Almacenamiento local persistente con validación estricta de captura (≤ 6 MB)
 */

import React, { useState, useRef, useEffect } from 'react';
import { INSTITUTION_INFO, PaymentSubmission } from '../data/iutirlaData';
import {
  subscribeCentralPayments,
  saveCentralPayment,
  updateCentralPaymentStatus,
} from '../utils/paymentStorage';
import { PaymentQuickActionsBar } from './PaymentQuickActionsBar';
import {
  Upload,
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  X,
  ShieldCheck,
  FileCheck,
  Mail,
  FileText,
  Clock,
  XCircle,
  Eye,
  Loader2,
} from 'lucide-react';

interface InteractivePaymentWidgetProps {
  onClose?: () => void;
  onViewInvoice: (submission: PaymentSubmission) => void;
}

export const InteractivePaymentWidget: React.FC<InteractivePaymentWidgetProps> = ({
  onClose,
  onViewInvoice,
}) => {
  const [studentName, setStudentName] = useState<string>('');
  const [idNumber, setIdNumber] = useState<string>('');
  const [bankName, setBankName] = useState<string>('Banesco');
  const [referenceNumber, setReferenceNumber] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [currency, setCurrency] = useState<'VES' | 'USD'>('VES');
  const [concept, setConcept] = useState<string>('Inscripción - Informática (Segundo Trimestre)');
  const [paymentDate, setPaymentDate] = useState<string>(new Date().toISOString().split('T')[0]);

  // File upload & 6MB validation
  const [file, setFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submittingStep, setSubmittingStep] = useState<string>('');
  const [successToast, setSuccessToast] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Persisted local payments list
  const [paymentsList, setPaymentsList] = useState<PaymentSubmission[]>([]);
  const [generatedSubmission, setGeneratedSubmission] = useState<PaymentSubmission | null>(null);

  // Subscribe to central payment store
  useEffect(() => {
    const unsubscribe = subscribeCentralPayments((list) => {
      setPaymentsList(list);
    });
    return () => unsubscribe();
  }, []);

  const handleFile = (selectedFile: File) => {
    setFileError(null);
    setFormError(null);
    if (selectedFile.size <= 0) {
      setFileError('El archivo seleccionado está vacío.');
      setFile(null);
      setFilePreview(null);
      return;
    }
    if (selectedFile.size > INSTITUTION_INFO.maxUploadSizeBytes) {
      const sizeMB = (selectedFile.size / (1024 * 1024)).toFixed(2);
      setFileError(
        `El archivo pesa ${sizeMB} MB y supera el límite reglamentario estricto de ${INSTITUTION_INFO.maxUploadSizeMB} MB. Por favor comprima o recorte la captura antes de subirla.`
      );
      setFile(null);
      setFilePreview(null);
      return;
    }
    setFile(selectedFile);
    const reader = new FileReader();
    reader.onload = () => {
      setFilePreview(reader.result as string);
    };
    reader.readAsDataURL(selectedFile);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsedAmount = parseFloat(amount);
    if (!studentName.trim() || !idNumber.trim() || !referenceNumber.trim() || Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      setFormError('Complete nombre, cédula, número de referencia y un monto válido mayor a cero.');
      return;
    }
    if (!file) {
      setFormError('Debe adjuntar la imagen o captura del comprobante de transferencia (máximo 6 MB).');
      return;
    }

    setIsSubmitting(true);
    setSubmittingStep('Guardando en portal local...');

    const newId = `SAA-2026-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;
    const newSub: PaymentSubmission = {
      id: newId,
      studentName: studentName.trim().slice(0, 120),
      idNumber: idNumber.trim().slice(0, 30),
      referenceNumber: referenceNumber.trim().slice(0, 40),
      bankName: bankName.slice(0, 80),
      amount: parsedAmount,
      currency,
      concept: concept.trim().slice(0, 200),
      paymentDate: paymentDate.slice(0, 20),
      fileName: file.name.slice(0, 255),
      fileSizeBytes: file.size,
      fileDataUrl: filePreview || undefined,
      status: 'en_revision',
      invoiceNumber: `REG-SAA-${Date.now().toString().slice(-8)}`,
      notes: 'Comprobante guardado localmente y pendiente de verificación.',
      sourceModule: 'saa_pagos',
    };

    try {
      await saveCentralPayment(newSub);
      setSuccessToast(`Comprobante ${newSub.invoiceNumber} guardado localmente y pendiente de verificación.`);
      setGeneratedSubmission(newSub);
      setTimeout(() => setSuccessToast(null), 6000);
    } catch (err) {
      console.error('Error saving payment:', err);
      setFormError('Ocurrió un error inesperado al procesar el pago. Se intentará conservar el respaldo local.');
    } finally {
      setIsSubmitting(false);
      setSubmittingStep('');
    }
  };

  const handleUpdateVerificationStatus = async (
    item: PaymentSubmission,
    newStatus: PaymentSubmission['status']
  ) => {
    try {
      const updated = await updateCentralPaymentStatus(item.id, newStatus);
      if (updated) {
        if (generatedSubmission?.id === item.id) {
          setGeneratedSubmission(updated);
        }
        setSuccessToast(`Estado de ${item.studentName} actualizado a ${newStatus.toUpperCase()}`);
        setTimeout(() => setSuccessToast(null), 3000);
      }
    } catch (err) {
      console.error('Error updating status:', err);
    }
  };

  const renderStatusBadge = (status: PaymentSubmission['status']) => {
    if (status === 'verificado') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-800 border border-emerald-500/30 text-[10px] font-semibold">
          <CheckCircle2 className="w-3 h-3 text-emerald-700" />
          Verificado
        </span>
      );
    }
    if (status === 'rechazado') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-800 border border-rose-500/30 text-[10px] font-semibold">
          <XCircle className="w-3 h-3 text-rose-700" />
          Rechazado
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#8B0000]/20 text-[#8B0000] border border-[#8B0000]/30 text-[10px] font-semibold">
        <Clock className="w-3 h-3 text-[#8B0000]" />
        En Revisión
      </span>
    );
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xl text-slate-900 my-4 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-700 flex items-center justify-center font-bold">
            <CreditCard className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 flex flex-wrap items-center gap-2">
              2. Registro de Comprobantes de Pagos (IUTIRLA SAA)
              <span className="text-[10px] font-semibold bg-emerald-500/20 text-emerald-800 px-2 py-0.5 rounded-full">
                Captura Máx. 6 MB
              </span>
            </h4>
            <p className="text-xs text-slate-500">
              Contacto institucional para remisión manual:{' '}
              <strong className="text-emerald-700 font-mono">{INSTITUTION_INFO.paymentEmail}</strong>
            </p>
          </div>
        </div>

        {onClose && (
          <button
            onClick={onClose}
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Success Notification */}
      {successToast && (
        <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-500/40 text-emerald-800 text-xs flex items-center gap-2 font-medium">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{successToast}</span>
        </div>
      )}

      {/* Local storage notice */}
      <div className="p-3 bg-slate-100 border border-slate-200 rounded-xl text-xs text-slate-700 space-y-1">
        <div className="flex items-center gap-2 text-[#8B0000] font-semibold">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>Registro local en este navegador</span>
        </div>
        <p className="text-[11px] text-slate-500 leading-relaxed">
          El comprobante se guarda localmente con estado pendiente de verificación institucional. Puede copiar el resumen o imprimirlo/guardarlo como PDF; la remisión y validación oficial deben realizarse por los canales institucionales.
        </p>
      </div>

      {generatedSubmission ? (
        <div className="p-4 bg-emerald-50/40 border border-emerald-500/40 rounded-xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-emerald-700 font-bold text-sm">
              <CheckCircle2 className="w-5 h-5 text-emerald-700" />
              <span>Comprobante guardado localmente</span>
            </div>
            {renderStatusBadge(generatedSubmission.status)}
          </div>

          <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-[11px] text-slate-700 flex flex-wrap items-center justify-between gap-2">
            <span>
              Contacto para remisión manual:{' '}
              <strong className="text-slate-900 font-mono">{INSTITUTION_INFO.paymentEmail}</strong>
            </span>
            <span className="text-emerald-700 font-semibold">
              Pendiente de verificación institucional
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <span className="text-slate-500 block">Factura / Aval Folio:</span>
              <strong className="text-slate-900 font-mono">{generatedSubmission.invoiceNumber}</strong>
            </div>
            <div>
              <span className="text-slate-500 block">Referencia:</span>
              <strong className="text-slate-900 font-mono">{generatedSubmission.referenceNumber}</strong>
            </div>
            <div>
              <span className="text-slate-500 block">Monto Consignado:</span>
              <strong className="text-[#8B0000] font-mono">
                {generatedSubmission.amount.toFixed(2)} {generatedSubmission.currency}
              </strong>
            </div>
            <div>
              <span className="text-slate-500 block">Captura Validada:</span>
              <strong className="text-emerald-800">
                {(generatedSubmission.fileSizeBytes / (1024 * 1024)).toFixed(2)} MB (≤ 6 MB)
              </strong>
            </div>
          </div>

          {/* Dedicated 3 Action Buttons requested by user */}
          <PaymentQuickActionsBar
            submission={generatedSubmission}
            onViewInvoice={onViewInvoice}
          />

          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={() => {
                setGeneratedSubmission(null);
                setFile(null);
                setFilePreview(null);
                setReferenceNumber('');
              }}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition-colors border border-slate-200"
            >
              Registrar Otro Pago
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-xl bg-rose-50/50 border border-rose-500/50 text-rose-800 text-xs flex items-center gap-2 font-medium">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-slate-500 mb-1 font-medium">Nombre del Docente / Estudiante</label>
              <input
                type="text"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                required
                className="w-full bg-slate-100 border border-slate-200 rounded-lg px-3 py-2 text-slate-900 outline-hidden focus:border-[#8B0000]"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1 font-medium">Cédula de Identidad</label>
              <input
                type="text"
                value={idNumber}
                onChange={(e) => setIdNumber(e.target.value)}
                required
                className="w-full bg-slate-100 border border-slate-200 rounded-lg px-3 py-2 text-slate-900 outline-hidden focus:border-[#8B0000]"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1 font-medium">Banco Emisor</label>
              <select
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                className="w-full bg-slate-100 border border-slate-200 rounded-lg px-3 py-2 text-slate-900 outline-hidden focus:border-[#8B0000]"
              >
                <option value="Banesco">Banesco Banco Universal</option>
                <option value="Banco de Venezuela">Banco de Venezuela</option>
                <option value="Mercantil">Banco Mercantil</option>
                <option value="Bancaribe">Bancaribe</option>
                <option value="Provincial">BBVA Provincial</option>
                <option value="BNC">Banco Nacional de Crédito</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-500 mb-1 font-medium">Número de Referencia de Transferencia</label>
              <input
                type="text"
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value)}
                placeholder="Ej. 0098412491"
                required
                className="w-full bg-slate-100 border border-slate-200 rounded-lg px-3 py-2 text-slate-900 outline-hidden focus:border-[#8B0000] font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1 font-medium">Monto Transferido</label>
              <div className="flex gap-2">
                <input
                  type="number"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                  className="w-full bg-slate-100 border border-slate-200 rounded-lg px-3 py-2 text-slate-900 outline-hidden focus:border-[#8B0000] font-mono"
                />
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as 'VES' | 'USD')}
                  className="bg-slate-100 border border-slate-200 rounded-lg px-2 text-slate-900 outline-hidden"
                >
                  <option value="VES">VES</option>
                  <option value="USD">USD</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-slate-500 mb-1 font-medium">Fecha de Transferencia</label>
              <input
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                required
                className="w-full bg-slate-100 border border-slate-200 rounded-lg px-3 py-2 text-slate-900 outline-hidden focus:border-[#8B0000]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-slate-500 mb-1 font-medium">Concepto del Pago</label>
              <input
                type="text"
                value={concept}
                onChange={(e) => setConcept(e.target.value)}
                required
                className="w-full bg-slate-100 border border-slate-200 rounded-lg px-3 py-2 text-slate-900 outline-hidden focus:border-[#8B0000]"
              />
            </div>
          </div>

          {/* Drag & Drop Capture Box with 6 MB Validation */}
          <div>
            <label className="block text-slate-500 text-xs mb-1 font-medium">
              Imagen o Captura de Transferencia Bancaria (Límite estricto: Máximo 6 MB)
            </label>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragOver(true);
              }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-5 text-center cursor-pointer transition-all ${
                isDragOver
                  ? 'border-[#8B0000] bg-[#8B0000]/10'
                  : fileError
                  ? 'border-rose-500 bg-rose-500/10'
                  : file
                  ? 'border-emerald-500 bg-emerald-500/10'
                  : 'border-slate-200 hover:border-slate-500 bg-slate-100/40'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif,application/pdf"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files && e.target.files[0]) {
                    handleFile(e.target.files[0]);
                  }
                }}
              />

              {file ? (
                <div className="flex items-center justify-center gap-3 text-xs">
                  {filePreview && file.type.startsWith('image/') ? (
                    <img
                      src={filePreview}
                      alt="Captura de pago"
                      className="w-12 h-12 rounded-lg object-cover border border-emerald-500/50 shrink-0"
                    />
                  ) : (
                    <FileText className="w-6 h-6 text-emerald-700 shrink-0" />
                  )}
                  <div className="text-left">
                    <p className="font-semibold text-slate-900">{file.name}</p>
                    <p className="text-[11px] text-emerald-700">
                      {(file.size / (1024 * 1024)).toFixed(2)} MB · Validado conforme (≤ 6 MB)
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-1">
                  <Upload className="w-6 h-6 text-slate-500 mx-auto" />
                  <p className="text-xs font-semibold text-slate-700">
                    Arrastre su comprobante bancario aquí o haga clic para examinar
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Formatos admitidos: PNG, JPG, WEBP, PDF (Máximo admitido: 6 MB)
                  </p>
                </div>
              )}
            </div>

            {fileError && (
              <p className="text-xs text-rose-700 mt-2 flex items-center gap-1 font-semibold">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                {fileError}
              </p>
            )}
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 bg-[#8B0000] hover:bg-[#720000] disabled:opacity-50 text-white font-bold text-xs rounded-xl transition-colors shadow-lg flex items-center gap-2"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 text-slate-900 animate-spin" />
                  <span>{submittingStep || 'Guardando localmente...'}</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4 text-slate-900" />
                  <span>Registrar comprobante localmente</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* Local Live Payments & Verification Status List */}
      {paymentsList.length > 0 && (
        <div className="pt-3 border-t border-slate-200 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700">
              Registros de Pago Recientes y Estado de Verificación ({paymentsList.length})
            </span>
          </div>

          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {paymentsList.map((item) => (
              <div
                key={item.id}
                className="p-3 rounded-xl bg-slate-100/70 border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900">{item.studentName}</span>
                    <span className="font-mono text-[11px] text-slate-500">{item.idNumber}</span>
                    {renderStatusBadge(item.status)}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Folio: <strong className="text-[#8B0000] font-mono">{item.invoiceNumber}</strong> · Ref:{' '}
                    <span className="font-mono text-slate-700">{item.referenceNumber}</span> ({item.bankName}) ·{' '}
                    <strong className="text-emerald-800">
                      {item.amount.toFixed(2)} {item.currency}
                    </strong>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {/* Status Toggle Buttons */}
                  <div className="flex items-center gap-1">
                    {item.status !== 'verificado' && (
                      <button
                        type="button"
                        onClick={() => handleUpdateVerificationStatus(item, 'verificado')}
                        className="px-2 py-1 rounded bg-emerald-600/20 hover:bg-emerald-600/40 text-emerald-800 text-[11px] font-semibold border border-emerald-500/30"
                        title="Marcar como verificado"
                      >
                        ✓ Verificar
                      </button>
                    )}
                    {item.status !== 'en_revision' && (
                      <button
                        type="button"
                        onClick={() => handleUpdateVerificationStatus(item, 'en_revision')}
                        className="px-2 py-1 rounded bg-amber-600/20 hover:bg-amber-600/40 text-[#8B0000] text-[11px] font-semibold border border-[#8B0000]/30"
                        title="Marcar en revisión"
                      >
                        En Revisión
                      </button>
                    )}
                    {item.status !== 'rechazado' && (
                      <button
                        type="button"
                        onClick={() => handleUpdateVerificationStatus(item, 'rechazado')}
                        className="px-2 py-1 rounded bg-rose-600/20 hover:bg-rose-600/40 text-rose-800 text-[11px] font-semibold border border-rose-500/30"
                        title="Marcar como rechazado"
                      >
                        Rechazar
                      </button>
                    )}
                  </div>

                  {/* Copia del resumen e impresión local */}
                  <PaymentQuickActionsBar
                    submission={item}
                    onViewInvoice={onViewInvoice}
                    compact
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
