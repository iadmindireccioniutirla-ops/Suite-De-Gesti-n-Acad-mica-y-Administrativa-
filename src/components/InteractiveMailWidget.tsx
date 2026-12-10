/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { INSTITUTION_INFO } from '../data/iutirlaData';
import { Mail, Copy, Check, X, FileText, Send } from 'lucide-react';

interface InteractiveMailWidgetProps {
  onClose?: () => void;
}

export const InteractiveMailWidget: React.FC<InteractiveMailWidgetProps> = ({ onClose }) => {
  const [templateType, setTemplateType] = useState<string>('horario');
  const [recipient, setRecipient] = useState<string>('Personal Docente de Informática');
  const [senderName, setSenderName] = useState<string>('[Nombre del remitente autorizado]');
  const [customDetail, setCustomDetail] = useState<string>('Segundo Trimestre - Período Académico Regular');
  const [copied, setCopied] = useState<boolean>(false);

  const getTemplateContent = () => {
    const today = new Date().toLocaleDateString('es-VE', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    switch (templateType) {
      case 'horario':
        return `DE: [Dependencia remitente] <[correo institucional]>
PARA: ${recipient}
FECHA: ${today}
ASUNTO: [OFICIAL] Horario Académico y Hora de Ingreso - Segundo Trimestre (Informática)

Estimado(a) colega:

Por instrucciones del Departamento de Control de Estudio del IUTIRLA, le notificamos las pautas oficiales de ingreso y permanencia institucional para el presente período académico:

1. HORA DE INGRESO:
   La hora fijada de ingreso institucional es a las 07:30 AM en punto.

2. HORA DE SALIDA:
   Corresponde a la finalización de la última materia en ejecución según la carga horaria establecida (Lunes: 10:35 AM | Martes a Viernes: 12:10 PM).

3. AULA ASIGNADA DEL SEGUNDO TRIMESTRE (INFORMÁTICA):
   • Aula 20 (Exclusiva para todas las materias de la carrera: Organización y Estructura del Computador, Inglés Instrumental II, Matemática II, Inteligencia Emocional, Estructura de Datos, Análisis y Diseño de Sistemas I, Programación I).

Para la consulta detallada de bloques horarios por día (Lunes a Viernes), sírvase revisar el boletín oficial "Horario Segundo Trimestre Informatica.png".

Atentamente,
${senderName}
Departamento de Control de Estudio
Instituto Universitario de Tecnología Industrial "Rodolfo Loero Arismendi" (IUTIRLA)`;

      case 'pago':
        return `DE: [Dependencia remitente] <[correo institucional]>
PARA: ${recipient}
FECHA: ${today}
ASUNTO: [INSTRUCCIÓN] Procedimiento de Pago en SAA IUTIRLA y Carga de Captura

Estimado(a) estudiante / docente:

Le remitimos los lineamientos vigentes del Departamento de Control de Estudio para la tramitación de pagos e inscripción:

1. MÉTODO DE PAGO:
   Únicamente mediante transferencia bancaria efectuada directamente a la institución. No se recibe efectivo en caja.

2. OBTENCIÓN DEL NÚMERO DE CUENTA:
   El número de cuenta oficial debe solicitarse directamente en las oficinas de la institución o consignarse a través de la asesoría online autorizada.

3. CONSIGNACIÓN EN PORTAL SAA IUTIRLA:
   • Ingrese al sistema SAA con sus credenciales institucionales.
   • Seleccione el apartado de "Inscripción o pagos pendientes".
   • Transcriba los datos de la transacción (referencia, banco, fecha y monto).
   • Adjunte la captura digital del comprobante bancario (PESO MÁXIMO ADMITIDO: 6 MB).
   • Presione "Siguiente" hasta finalizar y espere la confirmación.

4. FACTURACIÓN Y AVAL:
   Al verificarse la transacción, se emitirá una factura digital o aval oficial. Las facturas son exclusivamente digitales.

Atentamente,
Departamento de Control de Estudio · IUTIRLA`;

      case 'aval':
        return `DE: ${senderName}
PARA: Control de Estudio y Aval Institucional <iacontroldeestudioiutirlag@gmail.com>
FECHA: ${today}
ASUNTO: Solicitud / Remisión de Aval Institucional y Factura Digital SAA

Estimadas autoridades de Control de Estudio:

Por medio de la presente, remito la información correspondiente para la validación de solvencia y emisión formal del Aval Académico / Factura Digital:

• Solicitante / Docente: ${senderName}
• Correo de destino registrado: iacontroldeestudioiutirlag@gmail.com
• Motivo / Detalle: ${customDetail}
• Estado del comprobante: [Completar únicamente después de consultar el registro SAA].

Agradeciendo de antemano la confirmación y emisión del aval correspondiente.

Atentamente,
${senderName}`;

      case 'mora':
        return `DE: ${senderName}
PARA: Coordinación de Atención al Cliente / Control de Estudio
FECHA: ${today}
ASUNTO: Solicitud de Desbloqueo por Expiración de Lapso Admitido de Pago

Estimadas autoridades institucionales:

Por medio de la presente, solicito formalmente la evaluación de [describir la situación académica previamente verificada].

Detalle adicional: ${customDetail}

Agradezco de antemano las indicaciones para formalizar la transferencia en IUTIRLA SAA y adjuntar la correspondiente captura digital (máx. 6 MB).

Atentamente,
${senderName}`;

      default:
        return `DE: [Dependencia remitente] <[correo institucional]>
PARA: ${recipient}
FECHA: ${today}
ASUNTO: [COMUNICADO OFICIAL] Notificación Departamental IUTIRLA

Estimado(a):

Sirva la presente para remitir información oficial concerniente al departamento:
${customDetail}

Atentamente,
Departamento de Control de Estudio · IUTIRLA`;
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(getTemplateContent());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="bg-white/90  border border-slate-200/80 rounded-2xl p-5 shadow-xl text-slate-900 my-4 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold">
            <Mail className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              Redactor de Comunicación Institucional Oficial
              <span className="text-[10px] font-semibold bg-indigo-500/20 text-indigo-300 px-2 py-0.5 rounded-full">
                Plantillas Oficiales
              </span>
            </h4>
            <p className="text-xs text-slate-500">
              Formato verificado para Coordinación, Control de Estudio y Decanato
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleCopy}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#8B0000] hover:bg-[#720000] text-white font-bold text-xs rounded-lg transition-colors shadow-sm"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? '¡Copiado!' : 'Copiar Correo'}</span>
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

      {/* Preset template selector */}
      <div className="flex flex-wrap gap-2 text-xs">
        <button
          onClick={() => setTemplateType('horario')}
          className={`px-3 py-1.5 rounded-lg border transition-colors ${
            templateType === 'horario'
              ? 'bg-[#8B0000]/20 border-[#8B0000] text-[#8B0000] font-semibold'
              : 'bg-slate-100 border-slate-200 text-slate-500 hover:bg-slate-200'
          }`}
        >
          Horario e Ingreso (07:30 AM)
        </button>
        <button
          onClick={() => setTemplateType('pago')}
          className={`px-3 py-1.5 rounded-lg border transition-colors ${
            templateType === 'pago'
              ? 'bg-[#8B0000]/20 border-[#8B0000] text-[#8B0000] font-semibold'
              : 'bg-slate-100 border-slate-200 text-slate-500 hover:bg-slate-200'
          }`}
        >
          Instrucciones SAA y 6 MB
        </button>
        <button
          onClick={() => {
            setTemplateType('aval');
            setRecipient('iacontroldeestudioiutirlag@gmail.com');
          }}
          className={`px-3 py-1.5 rounded-lg border transition-colors ${
            templateType === 'aval'
              ? 'bg-[#8B0000]/20 border-[#8B0000] text-[#8B0000] font-semibold'
              : 'bg-slate-100 border-slate-200 text-slate-500 hover:bg-slate-200'
          }`}
        >
          Remisión Aval Institucional
        </button>
        <button
          onClick={() => setTemplateType('mora')}
          className={`px-3 py-1.5 rounded-lg border transition-colors ${
            templateType === 'mora'
              ? 'bg-[#8B0000]/20 border-[#8B0000] text-[#8B0000] font-semibold'
              : 'bg-slate-100 border-slate-200 text-slate-500 hover:bg-slate-200'
          }`}
        >
          Desbloqueo Atención al Cliente
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <div>
          <label className="block text-slate-500 mb-1 font-medium">Destinatario (PARA)</label>
          <input
            type="text"
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            className="w-full bg-slate-100 border border-slate-200 rounded-lg px-3 py-2 text-slate-900 outline-hidden focus:border-[#8B0000]"
          />
        </div>
        <div>
          <label className="block text-slate-500 mb-1 font-medium">Remitente / Solicitante (DE)</label>
          <input
            type="text"
            value={senderName}
            onChange={(e) => setSenderName(e.target.value)}
            className="w-full bg-slate-100 border border-slate-200 rounded-lg px-3 py-2 text-slate-900 outline-hidden focus:border-[#8B0000]"
          />
        </div>
      </div>

      {/* Formatted Preview Box */}
      <pre className="p-4 bg-slate-100 rounded-xl text-xs font-mono text-slate-700 whitespace-pre-wrap leading-relaxed border border-slate-200 max-h-60 overflow-y-auto">
        {getTemplateContent()}
      </pre>
    </div>
  );
};
