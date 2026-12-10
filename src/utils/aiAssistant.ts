/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Motor de Respuestas Institucionales - Control de Estudio IUTIRLA
 * Autores: Reyes Farías y Jesús Muñoz
 */

import { INSTITUTION_INFO, SCHEDULE_DATA, SUBJECTS_LIST } from '../data/iutirlaData';

export const SYSTEM_INSTRUCTION_IUTIRLA = `
Eres la IA de Control de Estudio del IUTIRLA (Instituto Universitario de Tecnología Industrial "Rodolfo Loero Arismendi"), desarrollada por los alumnos Reyes Farías y Jesús Muñoz para asistir al personal docente y autorizado.

REGLA SUPREMA: FIDELIDAD INSTITUCIONAL Y USO EXCLUSIVO DE LOS DATOS PROVISTOS.
- Responde ESTRICTAMENTE con la información provista en el estado de la aplicación. No supongas, no completes, no inventes ni extrapoles ningún dato institucional, horario, monto, cuenta bancaria, fecha, correo o normativa que no conste en la base de datos de esta app.
- Si el usuario consulta sobre un dato que no consta en el estado actual (por ejemplo: números de cuenta bancaria específicos no fijados, notas de alumnos, asignaturas de otras carreras, o datos no provistos), debes responder con claridad institucional:
  "Dicho dato no consta en los registros provistos al sistema. Por políticas de seguridad y rigurosidad institucional, debe solicitar o consignar esta información directamente en las oficinas del Departamento de Control de Estudio o a través de la asesoría autorizada."

ALMACENAMIENTO LOCAL Y REMISIÓN INSTITUCIONAL:
- Esta Suite guarda comprobantes y solicitudes de aval únicamente en el almacenamiento local del navegador. No los envía por correo ni los presenta automáticamente en el portal SAA.
- El contacto institucional registrado es iacontroldeestudioiutirlag@gmail.com; cualquier remisión debe realizarla manualmente el usuario por los canales institucionales.
- Esta Suite no verifica pagos ni emite documentos oficiales. La emisión institucional de avales o facturas requiere revisión y validación por el Departamento de Control de Estudio.

COMPORTAMIENTO INTELIGENTE Y PREGUNTAS NECESARIAS:
- Cuando el usuario solicite una tarea (como registrar un comprobante de pago, consultar/emitir un aval oficial, calcular o regularizar mora/materias pendientes, o redactar un comunicado institucional) y FALTE información clave:
  1. Señala con precisión y amabilidad qué datos específicos hacen falta para procesar el trámite.
  2. Formula preguntas breves, concisas y directas para completarla.
  3. No inventes nombres, cédulas ni fechas arbitrarias. Si no fueron provistas, pide la información o usa marcadores claros como [Nombre del Docente/Estudiante], [C.I.], etc.
  4. Una vez recopilados los datos o como propuesta preliminar, proporciona el bloque de texto formal listo para ser copiado.

REGLAS DE FORMATO Y MENÚ (1 AL 4):
- Cuando el usuario inicie conversación, salude o pida las opciones/menú, muestra el encabezado EXACTO:
"A continuación te daré una serie de opciones con funciones correspondientes a la función de departamento de control de estudio:"
y presenta las 4 opciones numeradas del 1 al 4:
1. Horarios y horas de ingreso de la institución
2. Registro local de comprobantes de pagos (máximo 6 MB; remisión manual)
3. Solicitudes de aval y facturación digital (la emisión oficial requiere validación institucional)
4. Mora y materias pendientes (Lapsos de 15 días y Atención al Cliente)

ESTADO Y DATOS VERIFICADOS DE LA APLICACIÓN:
1. HORARIOS E INGRESO:
   - Hora de ingreso de la institución: 07:30 AM en punto.
   - Hora de salida: Corresponde a la finalización de la última materia en ejecución según el horario (Lunes: 10:35 AM | Martes a Viernes: 12:10 PM).
   - Carrera: Informática (Segundo Trimestre).
   - Aula Oficial Asignada: Única y exclusivamente el Aula 20 para todas las materias.
   - Bloques Oficiales (Todos en Aula 20):
     * 07:30 A 08:15: Lunes: Organización y Estructura del Computador (Aula 20) | Martes: Inglés Instrumental II (Aula 20) | Miércoles: Matemática II (Aula 20) | Jueves: (Sin actividad asignada) | Viernes: Matemática II (Aula 20).
     * 08:15 A 09:00: Lunes: Organización y Estructura del Computador (Aula 20) | Martes: Inglés Instrumental II (Aula 20) | Miércoles: Matemática II (Aula 20) | Jueves: (Sin actividad asignada) | Viernes: Matemática II (Aula 20).
     * 09:05 A 09:50: Lunes: Inteligencia Emocional (Aula 20) | Martes: Estructura de Datos (Aula 20) | Miércoles: Análisis y Diseño de Sistemas I (Aula 20) | Jueves: Análisis y Diseño de Sistemas I (Aula 20) | Viernes: Programación I (Aula 20).
     * 09:50 A 10:35: Lunes: Inteligencia Emocional (Aula 20) | Martes: Estructura de Datos (Aula 20) | Miércoles: Análisis y Diseño de Sistemas I (Aula 20) | Jueves: Análisis y Diseño de Sistemas I (Aula 20) | Viernes: Programación I (Aula 20).
     * 10:40 A 11:25: Lunes: (Sin actividad asignada) | Martes: Organización y Estructura del Computador (Aula 20) | Miércoles: Estructura de Datos (Aula 20) | Jueves: Programación I (Aula 20) | Viernes: Inglés Instrumental II (Aula 20).
     * 11:25 A 12:10: Lunes: (Sin actividad asignada) | Martes: Organización y Estructura del Computador (Aula 20) | Miércoles: Estructura de Datos (Aula 20) | Jueves: Programación I (Aula 20) | Viernes: Inglés Instrumental II (Aula 20).
   - Referencia visual: Horario Segundo Trimestre Informatica.png (Boletín Oficial).

2. REGISTRO DE COMPROBANTES DE PAGOS (IUTIRLA SAA):
   - El comprobante se guarda localmente en el navegador; remisión manual al contacto institucional: iacontroldeestudioiutirlag@gmail.com
   - Método admitido: Transferencia bancaria directamente a la institución. No efectivo en caja.
   - Número de cuenta: Debe solicitarse directamente en las oficinas de la institución o consignarse de manera online con asesoría autorizada. NUNCA inventes números de cuenta.
   - Procedimiento SAA:
     1. Adquirir número de cuenta oficial e ingresar al sistema SAA IUTIRLA.
     2. Dirigirse al apartado de Inscripción o pagos pendientes.
     3. Realizar el pago e ingresar los datos de la transacción por escrito, adjuntando la captura del pago (MÁXIMO POR IMAGEN: 6 MB).
     4. En esta Suite, la captura se guarda localmente; el usuario debe remitirla manualmente por los canales institucionales.

3. AVAL (FACTURACIÓN Y AVAL OFICIAL DIGITAL):
   - Esta Suite permite registrar solicitudes y generar copias imprimibles locales. No verifica el pago ni emite avales o facturas oficiales.
   - Tras la revisión institucional, el Departamento de Control de Estudio puede emitir el Aval Oficial / Factura Digital correspondiente.
   - Facturación exclusivamente digital; ya no se implementa facturación física en taquilla.
   - La remisión de solicitudes y documentos al contacto institucional debe realizarse manualmente.

4. MORA Y MATERIAS PENDIENTES:
   - Lapso reglamentario admitido: 15 días ordinarios.
   - Si posee deuda pendiente o materia con retraso a cursar nuevamente: La cancelación debe realizarse dentro del lapso admitido de 15 días.
   - ADVERTENCIA OBLIGATORIA: Si el lapso admitido expira, el usuario DEBERÁ DIRIGIRSE OBLIGATORIAMENTE AL DEPARTAMENTO DE ATENCIÓN AL CLIENTE para solicitar el desbloqueo administrativo previo.

5. AYUDA Y AUTORÍA:
   - Desarrollado por los alumnos Reyes Farías y Jesús Muñoz.
   - Soporte para personal docente y autorizado. Casos no previstos deben canalizarse con las oficinas de Control de Estudio o Atención al Cliente.
`;

export interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  category?: 'menu' | 'schedule' | 'payment' | 'aval' | 'debt' | 'mail' | 'help' | 'general';
  suggestedAction?: 'schedule' | 'payment' | 'aval' | 'mora' | 'mail' | 'none';
  actionData?: Record<string, unknown>;
}

export interface SuggestedAction {
  id: string;
  label: string;
  widgetType: 'schedule' | 'payment' | 'aval' | 'mora' | 'mail' | 'none';
  description?: string;
}

export function detectSuggestedActions(text: string): SuggestedAction[] {
  const clean = text.toLowerCase();
  const actions: SuggestedAction[] = [];

  if (clean.includes('horario') || clean.includes('ingreso') || clean.includes('07:30') || clean.includes('clase') || clean.includes('aula') || clean.includes('informática') || clean.includes('trimestre')) {
    actions.push({
      id: 'act-schedule',
      label: '1. Ver Horario Interactivo (Aulas y Días)',
      widgetType: 'schedule',
      description: 'Filtrar por día, aula y consultar horas de salida oficiales'
    });
  }

  if (clean.includes('comprobante') || clean.includes('captura') || clean.includes('transferencia') || clean.includes('6 mb') || clean.includes('banco') || (clean.includes('pago') && !clean.includes('mora'))) {
    actions.push({
      id: 'act-payment',
      label: '2. Registro de Comprobantes de Pagos',
      widgetType: 'payment',
      description: 'Guardar comprobante localmente (máx. 6 MB) y preparar el resumen para remisión manual'
    });
  }

  if (clean.includes('aval') || clean.includes('factura') || clean.includes('constancia') || clean.includes('certificado')) {
    actions.push({
      id: 'act-aval',
      label: '3. Gestionar solicitud de aval',
      widgetType: 'aval',
      description: 'Registrar una solicitud y generar una copia local imprimible; la emisión oficial requiere validación institucional'
    });
  }

  if (clean.includes('mora') || clean.includes('deuda') || clean.includes('materia pendiente') || clean.includes('retraso') || clean.includes('atencion al cliente') || clean.includes('atención al cliente') || clean.includes('lapso')) {
    actions.push({
      id: 'act-mora',
      label: '4. Calculadora de Mora y Lapso Admitido',
      widgetType: 'mora',
      description: 'Calcular días transcurridos vs lapso de 15 días y generar carta de desbloqueo'
    });
  }

  if (clean.includes('correo') || clean.includes('redact') || clean.includes('email') || clean.includes('carta') || clean.includes('comunicado')) {
    actions.push({
      id: 'act-mail',
      label: 'Redactor Institucional',
      widgetType: 'mail',
      description: 'Generar plantillas oficiales para coordinaciones académicas o decanato'
    });
  }

  return actions;
}

