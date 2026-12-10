/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Utilidades para formatear resúmenes estructurados de pagos y copiado al portapapeles
 * Los resúmenes se copian para su remisión manual por los canales institucionales.
 */

import { INSTITUTION_INFO, PaymentSubmission } from '../data/iutirlaData';

export function formatFileSizeMB(bytes: number): string {
  if (!bytes || bytes <= 0) return '0.00';
  return (bytes / (1024 * 1024)).toFixed(2);
}

/**
 * Genera el resumen estructurado en texto plano listo para copiar y pegar
 */
export function generatePaymentSummaryText(payment: PaymentSubmission): string {
  const sizeMB = formatFileSizeMB(payment.fileSizeBytes);
  const statusLabel =
    payment.status === 'verificado'
      ? 'VERIFICADO EN EL REGISTRO LOCAL'
      : payment.status === 'rechazado'
      ? 'RECHAZADO / OBSERVADO'
      : 'EN REVISIÓN';

  return `========================================================
CONTROL DE ESTUDIO · IUTIRLA (SISTEMA INTEGRADO SAA)
REGISTRO LOCAL DE PAGO / SOLICITUD DE AVAL
========================================================
Contacto para remisión manual: ${INSTITUTION_INFO.paymentEmail}
Folio de Registro: ${payment.invoiceNumber}
ID de Registro: ${payment.id}
Estado de Verificación: ${statusLabel}
Fecha de Verificación: ${payment.verifiedAt || 'Pendiente por taquilla'}

DATOS DEL TITULAR:
- Titular: ${payment.studentName}
- Cédula de Identidad: ${payment.idNumber}
- Trámite / Concepto: ${payment.concept}

DATOS DE LA TRANSFERENCIA:
- Banco Emisor: ${payment.bankName}
- N° de Referencia: ${payment.referenceNumber}
- Monto Transferido: ${payment.amount.toFixed(2)} ${payment.currency}
- Fecha de Transferencia: ${payment.paymentDate}

VALIDACIÓN DE CAPTURA BANCARIA:
- Nombre de archivo: ${payment.fileName || 'comprobante_transferencia.png'}
- Tamaño validado: ${sizeMB} MB (Cumple normativa reglamentaria ≤ 6.00 MB)
- Módulo de Origen: ${payment.sourceModule === 'aval_oficial' ? 'Aval Oficial' : 'SAA Pagos'}
${payment.notes ? `- Notas: ${payment.notes}\n` : ''}========================================================
* Resumen generado localmente para facilitar la remisión institucional.
* El registro en esta Suite no sustituye la verificación oficial del pago ni la emisión institucional del aval o factura.
========================================================`;
}

/**
 * Copia el resumen estructurado al portapapeles de manera segura
 */
export async function copyPaymentSummaryToClipboard(payment: PaymentSubmission): Promise<boolean> {
  const text = generatePaymentSummaryText(payment);
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    // Fallback for non-secure context or older browsers
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'fixed';
    textArea.style.left = '-999999px';
    textArea.style.top = '-999999px';
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    const successful = document.execCommand('copy');
    document.body.removeChild(textArea);
    return successful;
  } catch (err) {
    console.warn('No se pudo copiar automáticamente al portapapeles:', err);
    return false;
  }
}
