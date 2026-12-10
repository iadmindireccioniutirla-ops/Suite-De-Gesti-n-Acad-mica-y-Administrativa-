import { useState } from 'react';
import { Check, Copy, Printer } from 'lucide-react';
import type { PaymentSubmission } from '../data/iutirlaData';
import { copyPaymentSummaryToClipboard } from '../utils/paymentFormatting';

interface PaymentQuickActionsBarProps {
  submission: PaymentSubmission;
  onViewInvoice?: (submission: PaymentSubmission) => void;
  compact?: boolean;
  className?: string;
}

export function PaymentQuickActionsBar({
  submission,
  onViewInvoice,
  compact = false,
  className = '',
}: PaymentQuickActionsBarProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const success = await copyPaymentSummaryToClipboard(submission);
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  return (
    <div
      className={`flex flex-wrap items-center gap-2 ${
        compact ? 'justify-end' : 'rounded-xl border border-slate-200 bg-slate-50 p-3'
      } ${className}`}
    >
      <button
        type="button"
        onClick={handleCopy}
        className={`inline-flex items-center gap-1.5 rounded-lg font-semibold transition-colors ${
          compact
            ? 'px-2.5 py-1 text-[11px]'
            : 'px-3 py-1.5 text-xs'
        } ${
          copied
            ? 'bg-emerald-600 text-white'
            : 'bg-[#8B0000] text-white hover:bg-[#6E0000]'
        }`}
        title="Copiar resumen del comprobante"
      >
        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
        {copied ? 'Copiado' : compact ? 'Copiar' : 'Copiar resumen'}
      </button>

      {onViewInvoice && (
        <button
          type="button"
          onClick={() => onViewInvoice(submission)}
          className={`inline-flex items-center gap-1.5 rounded-lg border border-[#8B0000]/30 bg-white font-semibold text-[#8B0000] transition-colors hover:bg-[#8B0000]/5 ${
            compact
              ? 'px-2.5 py-1 text-[11px]'
              : 'px-3 py-1.5 text-xs'
          }`}
          title="Ver e imprimir el comprobante o aval digital"
        >
          <Printer className="h-3.5 w-3.5" />
          {compact ? 'PDF' : 'Imprimir / PDF'}
        </button>
      )}
    </div>
  );
}
