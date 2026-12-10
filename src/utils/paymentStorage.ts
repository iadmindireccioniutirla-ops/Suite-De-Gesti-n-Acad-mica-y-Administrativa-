/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Gestor local de pagos y avales — IUTIRLA
 * Almacenamiento local persistente (localStorage + caché en memoria para capturas ≤ 6 MB)
 */

import type { PaymentSubmission } from '../data/iutirlaData';

const STORAGE_KEY = 'iutirla_central_payment_db_v4';

// In-memory cache for dataURLs to ensure fast preview access without quota issues
const inMemoryDataUrlCache = new Map<string, string>();

// Sample capture previews encoded in SVG/data URLs so default receipts are visually inspectable
const BANESCO_RECEIPT_PREVIEW = `data:image/svg+xml;utf8,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" width="600" height="780" viewBox="0 0 600 780" fill="#ffffff">
  <rect width="600" height="780" fill="#f8fafc"/>
  <rect x="20" y="20" width="560" height="740" rx="16" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>
  
  <!-- Header Banesco -->
  <rect x="20" y="20" width="560" height="90" rx="16" fill="#007934"/>
  <text x="50" y="62" fill="#ffffff" font-family="Arial, sans-serif" font-size="24" font-weight="bold">Banesco Banco Universal</text>
  <text x="50" y="88" fill="#dcfce7" font-family="Arial, sans-serif" font-size="14">Comprobante de Transferencia Electrónica</text>
  <circle cx="520" cy="65" r="24" fill="#ffffff" fill-opacity="0.2"/>
  <text x="512" y="73" fill="#ffffff" font-family="Arial, sans-serif" font-size="22" font-weight="bold">✓</text>

  <!-- Status Banner -->
  <rect x="50" y="130" width="500" height="48" rx="8" fill="#ecfdf5" stroke="#10b981" stroke-width="1.5"/>
  <text x="70" y="160" fill="#047857" font-family="Arial, sans-serif" font-size="15" font-weight="bold">Transacción Exitosa · Fondos Disponibles</text>

  <!-- Transfer Details Table -->
  <g font-family="Arial, sans-serif" font-size="14" fill="#334155">
    <text x="50" y="215" fill="#64748b" font-size="12">MONTO TRANSFERIDO</text>
    <text x="50" y="248" fill="#0f172a" font-size="28" font-weight="bold">Bs. 1.450,00</text>
    
    <line x1="50" y1="270" x2="550" y2="270" stroke="#e2e8f0" stroke-width="1.5"/>

    <text x="50" y="305" fill="#64748b">Número de Referencia:</text>
    <text x="320" y="305" fill="#0f172a" font-weight="bold" font-family="monospace">0098412491</text>

    <text x="50" y="345" fill="#64748b">Beneficiario / Destino:</text>
    <text x="320" y="345" fill="#0f172a" font-weight="bold">IUTIRLA Control de Estudio</text>

    <text x="50" y="385" fill="#64748b">Correo de Notificación:</text>
    <text x="320" y="385" fill="#0284c7" font-family="monospace">iacontroldeestudioiutirlag@gmail.com</text>

    <text x="50" y="425" fill="#64748b">Titular Ordenante:</text>
    <text x="320" y="425" fill="#0f172a" font-weight="bold">Jesús Muñoz</text>

    <text x="50" y="465" fill="#64748b">Cédula de Identidad:</text>
    <text x="320" y="465" fill="#0f172a" font-family="monospace">V-28.450.129</text>

    <text x="50" y="505" fill="#64748b">Fecha y Hora:</text>
    <text x="320" y="505" fill="#0f172a">12/03/2026 - 10:42 AM</text>

    <text x="50" y="545" fill="#64748b">Concepto:</text>
    <text x="320" y="545" fill="#0f172a">Inscripción - Informática Trimestre II</text>

    <line x1="50" y1="575" x2="550" y2="575" stroke="#e2e8f0" stroke-width="1.5"/>
  </g>

  <!-- Security Seal -->
  <rect x="50" y="605" width="500" height="110" rx="8" fill="#f8fafc" stroke="#e2e8f0"/>
  <text x="70" y="635" fill="#475569" font-family="Arial, sans-serif" font-size="12" font-weight="bold">Validación Electrónica del Comprobante</text>
  <text x="70" y="658" fill="#64748b" font-family="Arial, sans-serif" font-size="11">Este soporte es generado electrónicamente y remitido a iacontroldeestudioiutirlag@gmail.com</text>
  <text x="70" y="680" fill="#64748b" font-family="Arial, sans-serif" font-size="11">Peso de archivo validado: 1.40 MB (Normativa institucional: Máximo 6 MB).</text>
  <text x="70" y="700" fill="#059669" font-family="Arial, sans-serif" font-size="11" font-weight="bold">✓ Verificado y respaldado para emisión de Aval Oficial IUTIRLA</text>
</svg>
`)}`;

const MERCANTIL_RECEIPT_PREVIEW = `data:image/svg+xml;utf8,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" width="600" height="780" viewBox="0 0 600 780" fill="#ffffff">
  <rect width="600" height="780" fill="#f8fafc"/>
  <rect x="20" y="20" width="560" height="740" rx="16" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>
  
  <!-- Header Mercantil -->
  <rect x="20" y="20" width="560" height="90" rx="16" fill="#003882"/>
  <text x="50" y="62" fill="#ffffff" font-family="Arial, sans-serif" font-size="24" font-weight="bold">Banco Mercantil</text>
  <text x="50" y="88" fill="#bfdbfe" font-family="Arial, sans-serif" font-size="14">Comprobante Oficial de Pago de Arancel</text>
  <circle cx="520" cy="65" r="24" fill="#ffffff" fill-opacity="0.2"/>
  <text x="512" y="73" fill="#ffffff" font-family="Arial, sans-serif" font-size="22" font-weight="bold">✓</text>

  <!-- Status Banner -->
  <rect x="50" y="130" width="500" height="48" rx="8" fill="#eff6ff" stroke="#3b82f6" stroke-width="1.5"/>
  <text x="70" y="160" fill="#1d4ed8" font-family="Arial, sans-serif" font-size="15" font-weight="bold">Pago Procesado Exitosamente · Divisas USD</text>

  <!-- Transfer Details Table -->
  <g font-family="Arial, sans-serif" font-size="14" fill="#334155">
    <text x="50" y="215" fill="#64748b" font-size="12">IMPORTE DEPOSITADO</text>
    <text x="50" y="248" fill="#0f172a" font-size="28" font-weight="bold">$ 45.00 USD</text>
    
    <line x1="50" y1="270" x2="550" y2="270" stroke="#e2e8f0" stroke-width="1.5"/>

    <text x="50" y="305" fill="#64748b">Número de Referencia:</text>
    <text x="320" y="305" fill="#0f172a" font-weight="bold" font-family="monospace">7741029411</text>

    <text x="50" y="345" fill="#64748b">Destino Institucional:</text>
    <text x="320" y="345" fill="#0f172a" font-weight="bold">IUTIRLA Control de Estudio</text>

    <text x="50" y="385" fill="#64748b">Correo Destino:</text>
    <text x="320" y="385" fill="#0284c7" font-family="monospace">iacontroldeestudioiutirlag@gmail.com</text>

    <text x="50" y="425" fill="#64748b">Docente / Estudiante:</text>
    <text x="320" y="425" fill="#0f172a" font-weight="bold">Reyes Farías</text>

    <text x="50" y="465" fill="#64748b">Cédula de Identidad:</text>
    <text x="320" y="465" fill="#0f172a" font-family="monospace">V-27.892.301</text>

    <text x="50" y="505" fill="#64748b">Fecha y Hora:</text>
    <text x="320" y="505" fill="#0f172a">14/03/2026 - 02:15 PM</text>

    <text x="50" y="545" fill="#64748b">Concepto:</text>
    <text x="320" y="545" fill="#0f172a">Arancel Materia Pendiente / Aval Oficial</text>

    <line x1="50" y1="575" x2="550" y2="575" stroke="#e2e8f0" stroke-width="1.5"/>
  </g>

  <!-- Security Seal -->
  <rect x="50" y="605" width="500" height="110" rx="8" fill="#f8fafc" stroke="#e2e8f0"/>
  <text x="70" y="635" fill="#475569" font-family="Arial, sans-serif" font-size="12" font-weight="bold">Constancia y Validación Electrónica</text>
  <text x="70" y="658" fill="#64748b" font-family="Arial, sans-serif" font-size="11">Expediente remitido formalmente a iacontroldeestudioiutirlag@gmail.com</text>
  <text x="70" y="680" fill="#64748b" font-family="Arial, sans-serif" font-size="11">Peso de archivo validado: 2.10 MB (Admitido: Máx. 6 MB).</text>
  <text x="70" y="700" fill="#1d4ed8" font-family="Arial, sans-serif" font-size="11" font-weight="bold">✓ Folio Oficial Asignado: FAC-DIG-2026-00419</text>
