# Suite de Gestión Académica y Administrativa — IUTIRLA Puerto Ordaz

Aplicación para apoyar la gestión de la Dirección y Coordinación Académica de la
Extensión Puerto Ordaz. Incluye panel principal, documentos oficiales, horarios
con detección de cruces, cartelera y trámites estudiantiles, y un asistente
opcional conectado a un proveedor de IA configurable.

## Requisitos

- Node.js `^20.19.0` o `>=22.12.0` (requisito de Vite 8)
- npm
- Una clave del proveedor de IA elegido solo si se desea habilitar el asistente

## Instalación y desarrollo

Instala las dependencias:

```sh
npm install
```

Copia `.env.example` a `.env.local` y configura la clave del proveedor elegido
para usar el asistente. En PowerShell:

```powershell
Copy-Item .env.example .env.local
```

Inicia la aplicación en modo desarrollo:

```sh
npm run dev
```

Abre <http://localhost:3000>. Sin una clave de IA, el resto de los módulos
continúa disponible; el servidor informa que el asistente no está configurado.

## Compilación y ejecución

```sh
npm run lint
npm run build
npm start
```

`npm start` ejecuta el servidor Express en modo producción y sirve la carpeta
`dist`. Ejecuta primero `npm run build`. El puerto predeterminado es `3000` y
se puede cambiar con `PORT`.

## Despliegue público en Render

El archivo `render.yaml` configura un servicio web en Virginia con despliegue
automático desde `main`. Para publicarlo:

