/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Calendar, CreditCard, ClockAlert, Mail, BookOpen, Sun, Moon, MessageSquare } from 'lucide-react';

interface NavbarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  openAssistant: () => void;
  isDark?: boolean;
  setIsDark?: (dark: boolean) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  openAssistant,
}) => {
  const academicLinks = [
    { id: 'horarios', label: '1. Horarios', icon: Calendar },
    { id: 'pagos', label: '2. Registro de Pagos', icon: CreditCard },
    { id: 'aval', label: '3. Aval Oficial', icon: BookOpen },
    { id: 'mora', label: '4. Mora y Materias', icon: ClockAlert },
  ];

  const administrativeLinks = [
    { id: 'redactor', label: 'Redactor Oficial', icon: Mail },
    { id: 'ayuda', label: 'Ayuda y Desarrolladores', icon: BookOpen },
  ];

  return (
    <header className="sticky top-0 z-40 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 transition-colors shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-6 h-16">
          {/* Zone 1: Single text wordmark */}
          <button
            onClick={() => setActiveTab('horarios')}
            className="flex items-center gap-3 text-left focus:outline-none shrink-0"
          >
            <div className="w-10 h-10 rounded-lg bg-blue-950 dark:bg-blue-900 text-amber-400 flex items-center justify-center font-bold text-lg tracking-wider border border-amber-400/30 shrink-0">
              IU
            </div>
            <div className="whitespace-nowrap shrink-0">
              <span className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 block">
                IUTIRLA
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 block -mt-0.5">
                Control de Estudio
              </span>
            </div>
          </button>

          {/* Zone 2: Single clean top navigation bar with clean functional separation */}
          <nav className="hidden lg:flex items-center gap-1 xl:gap-1.5 overflow-x-auto scrollbar-none py-1">
            {/* Academic queries group */}
            {academicLinks.map((link) => {
              const Icon = link.icon;
              const isActive = activeTab === link.id;
              return (
                <button
                  key={link.id}
                  onClick={() => setActiveTab(link.id)}
                  className={`flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-blue-950 text-white dark:bg-amber-500 dark:text-slate-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{link.label}</span>
                </button>
              );
            })}

            {/* Visual separator between Academic & Faculty/Admin modules */}
            <div className="h-5 w-px bg-slate-200 dark:border-slate-800 mx-1" aria-hidden="true" />

            {/* Institutional/Faculty management group */}
            {administrativeLinks.map((link) => {
              const Icon = link.icon;
              const isActive = activeTab === link.id;
              return (
                <button
                  key={link.id}
                  onClick={() => setActiveTab(link.id)}
                  className={`flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-blue-950 text-white dark:bg-amber-500 dark:text-slate-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{link.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={openAssistant}
              className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 dark:bg-amber-500 dark:hover:bg-amber-400 rounded-lg shadow-xs transition-colors whitespace-nowrap shrink-0"
            >
              <MessageSquare className="w-4 h-4 shrink-0" />
              <span>Asistente IA (1-4)</span>
            </button>
          </div>
        </div>

        {/* Responsive mobile navigation strip */}
        <div className="flex lg:hidden overflow-x-auto py-2 gap-1.5 border-t border-slate-100 dark:border-slate-800 scrollbar-none">
          {[...academicLinks, ...administrativeLinks].map((link) => {
            const Icon = link.icon;
            const isActive = activeTab === link.id;
            return (
              <button
                key={link.id}
                onClick={() => setActiveTab(link.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                  isActive
                    ? 'bg-blue-950 text-white dark:bg-amber-500 dark:text-slate-950'
                    : 'text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{link.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
};