</svg>
`)}`;

export const INITIAL_CENTRAL_PAYMENTS: PaymentSubmission[] = [];

// Initialize in-memory cache with seed previews
INITIAL_CENTRAL_PAYMENTS.forEach((p) => {
  if (p.fileDataUrl) {
    inMemoryDataUrlCache.set(p.id, p.fileDataUrl);
  }
});

// In-memory subscribers
type PaymentListener = (payments: PaymentSubmission[]) => void;
const listeners: Set<PaymentListener> = new Set();

export function getLocalStoredPayments(): PaymentSubmission[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((item) => ({
          ...item,
          fileDataUrl: item.fileDataUrl || inMemoryDataUrlCache.get(item.id),
        }));
      }
    }
  } catch (e) {
    console.warn('Error reading stored payments from localStorage:', e);
  }
  return INITIAL_CENTRAL_PAYMENTS;
}

export function saveLocalStoredPayments(payments: PaymentSubmission[]): void {
  // Update in-memory cache
  payments.forEach((p) => {
    if (p.fileDataUrl) {
      inMemoryDataUrlCache.set(p.id, p.fileDataUrl);
    }
  });

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payments));
  } catch (e) {
    // If quota exceeded, strip large dataUrls from persistent storage while keeping them in memory
    console.warn('LocalStorage quota limit reached, saving metadata without heavy dataUrls:', e);
    try {
      const sanitized = payments.map((p) => ({
        ...p,
        fileDataUrl: undefined,
      }));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
    } catch (innerErr) {
      console.warn('Unable to write to localStorage:', innerErr);
    }
  }
  notifyListeners(payments);
}