1. Inicia sesión o crea una cuenta en [Render](https://dashboard.render.com/).
2. Selecciona **New > Blueprint** y conecta el repositorio de GitHub
   `iadmindireccioniutirla-ops/Suite-De-Gesti-n-Acad-mica-y-Administrativa-`.
3. Confirma la configuración del Blueprint y crea el servicio. Render compilará
   la aplicación y mostrará la URL pública cuando el primer despliegue termine.

La configuración usa el plan gratuito, pensado para pruebas y demostraciones,
no para operación institucional: Render suspende el servicio tras 15 minutos sin
tráfico y el siguiente acceso puede tardar alrededor de un minuto. Además, el
sistema de archivos del servicio no es persistente. Los módulos existentes de
Dirección y Coordinación conservan sus datos en el navegador; los registros de
Control de Estudios se guardan en Firebase cuando se configura como se indica
más abajo.
Durante ese inicio puede aparecer una pantalla temporal de Render en lugar de
la suite; espera a que termine y vuelve a enviar la consulta si el chat no pudo
conectarse.

El asistente queda deshabilitado si no se configura la clave del proveedor.
No agregues esa clave hasta contar con controles contra el uso no autorizado
del endpoint. El asistente requiere una sesión institucional y
además limita cada dirección IP a 10 consultas cada 15 minutos; esto no
sustituye los límites y controles de uso del proveedor elegido. La clave debe
guardarse como secreto en Render, nunca en GitHub ni en variables `VITE_*`. No
envíes al asistente nombres, cédulas, calificaciones, expedientes ni otros datos
personales o confidenciales.
El asistente usa Gemini por defecto (`AI_PROVIDER=gemini`) y también permite
configurar Groq (`AI_PROVIDER=groq`) o Cloudflare Workers AI
(`AI_PROVIDER=cloudflare`). Para Groq, configura `GROQ_API_KEY` y, opcionalmente,
`GROQ_MODEL`; el modelo predeterminado es `llama-3.3-70b-versatile`. Para
Cloudflare, configura `CLOUDFLARE_ACCOUNT_ID` y `CLOUDFLARE_API_TOKEN`; el modelo
predeterminado es `@cf/meta/llama-3.1-8b-instruct`, y se puede cambiar con
`CLOUDFLARE_MODEL`. Las cuotas y disponibilidad dependen del proveedor y de su
plan. Las claves deben guardarse como secretos en el servidor.

Con Gemini, el asistente usa primero la Interactions API oficial de Google GenAI
con `store=false`, recurre a `generateContent` si el proyecto o modelo no admite
esa operación y, ante una indisponibilidad 503, prueba Gemini 3.8 Flash y luego
Gemini 3.5 Flash-Lite. La conversación se envía al proveedor configurado para
generar la respuesta.

## Datos y privacidad

Los horarios, avisos, hitos del calendario y el borrador de documento se guardan
en el almacenamiento local del navegador. No se sincronizan entre dispositivos.
El historial del asistente solo permanece en memoria durante la sesión.

Los datos de ejemplo y las orientaciones incluidas son material de referencia;
verifica fechas, requisitos y normativa con las autoridades institucionales
antes de emitir comunicaciones oficiales.

## Configuración del asistente

Configura `AI_PROVIDER` como `gemini`, `groq` o `cloudflare` en el entorno del
servidor y agrega las credenciales correspondientes. Para Cloudflare, el Account
ID y el API Token se configuran como `CLOUDFLARE_ACCOUNT_ID` y
`CLOUDFLARE_API_TOKEN`. No incluyas credenciales en el código fuente ni en
variables `VITE_*`, que pueden quedar expuestas en el navegador.

## Inicio de sesión y datos de Control de Estudios

La suite requiere una sesión y el servidor valida los permisos en cada endpoint.
Para habilitar Google Sign-In, crea o selecciona un proyecto Firebase, activa
Google como proveedor de Authentication y autoriza el dominio de la suite. En
Render, configura estas variables:

- `ADMIN_EMAIL`: `iadmindireccioniutirla@gmail.com`
- `AUTH_SESSION_SECRET`: valor aleatorio de al menos 32 caracteres, como secreto
- `DIRECTION_COORDINATION_EMAILS`: correos autorizados para Dirección y Coordinación
- `CONTROL_STUDIES_EMAILS`: `iacontroldeestudioiutirlag@gmail.com`
- `SECRETARIAT_EMAILS`: `iasecretariaiutirlag@gmail.com`
- `FIREBASE_SERVICE_ACCOUNT_JSON`: JSON completo de una cuenta de servicio, como secreto
- `FIREBASE_DATABASE_ID`: identificador de la base Firestore (opcional; usa `(default)` si se omite)
- `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`,
  `VITE_FIREBASE_PROJECT_ID` y `VITE_FIREBASE_APP_ID`: configuración de la app
  web Firebase; deben pertenecer al mismo proyecto de la cuenta de servicio

La cuenta de servicio, Firestore y la app web deben pertenecer al mismo proyecto
Firebase; concede a la cuenta de servicio acceso solo a los recursos que la
suite necesita. No incluyas la cuenta de servicio ni otras claves privadas en
variables `VITE_*`. La suite está configurada actualmente para usar Firestore;
no configures Storage ni habilites facturación mientras se mantenga el objetivo
de costo cero.

La configuración web de Firebase se incluye en el cliente y no es una
credencial privada; aun así, protege los datos mediante Authentication y las
reglas de Firestore. Omite `FIREBASE_DATABASE_ID` para usar la base `(default)`.

Activa **Correo electrónico/contraseña** en Firebase Authentication para que
cada área use sus credenciales asignadas. Crea las cuentas en Firebase
Authentication y autoriza sus correos en Render: `ADMIN_EMAIL` conserva acceso a
las cuatro áreas; Dirección y Coordinación comparten esa cuenta por defecto;
`CONTROL_STUDIES_EMAILS` autoriza Control de Estudios y `SECRETARIAT_EMAILS`
autoriza Secretaría. `DIRECTION_COORDINATION_EMAILS` permite agregar otras
cuentas con acceso únicamente a Dirección y Coordinación. Los usuarios deben
confirmar su correo: el primer intento de inicio de sesión envía el enlace de
verificación si Firebase aún no lo marca como verificado. Google Sign-In queda
disponible como alternativa cuando se activa ese proveedor. Si Firebase no
completa el acceso de la cuenta administradora, se intenta el acceso heredado
por `ADMIN_PASSWORD` cuando está configurado; este respaldo no aplica a cuentas
de área. En el formulario, **¿Olvidaste tu contraseña?** envía un enlace de
restablecimiento de Firebase al correo indicado; la persona crea allí su
contraseña nueva. La sesión de la suite vence a las 12 horas y los permisos se
contrastan con las listas configuradas en cada operación.

Los registros de asistencia, permisos y pagos de Control de Estudios usan
Firestore. Para evitar costos, la carga y el almacenamiento de comprobantes de
pago están temporalmente desactivados; los pagos se guardan en revisión sin
adjuntar imágenes. Los archivos `firestore.rules` y `storage.rules` deniegan el
acceso directo desde clientes; el servidor usa el SDK Admin, que opera con la
cuenta de servicio. Publica las reglas de Firestore desde Firebase Console antes
de usar datos reales y confirma que el proyecto no es compartido con otra
aplicación que requiera acceso directo. Los demás módulos aún usan
almacenamiento local del navegador y no son datos compartidos entre cuentas.

Al guardar un nuevo registro de asistencia, permiso o pago, la suite envía un
aviso por Gmail a Dirección y a Control de Estudios. El aviso solo indica el tipo
de registro; no incluye nombres, cédulas, montos ni otros datos personales. Para
que funcione, configura Gmail OAuth y conecta la cuenta institucional de Control
de Estudios. El registro queda guardado aunque Gmail no esté disponible; la
suite informa explícitamente cuando no se pudo enviar el aviso.

## Correo institucional

El módulo **Correo Institucional** permite consultar hasta 25 mensajes recientes
de la bandeja del área activa, leerlos y responder dentro del mismo hilo, además
de redactar correos nuevos. Los documentos oficiales se pueden enviar como PDF
generado desde el módulo de documentos; desde cualquier área también se pueden
adjuntar archivos PDF, DOCX, XLSX, JPG o PNG de hasta 6 MB o redactar contenido
para generar un PDF. Los borradores del Asistente IA pueden enviarse desde cada
área por este mismo módulo. El usuario confirma destinatario, mensaje y archivo
antes de enviar. Al enviar documentación, se copia también a Dirección y al
correo institucional del área.
Dirección y Coordinación usan `iadmindireccioniutirla@gmail.com`; Control de Estudios usa
`iacontroldeestudioiutirlag@gmail.com`; Secretaría usa
`iasecretariaiutirlag@gmail.com`.

**Alcance Gmail:** la suite solo solicita `gmail.send` para enviar mensajes y
documentos confirmados. No lee la bandeja ni solicita acceso de lectura. Conecta
solo las cuentas institucionales dedicadas a estas áreas, no un buzón personal.

Para habilitarlo:

1. En el proyecto de Google Cloud asociado a las cuentas, habilita **Gmail API**
   y configura una pantalla de consentimiento OAuth.
2. Registra los permisos `openid`, `email` y
   `https://www.googleapis.com/auth/gmail.send`. Mientras la aplicación esté en
   pruebas, agrega cada cuenta institucional como usuario de prueba. Google
   puede exigir verificación de OAuth para publicar la aplicación; el permiso
   de envío evita solicitar el alcance restringido de lectura de Gmail. En el
   modo de pruebas los permisos de renovación pueden caducar a los 7 días.
3. Crea un cliente OAuth de tipo **Aplicación web**. Agrega como URI de
   redirección autorizada el valor exacto que configurarás en
   `GMAIL_OAUTH_REDIRECT_URI`, por ejemplo
   `https://<dominio-de-render>/api/mail/oauth/callback`.
4. Guarda en Render, como secretos, `GMAIL_OAUTH_CLIENT_ID`,
   `GMAIL_OAUTH_CLIENT_SECRET`, `GMAIL_OAUTH_REDIRECT_URI` y
   `GMAIL_TOKEN_ENCRYPTION_KEY`. También configura `AUTH_SESSION_SECRET`
   (mínimo 32 caracteres) y `FIREBASE_SERVICE_ACCOUNT_JSON`, que deben estar
   disponibles en el servidor. Usa la cuenta de servicio del mismo proyecto y
   base de Firestore que la aplicación. Genera las claves localmente, sin
   publicarlas, por ejemplo:
   `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"`
   para `GMAIL_TOKEN_ENCRYPTION_KEY`; conserva este valor estable para descifrar
   las autorizaciones guardadas. Genera otro valor distinto para
   `AUTH_SESSION_SECRET`.
5. Verifica los correos de `DIRECTION_MAILBOX_EMAIL`,
   `CONTROL_STUDIES_MAILBOX_EMAIL` y `SECRETARIAT_MAILBOX_EMAIL` en Render.
   Inicia sesión en cada área, abre **Correo Institucional**, pulsa **Conectar
   con Google** y autoriza exactamente la cuenta que aparece en pantalla. Si
   esa aplicación OAuth ya recibió permisos de Gmail más amplios durante pruebas,
   revoca el acceso previo en la cuenta Google antes de volver a autorizarla.

Los tokens de renovación OAuth se cifran con AES-256-GCM antes de guardarse en
Firestore; las claves OAuth, de sesión y de cifrado no se entregan al navegador
ni se guardan en el repositorio. Los permisos y cuotas de Google pueden cambiar;
la API no suele tener cargo por uso dentro de sus cuotas, pero verifica los
requisitos actuales de publicación de OAuth. Cierra y vuelve a iniciar sesión
después del despliegue para recibir la cookie segura que protege estas rutas.
No uses correspondencia real hasta que la institución apruebe el aviso de
privacidad y se complete la configuración y prueba de OAuth.