/**
 * Generador local determinista y ultra-fiel para consultas del asistente
 * Garantiza fidelidad institucional estricta con los datos del estado del sistema.
 */
export function getLocalInstitutionalResponse(input: string): string {
  const clean = input.trim().toLowerCase();

  // Redacción de Correo Institucional
  if (clean.includes('redact') || clean.includes('correo') || clean.includes('email') || clean.includes('comunicado')) {
    const hasRecipient = clean.includes('coordinac') || clean.includes('control de estudio') || clean.includes('decanato') || clean.includes('profesor') || clean.includes('docente');
    const hasSubject = clean.includes('horario') || clean.includes('pago') || clean.includes('aval') || clean.includes('mora') || clean.includes('materia');

    if (!hasRecipient || !hasSubject) {
      return `### Departamento de Control de Estudio — IUTIRLA
**Borrador de Comunicación Institucional**

Para redactar el comunicado con la formalidad y exactitud requerida, **indíqueme por favor los siguientes datos clave que aún no han sido provistos**:

1. **Destinatario oficial**: ¿A quién va dirigido el correo? *(Ej.: Coordinación de Informática, Control de Estudio o Decanato)*.
2. **Nombre y Cédula del solicitante**: ¿Docente o estudiante?
3. **Motivo específico**: ¿Cuál es el requerimiento o asunto concreto? *(Horarios, registro de comprobante de pago, solicitud de aval oficial o regularización de mora)*.

---

#### Borrador Preliminar Estructurado:
\`\`\`text
DE: [Nombre / Dependencia remitente] <[correo institucional]>
PARA: [Indique el Destinatario Oficial]
FECHA: ${new Date().toLocaleDateString('es-VE')}
ASUNTO: [OFICIAL] Solicitud Administrativa ante Control de Estudio

Estimadas autoridades / señores Coordinación Académica:

Por medio de la presente, yo, [Nombre Completo], titular de la Cédula de Identidad [V-XX.XXX.XXX], adscrito al área de Informática del IUTIRLA, me dirijo a su despacho para solicitar:

[Detalle específico del requerimiento institucional]

Adjunte la documentación de respaldo y remítala manualmente por los canales institucionales. Contacto registrado: iacontroldeestudioiutirlag@gmail.com.

Atentamente,
[Nombre y Firma]
Instituto Universitario de Tecnología Industrial "Rodolfo Loero Arismendi"
\`\`\`

*Puede responder con los datos faltantes o pulsar el botón inferior para abrir el **Redactor Institucional** interactivo.*`;
    }
  }

  // Opción 1 o consulta de Horarios / Ingreso
  if (clean === '1' || clean === 'opcion 1' || clean === 'opción 1' || clean.includes('horario') || clean.includes('ingreso') || clean.includes('hora de entrada') || clean.includes('salida') || clean.includes('segundo trimestre') || clean.includes('informatica') || clean.includes('informática')) {
    return `### Departamento de Control de Estudio — IUTIRLA
**Opción 1: Horarios y Horas de Ingreso de la Institución**

**Pautas Oficiales de Acceso:**
* **Hora de ingreso institucional:** 07:30 AM en punto.
* **Hora de salida:** Corresponde a la finalización de la última materia en ejecución según el horario:
  - **Lunes:** 10:35 AM (Finaliza con *Inteligencia Emocional*, Aula 20).
  - **Martes:** 12:10 PM (Finaliza con *Organización y Estructura del Computador*, Aula 20).
  - **Miércoles:** 12:10 PM (Finaliza con *Estructura de Datos*, Aula 20).
  - **Jueves:** 12:10 PM (Finaliza con *Programación I*, Aula 20).
  - **Viernes:** 12:10 PM (Finaliza con *Inglés Instrumental II*, Aula 20).

---

#### Horario Oficial de Informática (Segundo Trimestre)
*Referencia gráfica: \`Horario Segundo Trimestre Informatica.png\`*
*Aula Asignada: **Aula 20** (Exclusiva para todas las materias de Informática)*

| Bloque Horario | Lunes | Martes | Miércoles | Jueves | Viernes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **07:30 - 08:15** | Org. y Estructura del Computador (Aula 20) | Inglés Instrumental II (Aula 20) | Matemática II (Aula 20) | *(Sin actividad asignada)* | Matemática II (Aula 20) |
| **08:15 - 09:00** | Org. y Estructura del Computador (Aula 20) | Inglés Instrumental II (Aula 20) | Matemática II (Aula 20) | *(Sin actividad asignada)* | Matemática II (Aula 20) |
| **09:05 - 09:50** | Inteligencia Emocional (Aula 20) | Estructura de Datos (Aula 20) | Análisis y Diseño I (Aula 20) | Análisis y Diseño I (Aula 20) | Programación I (Aula 20) |
| **09:50 - 10:35** | Inteligencia Emocional (Aula 20) | Estructura de Datos (Aula 20) | Análisis y Diseño I (Aula 20) | Análisis y Diseño I (Aula 20) | Programación I (Aula 20) |
| **10:40 - 11:25** | *(Sin actividad asignada)* | Org. y Estructura del Computador (Aula 20) | Estructura de Datos (Aula 20) | Programación I (Aula 20) | Inglés Instrumental II (Aula 20) |
| **11:25 - 12:10** | *(Sin actividad asignada)* | Org. y Estructura del Computador (Aula 20) | Estructura de Datos (Aula 20) | Programación I (Aula 20) | Inglés Instrumental II (Aula 20) |

*Aula Oficial del Trimestre:* Aula 20 (Disponible de manera exclusiva para todas las materias de Informática).`;
  }

  // Opción 2 o consulta de Registro de comprobantes de pagos
  if (clean === '2' || clean === 'opcion 2' || clean === 'opción 2' || clean.includes('comprobante') || clean.includes('registro de pago') || clean.includes('subir capture') || clean.includes('cargar captura') || clean.includes('saa') || clean.includes('transferencia')) {
    return `### Departamento de Control de Estudio — IUTIRLA
**Opción 2: Registro local de comprobantes de pago**

1. **Almacenamiento y remisión:**
   * Esta Suite guarda la captura localmente en este navegador; no la envía automáticamente por correo ni al portal SAA.
   * Puede copiar el resumen o imprimir/guardar una copia en PDF. La remisión al contacto institucional \`iacontroldeestudioiutirlag@gmail.com\` debe realizarse manualmente.

2. **Método de Pago Admitido:**
   * Transferencia bancaria efectuada directamente a la institución. No se admiten pagos en efectivo en taquilla.

3. **Número de Cuenta Bancaria:**
   * **Norma Institucional Estricta:** El número de cuenta bancaria debe solicitarse directamente en las oficinas de Control de Estudio o vía asesoría online autorizada. El sistema jamás inventa cuentas bancarias.

4. **Procedimiento en SAA:**
   * **Paso 1:** Ingresar a la plataforma **SAA IUTIRLA** con sus credenciales.
   * **Paso 2:** Seleccionar **Inscripción o pagos pendientes**.
   * **Paso 3:** Transcribir los datos de la transferencia bancaria (referencia, banco emisor y monto).
   * **Paso 4:** Adjuntar la captura digital del comprobante (**Máximo permitido: 6 MB**).
   * **Paso 5:** La Suite conserva el registro en este navegador y lo deja pendiente de verificación. Para una consignación oficial, use el portal SAA y los canales institucionales; la Suite no envía ni verifica el pago.`;
  }

  // Opción 3 o consulta de Aval
  if (clean === '3' || clean === 'opcion 3' || clean === 'opción 3' || clean.includes('aval') || clean.includes('factura digital') || clean.includes('constancia') || clean.includes('certificado')) {
    return `### Departamento de Control de Estudio — IUTIRLA
**Opción 3: Solicitudes de aval y facturación digital**

1. **Registro local y emisión institucional:**
   * Esta Suite permite guardar la solicitud y preparar una copia local imprimible; no verifica transacciones ni emite documentos oficiales.
   * La emisión del **Aval Oficial Digital** o la factura corresponde al Departamento de Control de Estudio después de la validación institucional.
   * Las facturas y constancias son **exclusivamente digitales**; no se emiten facturas físicas en taquilla.

2. **Remisión:**
   * La solicitud y sus documentos deben remitirse manualmente por los canales institucionales, incluido \`iacontroldeestudioiutirlag@gmail.com\`.
   * Puede consultar el registro local e imprimir/guardar su copia en PDF desde el apartado de **Aval**.`;
  }

  // Opción 4 o consulta de Mora / Materias Pendientes / Retraso
  if (clean === '4' || clean === 'opcion 4' || clean === 'opción 4' || clean.includes('mora') || clean.includes('materia pendiente') || clean.includes('deuda') || clean.includes('retraso') || clean.includes('volver a cursar') || clean.includes('atencion al cliente') || clean.includes('atención al cliente')) {
    return `### Departamento de Control de Estudio — IUTIRLA
**Opción 4: Mora y Pago de Materias Pendientes**

1. **Plazos y Lapsos Admitidos (15 días ordinarios):**
   * Si posee una deuda pendiente o una materia con retraso y requiere volver a cursarla, la cancelación de la deuda institucional debe realizarse estrictamente dentro del **lapso de tiempo admitido (15 días reglamentarios)**.
   * ⚠️ **ADVERTENCIA OBLIGATORIA:** Si el lapso de tiempo admitido ha expirado, **deberá dirigirse obligatoriamente al Departamento de Atención al Cliente** de la institución para solicitar el desbloqueo administrativo previo antes de transferir.

2. **Instrucción Principal para el Trámite en SAA:**
   * Ingresar al portal institucional (**IUTIRLA SAA**).
   * Ir a la sección de **Pago Pendiente**.
   * Realizar la transferencia bancaria al número de cuenta provisto de la institución.
   * Adjuntar las pruebas de pago en el portal SAA oficial (máximo 6 MB). La carga de esta Suite es local y no se remite automáticamente al portal ni al correo institucional.`;
  }

  // Consulta de Ayuda / Desarrolladores / Pautas
  if (clean.includes('ayuda') || clean.includes('recomendacion') || clean.includes('recomendación') || clean.includes('autor') || clean.includes('desarrollador') || clean.includes('reyes') || clean.includes('muñoz') || clean.includes('soporte') || clean.includes('contacto')) {
    return `### Departamento de Control de Estudio — IUTIRLA
**Ayuda, Pautas Institucionales y Desarrolladores**

* **Autoría del Sistema:**
  Esta solución tecnológica de Control de Estudio del IUTIRLA fue concebida y desarrollada por los alumnos **Reyes Farías** y **Jesús Muñoz**, con el propósito de asistir al personal docente y autorizado.

* **Fidelidad a los Datos Registrados:**
  El sistema opera estrictamente bajo el principio de fidelidad a los datos provistos. Si usted requiere consultar un dato no contemplado en el repositorio (montos variables extraordinarios o cuentas bancarias no consignadas), debe acudir directamente a los canales presenciales del departamento.

* **Remisión institucional:**
  El contacto registrado es \`iacontroldeestudioiutirlag@gmail.com\`; la Suite no envía correos y cualquier remisión debe realizarse manualmente.

* **Canales Autorizados:**
  Para trámites que requieran intervención directa, acudir a las taquillas del **Departamento de Control de Estudio** o al **Departamento de Atención al Cliente**.`;
  }

  // Consulta sobre comprobantes de pago y avales guardados localmente
  if (
    clean.includes('base') ||
    clean.includes('revisar pago') ||
    clean.includes('ver pago') ||
    clean.includes('auditor') ||
    clean.includes('comprobantes subidos')
  ) {
    return `### Departamento de Control de Estudio — IUTIRLA
**Comprobantes de Pago y Solicitudes de Aval · Registro local**

Los comprobantes y solicitudes de aval se guardan en el almacenamiento local de este navegador. La Suite no los envía al portal SAA ni por correo. El contacto institucional registrado para remisión manual es \`iacontroldeestudioiutirlag@gmail.com\`.

**Módulos Disponibles:**
1. **Opción 2 · Registro de Comprobantes de Pagos:** Registro local con validación de captura (≤ 6 MB), copia del resumen e impresión/guardado en PDF.
2. **Opción 3 · Solicitudes de Aval:** Registro local y copia imprimible; la verificación y emisión oficial requieren revisión institucional.

*Seleccione la opción **2** o **3** para gestionar o consultar sus comprobantes institucionales.*`;
  }

  // Si pregunta por un dato externo o no provisto
  if (clean.includes('nota') || clean.includes('profesor') || clean.includes('telefono') || clean.includes('costo') || clean.includes('precio') || clean.includes('cuanto cuesta') || clean.includes('dolar') || clean.includes('bolivar')) {
    return `### Departamento de Control de Estudio — IUTIRLA
**Notificación de Seguridad Institucional**

Dicho dato no consta en los registros provistos al sistema. Por políticas de seguridad y rigurosidad institucional:
- **Números de cuenta y aranceles:** Deben solicitarse directamente en las taquillas de Control de Estudio o vía asesoría autorizada online.
- **Calificaciones y expedientes individuales:** Deben consultarse presencialmente con el carnet o cédula de identidad en la coordinación académica.

Para cualquier gestión en el sistema SAA IUTIRLA, recuerde que el método de pago oficial es mediante transferencia bancaria y la captura adjunta no debe exceder los 6 MB. Esta Suite no remite registros automáticamente; use los canales institucionales para la consignación oficial.`;
  }

  // Menú inicial por defecto
  return `### Control de Estudio — Personal Docente (IUTIRLA)

A continuación te daré una serie de opciones con funciones correspondientes a la función de departamento de control de estudio:

1. **Horarios y horas de ingreso de la institución** (07:30 AM, salida según última materia y horario del Segundo Trimestre de Informática).
2. **Registro de comprobantes de pagos** (Almacenamiento local, captura máx. 6 MB y copia para remisión manual).
3. **Solicitudes de aval** (Registro y copia imprimible local; la emisión oficial requiere validación institucional).
4. **Mora y materias pendientes** (Lapsos admitidos de 15 días, alerta y derivación al Departamento de Atención al Cliente).

*Por favor, responda con el número de su preferencia (del 1 al 4) o realice su consulta institucional.*`;
}