export function notifyListeners(payments: PaymentSubmission[]): void {
  listeners.forEach((listener) => {
    try {
      listener(payments);
    } catch (err) {
      console.error('Error in payment listener:', err);
    }
  });
}

export function subscribeCentralPayments(callback: PaymentListener): () => void {
  listeners.add(callback);
  callback(getLocalStoredPayments());
  return () => {
    listeners.delete(callback);
  };
}

/**
 * Registra o actualiza un pago en el repositorio local
 */
export async function saveCentralPayment(submission: PaymentSubmission): Promise<PaymentSubmission> {
  if (submission.fileDataUrl) {
    inMemoryDataUrlCache.set(submission.id, submission.fileDataUrl);
  }
  const current = getLocalStoredPayments();
  const exists = current.findIndex((p) => p.id === submission.id);
  const updated = exists >= 0
    ? current.map((p) => (p.id === submission.id ? submission : p))
    : [submission, ...current];

  saveLocalStoredPayments(updated);
  return submission;
}

/**
 * Actualiza el estado de verificación de un pago (verificado, en_revision, rechazado)
 */
export async function updateCentralPaymentStatus(
  paymentId: string,
  newStatus: PaymentSubmission['status'],
  notes?: string
): Promise<PaymentSubmission | null> {
  const current = getLocalStoredPayments();
  const index = current.findIndex((p) => p.id === paymentId);
  if (index === -1) return null;

  const nowStr = new Date().toLocaleString('es-VE');
  const target = current[index];
  const invoiceNumber =
    newStatus === 'verificado' && target.status !== 'verificado'
      ? `${target.sourceModule === 'aval_oficial' ? 'AVAL-DIG' : 'FAC-DIG'}-${new Date().getFullYear()}-${Date.now().toString().slice(-8)}`
      : target.invoiceNumber;
  const updatedItem: PaymentSubmission = {
    ...target,
    status: newStatus,
    verifiedAt: newStatus === 'verificado' ? nowStr : undefined,
    invoiceNumber,
    notes: notes || `Estado actualizado localmente a ${newStatus.toUpperCase()}.`,
    fileDataUrl: target.fileDataUrl || inMemoryDataUrlCache.get(paymentId),
  };

  const updatedList = current.map((p) => (p.id === paymentId ? updatedItem : p));
  saveLocalStoredPayments(updatedList);
  return updatedItem;
}

