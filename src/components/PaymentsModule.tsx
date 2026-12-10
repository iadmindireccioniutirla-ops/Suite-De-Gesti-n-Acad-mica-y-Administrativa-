/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Módulo de Pagos e Instrucciones (IUTIRLA SAA)
 * Almacenamiento local persistente con validación estricta de captura (≤ 6 MB)
 * y acciones locales: Copiar resumen e Imprimir/PDF
 */

import React, { useState, useEffect } from 'react';
import { INSTITUTION_INFO, PaymentSubmission } from '../data/iutirlaData';
import {
  subscribeCentralPayments,
  saveCentralPayment,
  updateCentralPaymentStatus,
} from '../utils/paymentStorage';
import { PaymentQuickActionsBar } from './PaymentQuickActionsBar';
import { 
  CreditCard, 
  Upload, 
  AlertTriangle, 
  CheckCircle2, 
  FileText, 
  ShieldCheck, 
  AlertCircle,
  HelpCircle,
  Clock,
  XCircle,
  Loader2,
} from 'lucide-react';

interface PaymentsModuleProps {
  onViewInvoice: (submission: PaymentSubmission) => void;
}

export const PaymentsModule: React.FC<PaymentsModuleProps> = ({ onViewInvoice }) => {
  // Stepper state
  const [activeStep, setActiveStep] = useState<number>(3);

  // Form states
  const [studentName, setStudentName] = useState<string>('');
  const [idNumber, setIdNumber] = useState<string>('');
  const [referenceNumber, setReferenceNumber] = useState<string>('');
  const [bankName, setBankName] = useState<string>('Banesco');
  const [amount, setAmount] = useState<string>('');
  const [currency, setCurrency] = useState<'VES' | 'USD'>('VES');
  const [concept, setConcept] = useState<string>('Inscripción - Segundo Trimestre');
  const [paymentDate, setPaymentDate] = useState<string>(new Date().toISOString().split('T')[0]);
  
  // File upload state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submittingStatus, setSubmittingStatus] = useState<string>('');
  const [successToast, setSuccessToast] = useState<string | null>(null);
  const [lastSubmission, setLastSubmission] = useState<PaymentSubmission | null>(null);

  // Central local payments list
  const [paymentsList, setPaymentsList] = useState<PaymentSubmission[]>([]);

  useEffect(() => {
    const unsubscribe = subscribeCentralPayments((list) => {
      setPaymentsList(list);
    });
    return () => unsubscribe();
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    validateAndSetFile(file);
  };

  const validateAndSetFile = (file: File) => {
    const maxBytes = INSTITUTION_INFO.maxUploadSizeBytes; // 6 * 1024 * 1024
    const fileSizeMB = (file.size / (1024 * 1024)).toFixed(2);

    if (file.size <= 0) {
      setFileError('El archivo seleccionado está vacío. Seleccione una captura válida.');
      setSelectedFile(null);
      setFilePreview(null);
      return;
    }

    if (file.size > maxBytes) {
      setFileError(
        `El archivo seleccionado pesa ${fileSizeMB} MB y supera el límite máximo institucional admitido de 6 MB. Por favor, comprima o recorte la imagen antes de subirla.`
      );
      setSelectedFile(null);
      setFilePreview(null);
      return;
    }

    setSelectedFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      setFilePreview(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFileError(null);

    if (!selectedFile) {
      setFileError('Es obligatorio adjuntar la captura del pago (máximo 6 MB) según el paso 3 de la normativa SAA.');
      return;
    }

    const parsedAmount = parseFloat(amount);
    if (!referenceNumber.trim() || !studentName.trim() || Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      setFileError('Por favor complete todos los datos de la transacción por escrito con un monto válido mayor a cero.');
      return;
    }

    setIsSubmitting(true);
    setSubmittingStatus('Guardando en el portal local...');

    const newId = `SAA-2026-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;
    const registrationNumber = `REG-SAA-${Date.now().toString().slice(-8)}`;

    const newSubmission: PaymentSubmission = {
      id: newId,
      studentName: studentName.trim().slice(0, 120),
      idNumber: (idNumber.trim() || 'V-XXXXXXXX').slice(0, 30),
      referenceNumber: referenceNumber.trim().slice(0, 40),
      bankName: bankName.slice(0, 80),
      amount: parsedAmount,
      currency,
      concept: concept.slice(0, 200),
      paymentDate: paymentDate.slice(0, 20),
      fileName: selectedFile.name.slice(0, 255),
      fileSizeBytes: selectedFile.size,
      fileDataUrl: filePreview || undefined,
      status: 'en_revision',
      invoiceNumber: registrationNumber,
      notes: 'Comprobante guardado localmente y pendiente de verificación.',
      sourceModule: 'saa_pagos',
    };

    try {
      await saveCentralPayment(newSubmission);
      setSuccessToast(`Comprobante ${newSubmission.invoiceNumber} guardado localmente y pendiente de verificación.`);
      setLastSubmission(newSubmission);

      // Reset form fields
      setReferenceNumber('');
      setAmount('');
      setSelectedFile(null);
      setFilePreview(null);
      setActiveStep(4);
    } catch (err) {
      console.error('Error saving submission:', err);
      setFileError('No se pudo guardar el comprobante. Intente nuevamente; no se confirmó el registro.');
    } finally {
      setIsSubmitting(false);
      setSubmittingStatus('');
    }
  };

  const handleUpdateVerificationStatus = async (
    item: PaymentSubmission,
    newStatus: PaymentSubmission['status']
  ) => {
    try {
      const updated = await updateCentralPaymentStatus(item.id, newStatus);
      if (updated) {
        if (lastSubmission?.id === item.id) {
          setLastSubmission(updated);
        }
        setSuccessToast(`Estado de ${item.studentName} actualizado a ${newStatus.toUpperCase()}`);
        setTimeout(() => setSuccessToast(null), 3000);
      }
    } catch (err) {
      console.error('Error updating status:', err);
    }
  };

  return (
    <div className="space-y-8">
      {/* Policy Notice Box */}
      <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex items-center gap-2 text-xs font-semibold text-blue-900 dark:text-amber-400 mb-1">
          <CreditCard className="w-4 h-4 shrink-0" />
          <span>NORMATIVA OFICIAL DE PAGOS Y CONCILIACIÓN</span>
        </div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
          2. Opciones de Pago e Instrucciones (IUTIRLA SAA)
        </h2>
        
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-lg bg-blue-50/60 dark:bg-slate-800/80 border border-blue-100 dark:border-slate-700">
            <span className="text-xs font-semibold text-blue-900 dark:text-blue-300 block mb-1">
              Método de Pago Admitido
            </span>
            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              <strong>Transferencia bancaria directa a la institución.</strong> No se reciben pagos en efectivo en taquilla para evitar discrepancias contables.
            </p>
          </div>

          <div className="p-4 rounded-lg bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/40">
            <span className="text-xs font-semibold text-amber-900 dark:text-amber-300 flex items-center gap-1.5 mb-1">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-600" />
              <span>Número de Cuenta Bancaria</span>
            </span>
            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              <strong>Debe solicitarse directamente en las oficinas de la institución</strong> o consignarse de manera online a través de la asesoría autorizada.
            </p>
          </div>
        </div>

        {/* Facturación Digital Warning */}
        <div className="mt-4 p-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-start gap-2.5">
          <FileText className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <p className="text-xs text-slate-600 dark:text-slate-300">
            <strong>Facturación / Aval Institucional:</strong> Al verificar el pago, la institución notificará y emitirá una <strong>factura digital o aval</strong>. <em>(Las facturas son únicamente de manera digital; ya no se implementa facturación física).</em>
          </p>
        </div>
      </div>

      {/* SAA Step-by-Step Guide */}
      <div className="bg-white dark:bg-slate-900 rounded-xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">
          Procedimiento Oficial en el Sistema SAA IUTIRLA (Paso a Paso)
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              num: 1,
              title: 'Obtener Cuenta e Ingresar',
              desc: 'Una vez adquirido el número de cuenta oficial (en oficinas o asesoría online), ingresar al portal SAA IUTIRLA.'
            },
            {
              num: 2,
              title: 'Seleccionar Trámite',
              desc: 'Dirigirse al apartado de "Inscripción o pagos pendientes" y seleccionar el trámite correspondiente a su necesidad.'
            },
            {
              num: 3,
              title: 'Transferir y Adjuntar Captura',
              desc: 'Realizar el pago e ingresar los datos de la transacción por escrito, adjuntando la captura del pago (máximo 6 MB).'
            },
            {
              num: 4,
              title: 'Confirmación y Factura Digital',
              desc: 'Completar el registro local, copiar el resumen y remitir el soporte manualmente por los canales institucionales.'
            }
          ].map((st) => (
            <div
              key={st.num}
              onClick={() => setActiveStep(st.num)}
              className={`cursor-pointer p-4 rounded-xl border transition-all ${
                activeStep === st.num
                  ? 'border-blue-900 dark:border-amber-400 bg-blue-50/40 dark:bg-slate-800/90'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className={`w-7 h-7 rounded-md font-bold text-xs flex items-center justify-center ${
                  activeStep === st.num
                    ? 'bg-blue-900 text-white dark:bg-amber-400 dark:text-slate-950'
                    : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-400'
                }`}>
                  {st.num}
                </span>
                {activeStep === st.num && (
                  <span className="text-[11px] font-semibold text-blue-900 dark:text-amber-400">
                    Activo
                  </span>
                )}
              </div>
              <h4 className="font-semibold text-slate-900 dark:text-slate-100 text-xs mb-1">
                {st.title}
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                {st.desc}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* SAA Payment Registration & File Upload Simulator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <span className="text-xs font-semibold text-blue-900 dark:text-amber-400">
                PORTAL SAA IUTIRLA · MÓDULO DE PAGOS
              </span>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                Formulario de Consignación de Pago y Captura
              </h3>
            </div>
            <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
              Límite: 6.00 MB
            </span>
          </div>

          {successToast && (
            <div className="mb-5 p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs space-y-2">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                <p className="font-semibold">{successToast}</p>
              </div>

              {lastSubmission && (
                <PaymentQuickActionsBar
                  submission={lastSubmission}
                  onViewInvoice={onViewInvoice}
                />
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nombre Completo
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. [Nombre del estudiante]"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-blue-900/20"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Cédula de Identidad
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. V-28.123.456"
                  value={idNumber}
                  onChange={(e) => setIdNumber(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-blue-900/20"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Banco Emisor
                </label>
                <select
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                >
                  <option value="Banesco">Banesco</option>
                  <option value="Mercantil">Banco Mercantil</option>
                  <option value="Banco de Venezuela">Banco de Venezuela (BDV)</option>
                  <option value="BBVA Provincial">BBVA Provincial</option>
                  <option value="BNC">Banco Nacional de Crédito</option>
                  <option value="Bancaribe">Bancaribe</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  N° de Referencia
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. 0048192841"
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Fecha de Transferencia
                </label>
                <input
                  type="date"
                  required
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Concepto del Pago
                </label>
                <select
                  value={concept}
                  onChange={(e) => setConcept(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                >
                  <option value="Inscripción - Segundo Trimestre">Inscripción - Segundo Trimestre (Informática)</option>
                  <option value="Arancel Materia Pendiente">Arancel Materia Pendiente (Repetición)</option>
                  <option value="Cuota Administrativa Ordinaria">Cuota Administrativa Ordinaria</option>
                  <option value="Emisión de Aval o Constancia">Emisión de Aval o Constancia de Estudio</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Monto Transferido
                </label>
                <div className="flex">
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="0.00"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full text-xs px-3 py-2 rounded-l-md bg-slate-50 dark:bg-slate-800 border border-r-0 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-mono"
                  />
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as 'VES' | 'USD')}
                    className="text-xs px-2 py-2 rounded-r-md bg-slate-100 dark:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-semibold"
                  >
                    <option value="VES">Bs.</option>
                    <option value="USD">USD</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Strict 6 MB Upload Area */}
            <div className="pt-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Captura del Pago Bancario (Obligatorio · Máximo 6 MB)
              </label>

              <div
                onDragOver={handleDragOver}
                onDrop={handleDrop}
                className={`border-2 border-dashed rounded-xl p-5 text-center transition-colors ${
                  fileError
                    ? 'border-red-400 bg-red-50/30 dark:bg-red-950/20'
                    : selectedFile
                    ? 'border-emerald-500 bg-emerald-50/20 dark:bg-emerald-950/20'
                    : 'border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600 bg-slate-50/50 dark:bg-slate-800/40'
                }`}
              >
                <input
                  type="file"
                  id="file-upload"
                  accept="image/png, image/jpeg, image/webp, application/pdf"
                  onChange={handleFileChange}
                  className="hidden"
                />

                {selectedFile ? (
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-left">
                    <div className="flex items-center gap-3">
                      {filePreview ? (
                        <img
                          src={filePreview}
                          alt="Previsualización de captura bancaria"
                          referrerPolicy="no-referrer"
                          className="w-14 h-14 object-cover rounded-md border border-slate-200 dark:border-slate-700 shrink-0"
                        />
                      ) : (
                        <div className="w-14 h-14 rounded-md bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-slate-500 shrink-0">
                          <FileText className="w-6 h-6" />
                        </div>
                      )}
                      <div>
                        <span className="text-xs font-semibold text-slate-900 dark:text-white block truncate max-w-xs">
                          {selectedFile.name}
                        </span>
                        <span className="text-[11px] text-slate-500 block">
                          Tamaño: {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB · Cumple límite (≤ 6 MB)
                        </span>
                        <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium block">
                          ✓ Archivo verificado y listo para registrar
                        </span>
                      </div>
                    </div>

                    <label
                      htmlFor="file-upload"
                      className="cursor-pointer px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 rounded-md shrink-0 transition-colors"
                    >
                      Cambiar Archivo
                    </label>
                  </div>
                ) : (
                  <label htmlFor="file-upload" className="cursor-pointer block py-3">
                    <Upload className="w-8 h-8 mx-auto text-slate-400 dark:text-slate-500 mb-2" />
                    <span className="text-xs font-semibold text-blue-900 dark:text-amber-400 hover:underline block">
                      Haga clic para subir la captura o arrastre el archivo aquí
                    </span>
                    <span className="text-[11px] text-slate-500 block mt-1">
                      Formatos admitidos: PNG, JPG, WEBP o PDF · <strong>Máximo 6 MB por archivo</strong>
                    </span>
                  </label>
                )}
              </div>

              {fileError && (
                <div className="mt-2 text-xs text-red-600 dark:text-red-400 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{fileError}</span>
                </div>
              )}
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2.5 px-4 rounded-md bg-blue-950 hover:bg-blue-900 dark:bg-amber-500 dark:hover:bg-amber-400 text-white dark:text-slate-950 text-xs font-bold transition-colors flex items-center justify-center gap-2 shadow-xs disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{submittingStatus || 'Guardando localmente...'}</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Paso 4: Guardar el pago localmente</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        {/* Informative Guidance & Institutional Account Rules */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs">
            <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-2 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-500" />
              <span>Regla Fundamental de Cuentas</span>
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mb-3">
              Por medidas de seguridad bancaria y políticas anticorrupción, <strong>el IUTIRLA no almacena cuentas fijas en páginas públicas sin autenticar</strong>.
            </p>
            <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-lg text-xs space-y-1.5 border border-slate-200 dark:border-slate-700">
              <p className="font-semibold text-slate-800 dark:text-slate-200">
                ¿Dónde obtener el número de cuenta válido?
              </p>
              <p className="text-slate-500 dark:text-slate-400 text-[11px]">
                1. Taquilla del Departamento de Control de Estudio (Sede central).
              </p>
              <p className="text-slate-500 dark:text-slate-400 text-[11px]">
                2. Canal de WhatsApp o correo oficial con asesoría autorizada.
              </p>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs">
            <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-2 flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-blue-900 dark:text-blue-400" />
              <span>¿Por qué 6 MB de límite?</span>
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              El sistema SAA IUTIRLA optimiza la capacidad del repositorio de archivos institucionales para garantizar que la verificación de capture bancario sea inmediata y legible para los analistas de caja.
            </p>
          </div>
        </div>
      </div>

      {/* Verified Payments & Digital Invoices Section */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider">
              Historial de Comprobantes SAA y Facturas Digitales
            </h3>
            <p className="text-[11px] text-slate-500">
              Registros y avales con validación de captura bancaria (≤ 6 MB)
            </p>
          </div>
          <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            {paymentsList.length} Comprobantes Registrados
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
                <th className="py-3 px-4 font-semibold">N° Trámite</th>
                <th className="py-3 px-4 font-semibold">Titular / Cédula</th>
                <th className="py-3 px-4 font-semibold">Concepto</th>
                <th className="py-3 px-4 font-semibold">Referencia / Banco</th>
                <th className="py-3 px-4 font-semibold text-right">Monto</th>
                <th className="py-3 px-4 font-semibold">Estado</th>
                <th className="py-3 px-4 font-semibold text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {paymentsList.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 px-4 text-center text-xs text-slate-500 dark:text-slate-400">
                    No hay comprobantes registrados todavía. Consigne un pago en el formulario superior para emitir su factura digital.
                  </td>
                </tr>
              ) : (
                paymentsList.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-mono font-medium text-slate-900 dark:text-white">
                      {item.id}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-semibold text-slate-900 dark:text-white block">
                        {item.studentName}
                      </span>
                      <span className="text-[11px] text-slate-500">{item.idNumber}</span>
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300">
                      {item.concept}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-mono text-slate-800 dark:text-slate-200 block">
                        Ref: {item.referenceNumber}
                      </span>
                      <span className="text-[11px] text-slate-500">{item.bankName}</span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 dark:text-white">
                      {item.currency === 'VES' ? `Bs. ${item.amount.toFixed(2)}` : `$ ${item.amount.toFixed(2)}`}
                    </td>
                    <td className="py-3 px-4 space-y-1">
                      {item.status === 'verificado' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Verificado</span>
                        </span>
                      ) : item.status === 'rechazado' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700 dark:text-rose-400">
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Rechazado</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                          <Clock className="w-3.5 h-3.5" />
                          <span>En Revisión</span>
                        </span>
                      )}
                      <div className="flex items-center gap-1 pt-1">
                        {item.status !== 'verificado' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateVerificationStatus(item, 'verificado')}
                            className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300"
                          >
                            Verificar
                          </button>
                        )}
                        {item.status !== 'rechazado' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateVerificationStatus(item, 'rechazado')}
                            className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-rose-50 text-rose-700 hover:bg-rose-100 dark:bg-rose-950/50 dark:text-rose-300"
                          >
                            Rechazar
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <PaymentQuickActionsBar
                        submission={item}
                        onViewInvoice={onViewInvoice}
                        compact
                        className="justify-center"
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
