/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  PanelLeft,
  Printer,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';

interface GeminiHeaderProps {
  onToggleSidebar: () => void;
  isSidebarOpen: boolean;
  currentTitle: string;
  onResetSession: () => void;
}

export const GeminiHeader: React.FC<GeminiHeaderProps> = ({
  onToggleSidebar,
  isSidebarOpen,
  currentTitle,
  onResetSession,
}) => {
  const handlePrint = () => {
    window.print();
  };

  return (
    <header className="h-14 border-b border-[#550000] bg-[#720000] px-4 flex items-center justify-between shrink-0 z-30 transition-colors shadow-sm no-print text-white gap-2">
      {/* Left controls */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onToggleSidebar}
          className="p-2 text-red-100 hover:text-white rounded-lg hover:bg-[#5a0000] transition-colors shrink-0"
          title={isSidebarOpen ? 'Colapsar panel' : 'Abrir panel'}
        >
          <PanelLeft className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 min-w-0">
          <span className="font-bold text-sm text-white tracking-tight truncate max-w-[160px] sm:max-w-xs md:max-w-md">
            {currentTitle || 'Control de Estudio — IUTIRLA'}
          </span>

          <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-400/40 shrink-0">
            <ShieldCheck className="w-3 h-3 text-amber-300" />
            Fidelidad Oficial IUTIRLA
          </span>
        </div>
      </div>

      {/* Right actions */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {/* Print / Export Report */}
        <button
          onClick={handlePrint}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#5a0000] hover:bg-[#480000] rounded-lg transition-colors border border-[#8b0000] shadow-xs"
          title="Imprimir o Exportar reporte actual en PDF"
        >
          <Printer className="w-3.5 h-3.5 text-amber-300" />
          <span className="hidden sm:inline">Imprimir / PDF</span>
        </button>

        {/* Clear / Restart Chat */}
        <button
          onClick={onResetSession}
          className="p-2 text-red-200 hover:text-white rounded-lg hover:bg-[#5a0000] transition-colors"
          title="Reiniciar conversación actual"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
