/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Módulo de Aval (Facturación y Aval Oficial Digital)
 * Almacenamiento local persistente con validación estricta de comprobante (≤ 6 MB)
 */

import React, { useState, useEffect, useRef } from 'react';
import { INSTITUTION_INFO, PaymentSubmission } from '../data/iutirlaData';
import {
  subscribeCentralPayments,
  saveCentralPayment,
  updateCentralPaymentStatus,
} from '../utils/paymentStorage';
import { PaymentQuickActionsBar } from './PaymentQuickActionsBar';
import {
  FileCheck,
  Printer,
  Search,
  X,
  CheckCircle2,
  Plus,
  Upload,
  AlertTriangle,
  FileText,
  Clock,
  XCircle,
  ShieldCheck,
  Loader2,
} from 'lucide-react';

interface InteractiveAvalWidgetProps {
  onClose?: () => void;
  onViewInvoice: (submission: PaymentSubmission) => void;
}

export const InteractiveAvalWidget: React.FC<InteractiveAvalWidgetProps> = ({
  onClose,
  onViewInvoice,
}) => {
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [avalesList, setAvalesList] = useState<PaymentSubmission[]>([]);
  const [showGenerateForm, setShowGenerateForm] = useState<boolean>(false);

  // New Aval + Payment Receipt Form State
  const [studentName, setStudentName] = useState<string>('');
  const [idNumber, setIdNumber] = useState<string>('');
  const [bankName, setBankName] = useState<string>('Banesco');
  const [refNumber, setRefNumber] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [currency, setCurrency] = useState<'VES' | 'USD'>('VES');
  const [paymentDate, setPaymentDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [concept, setConcept] = useState<string>(
    'Constancia Oficial y Aval Académico - Informática (Trimestre II)'
  );

  // Receipt image upload (max 6 MB)
  const [file, setFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submittingStatus, setSubmittingStatus] = useState<string>('');
  const [successToast, setSuccessToast] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Subscribe to central payment storage
  useEffect(() => {
    const unsubscribe = subscribeCentralPayments((list) => {
      setAvalesList(list);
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
        `El comprobante pesa ${sizeMB} MB y supera el límite reglamentario estricto de ${INSTITUTION_INFO.maxUploadSizeMB} MB.`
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

  const filteredAvales = avalesList.filter(
    (a) =>
      a.studentName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.idNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.invoiceNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.referenceNumber.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleCreateAval = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsedAmount = parseFloat(amount);
    if (
      !studentName.trim() ||
      !idNumber.trim() ||
      !refNumber.trim() ||
      Number.isNaN(parsedAmount) ||
      parsedAmount <= 0
    ) {
      setFormError(
        'Por favor ingrese nombre completo, cédula, número de referencia y un monto válido mayor a cero.'
      );
      return;
    }
    if (!file) {
      setFormError(
        'Debe adjuntar la imagen o captura de pantalla del comprobante de pago (máximo 6 MB).'
      );
      return;
    }

    setIsSubmitting(true);
    setSubmittingStatus('Guardando en portal local...');

    const newId = `AVAL-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;
    const newAval: PaymentSubmission = {
      id: newId,
      studentName: studentName.trim().slice(0, 120),
      idNumber: idNumber.trim().slice(0, 30),
      referenceNumber: refNumber.trim().slice(0, 40),
      bankName: bankName.slice(0, 80),
      amount: parsedAmount,
      currency,
      concept: concept.trim().slice(0, 200),
      paymentDate: paymentDate.slice(0, 20),
      fileName: file.name.slice(0, 255),
      fileSizeBytes: file.size,
      fileDataUrl: filePreview || undefined,
      status: 'en_revision',
      invoiceNumber: `REG-AVAL-${Date.now().toString().slice(-8)}`,
      sourceModule: 'aval_oficial',
      notes: 'Solicitud de aval guardada localmente y pendiente de verificación.',
    };

    try {
      await saveCentralPayment(newAval);
      setSuccessToast(`Solicitud de aval ${newAval.invoiceNumber} guardada localmente y pendiente de verificación.`);
      setShowGenerateForm(false);
      setStudentName('');
      setIdNumber('');
      setRefNumber('');
      setAmount('');
      setFile(null);
      setFilePreview(null);
      setTimeout(() => setSuccessToast(null), 5000);
    } catch (err) {
      console.error('Error saving aval:', err);
      setFormError('Error al guardar el aval. Se mantuvo el respaldo local disponible.');
    } finally {
      setIsSubmitting(false);
      setSubmittingStatus('');
    }
  };

  const handleUpdateVerificationStatus = async (
    aval: PaymentSubmission,
    newStatus: PaymentSubmission['status']
  ) => {
    try {
      const updated = await updateCentralPaymentStatus(aval.id, newStatus);
      if (updated) {
        setSuccessToast(`Estado de Aval para ${aval.studentName} actualizado a ${newStatus.toUpperCase()}`);
        setTimeout(() => setSuccessToast(null), 3000);
      }
    } catch (err) {
      console.error('Error updating aval status:', err);
    }
  };

  const renderStatusBadge = (status: PaymentSubmission['status']) => {
    if (status === 'verificado') {
      return (
        <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-700 text-[10px] font-semibold flex items-center gap-1 border border-emerald-500/30">
          <CheckCircle2 className="w-3 h-3 text-emerald-700" />
          Aval Verificado
        </span>
      );
    }
    if (status === 'rechazado') {
      return (
        <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-700 text-[10px] font-semibold flex items-center gap-1 border border-rose-500/30">
          <XCircle className="w-3 h-3 text-rose-700" />
          Rechazado
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded-full bg-[#8B0000]/20 text-[#8B0000] text-[10px] font-semibold flex items-center gap-1 border border-[#8B0000]/30">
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
          <div className="w-8 h-8 rounded-lg bg-[#8B0000]/20 text-[#8B0000] flex items-center justify-center font-bold">
            <FileCheck className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 flex flex-wrap items-center gap-2">
              3. Gestión de Avales y Facturación Digital
              <span className="text-[10px] font-semibold bg-[#8B0000]/20 text-[#8B0000] px-2 py-0.5 rounded-full">
                Registro local
              </span>
            </h4>
            <p className="text-xs text-slate-500">
              Contacto institucional para remisión manual:{' '}
              <strong className="text-[#8B0000] font-mono">{INSTITUTION_INFO.paymentEmail}</strong>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowGenerateForm(!showGenerateForm)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#8B0000] hover:bg-[#720000] text-white font-bold text-xs rounded-lg transition-colors shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showGenerateForm ? 'Cerrar Formulario' : 'Nueva solicitud de aval'}</span>
          </button>

          {onClose && (
            <button
              onClick={onClose}
              className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Success Banner */}
      {successToast && (
        <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-500/40 text-emerald-800 text-xs flex items-center gap-2 font-medium">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{successToast}</span>
        </div>
      )}

      {/* Generate form drawer with Receipt Image Upload */}
      {showGenerateForm && (
        <form
          onSubmit={handleCreateAval}
          className="p-4 bg-slate-100/80 rounded-xl border border-slate-200 space-y-4 text-xs"
        >
          <div className="flex items-center justify-between pb-2 border-b border-slate-200">
            <span className="font-bold text-slate-900">
              Registrar solicitud y preparar una copia local
            </span>
            <button
              type="button"
              onClick={() => setShowGenerateForm(false)}
              className="text-slate-500 hover:text-slate-900"
            >
              Cancelar
            </button>
          </div>

          {formError && (
            <div className="p-3 rounded-lg bg-rose-50/50 border border-rose-500/50 text-rose-800 flex items-center gap-2 font-medium">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-500 mb-1">Nombre Completo del Titular</label>
              <input
                type="text"
                required
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="Ej. Jesús Muñoz"
                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-900 outline-hidden focus:border-[#8B0000]"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Cédula de Identidad</label>
              <input
                type="text"
                required
                value={idNumber}
                onChange={(e) => setIdNumber(e.target.value)}
                placeholder="Ej. V-28.450.129"
                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-900 outline-hidden focus:border-[#8B0000]"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Banco Emisor</label>
              <select
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-900 outline-hidden focus:border-[#8B0000]"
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
              <label className="block text-slate-500 mb-1">N° Referencia Transacción</label>
              <input
                type="text"
                required
                value={refNumber}
                onChange={(e) => setRefNumber(e.target.value)}
                placeholder="Ej. 0098412491"
                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-900 outline-hidden focus:border-[#8B0000] font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Monto Pagado</label>
              <div className="flex gap-2">
                <input
                  type="number"
                  step="0.01"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-900 outline-hidden focus:border-[#8B0000] font-mono"
                />
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as 'VES' | 'USD')}
                  className="bg-white border border-slate-200 rounded-lg px-2 text-slate-900 outline-hidden"
                >
                  <option value="VES">VES</option>
                  <option value="USD">USD</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Fecha de Operación</label>
              <input
                type="date"
                required
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-900 outline-hidden focus:border-[#8B0000]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-slate-500 mb-1">Concepto del Aval / Factura</label>
              <input
                type="text"
                required
                value={concept}
                onChange={(e) => setConcept(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-900 outline-hidden focus:border-[#8B0000]"
              />
            </div>
          </div>

          {/* Receipt Upload Box (<= 6 MB) */}
          <div>
            <label className="block text-slate-500 mb-1 font-medium">
              Captura o Imagen del Comprobante de Pago (Obligatorio · Máximo 6 MB)
            </label>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragOver(true);
              }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-all ${
                isDragOver
                  ? 'border-[#8B0000] bg-[#8B0000]/10'
                  : fileError
                  ? 'border-rose-500 bg-rose-500/10'
                  : file
                  ? 'border-emerald-500 bg-emerald-500/10'
                  : 'border-slate-200 hover:border-slate-500 bg-white/60'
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
                    Arrastre la imagen o captura del pago aquí, o haga clic para seleccionar
                  </p>
                  <p className="text-[11px] text-slate-500">PNG, JPG, WEBP o PDF (Máximo 6 MB)</p>
                </div>
              )}
            </div>

            {fileError && (
              <p className="text-xs text-rose-700 mt-1.5 flex items-center gap-1 font-semibold">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                {fileError}
              </p>
            )}
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 bg-[#8B0000] hover:bg-[#720000] disabled:opacity-50 text-white font-bold rounded-lg transition-colors flex items-center gap-2"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{submittingStatus || 'Guardando localmente...'}</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Guardar solicitud y preparar copia imprimible</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* Search Input */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Buscar aval por nombre, cédula, referencia o número de folio..."
          className="w-full bg-slate-100 border border-slate-200 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-900 outline-hidden focus:border-[#8B0000]"
        />
      </div>

      {/* Avales List */}
      <div className="space-y-2">
        <span className="text-xs font-semibold text-slate-700 block">
          Expedientes de Avales y Facturas Registrados ({filteredAvales.length})
        </span>

        {filteredAvales.length === 0 ? (
          <div className="p-4 text-center text-xs text-slate-500 italic bg-slate-100/40 rounded-xl border border-slate-200">
            No se encontraron avales con el término ingresado.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {filteredAvales.map((aval) => (
              <div
                key={aval.id}
                className="p-3.5 rounded-xl bg-slate-100/80 border border-slate-200 hover:border-[#8B0000]/50 transition-all space-y-2.5 text-xs group"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-bold text-slate-900 block text-sm">{aval.studentName}</span>
                    <span className="text-[11px] text-slate-500 font-mono">{aval.idNumber}</span>
                  </div>
                  {renderStatusBadge(aval.status)}
                </div>

                <div className="p-2 bg-white rounded-lg text-[11px] space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Folio de registro:</span>
                    <strong className="text-[#8B0000] font-mono">{aval.invoiceNumber}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Referencia / Monto:</span>
                    <span className="text-slate-700 font-mono">
                      {aval.referenceNumber} · {aval.amount.toFixed(2)} {aval.currency}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Contacto institucional:</span>
                    <span className="text-[#8B0000] font-mono font-medium">
                      {INSTITUTION_INFO.paymentEmail}
                    </span>
                  </div>
                  <div className="text-slate-700 truncate" title={aval.concept}>
                    {aval.concept}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200 text-[11px]">
                  {/* Status Toggle Buttons */}
                  <div className="flex items-center gap-1">
                    {aval.status !== 'verificado' && (
                      <button
                        type="button"
                        onClick={() => handleUpdateVerificationStatus(aval, 'verificado')}
                        className="px-2 py-0.5 rounded bg-emerald-600/20 hover:bg-emerald-600/40 text-emerald-800 font-semibold border border-emerald-500/30"
                        title="Verificar"
                      >
                        ✓ Verificar
                      </button>
                    )}
                    {aval.status !== 'en_revision' && (
                      <button
                        type="button"
                        onClick={() => handleUpdateVerificationStatus(aval, 'en_revision')}
                        className="px-2 py-0.5 rounded bg-amber-600/20 hover:bg-amber-600/40 text-[#8B0000] font-semibold border border-[#8B0000]/30"
                        title="En Revisión"
                      >
                        En Revisión
                      </button>
                    )}
                    {aval.status !== 'rechazado' && (
                      <button
                        type="button"
                        onClick={() => handleUpdateVerificationStatus(aval, 'rechazado')}
                        className="px-2 py-0.5 rounded bg-rose-600/20 hover:bg-rose-600/40 text-rose-800 font-semibold border border-rose-500/30"
                        title="Rechazar"
                      >
                        Rechazar
                      </button>
                    )}
                  </div>

                  {/* Copia del resumen e impresión local */}
                  <PaymentQuickActionsBar
                    submission={aval}
                    onViewInvoice={onViewInvoice}
                    compact
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
