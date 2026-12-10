import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import {
  CONTROL_STUDY_SYSTEM_INSTRUCTION,
  SYSTEM_INSTRUCTION,
} from './src/data/assistantSystemInstruction';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type WorkspaceRole = 'direction' | 'coordination' | 'control-studies' | 'secretariat';

interface ChatMessageInput {
  role: 'user' | 'model';
  text: string;
}

interface ChatRequestBody {
  message?: unknown;
  history?: unknown;
  workspaceContext?: unknown;
  assistantArea?: unknown;
}

function parseEmailList(raw?: string): string[] {
  return (raw ?? '')
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

function resolveRolesForEmail(email: string): WorkspaceRole[] | null {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;

  const roles = new Set<WorkspaceRole>();

  const controlEmails = parseEmailList(
    process.env.CONTROL_STUDIES_EMAILS ||
      process.env.CONTROL_STUDIES_MAILBOX_EMAIL ||
      'iacontroldestudioiutirlag@gmail.com',
  );
  if (controlEmails.includes(normalized)) {
    roles.add('control-studies');
  }

  const directionEmails = parseEmailList(
    [
      process.env.ADMIN_EMAIL,
      process.env.DIRECTION_COORDINATION_EMAILS,
      process.env.DIRECTION_MAILBOX_EMAIL,
      'iadmindireccioniutirla@gmail.com',
    ]
      .filter(Boolean)
      .join(','),
  );
  if (directionEmails.includes(normalized)) {
    roles.add('direction');
  }

  const secretariatEmails = parseEmailList(
    process.env.SECRETARIAT_EMAILS || process.env.SECRETARIAT_MAILBOX_EMAIL || '',
  );
  if (secretariatEmails.includes(normalized)) {
    roles.add('secretariat');
  }

  return roles.size > 0 ? Array.from(roles) : null;
}

function getFirebaseWebApiKey(): string {
  return (
    process.env.FIREBASE_API_KEY ||
    process.env.VITE_FIREBASE_API_KEY ||
    ''
  ).trim();
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    throw new Error('MISSING_GEMINI_API_KEY');
  }
  return new GoogleGenAI({
    apiKey: apiKey.trim(),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'iutirla-suite-api' });
  });

  app.get('/privacy', (_req: Request, res: Response) => {
    res.sendFile(path.resolve(__dirname, 'public', 'privacy.html'));
  });

  app.post('/api/auth/firebase', async (req: Request, res: Response) => {
    try {
      const idToken =
        typeof req.body?.idToken === 'string' ? req.body.idToken.trim() : '';

      if (!idToken) {
        res.status(400).json({ error: 'Token de Firebase faltante.' });
        return;
      }

      const apiKey = getFirebaseWebApiKey();
      if (!apiKey) {
        res.status(503).json({
          error: 'Falta configurar FIREBASE_API_KEY o VITE_FIREBASE_API_KEY en el servidor.',
        });
        return;
      }

      const lookupRes = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken }),
        },
      );

      const lookupData = (await lookupRes.json()) as {
        error?: { message?: string };
        users?: Array<{ email?: string; disabled?: boolean }>;
      };

      if (!lookupRes.ok || !Array.isArray(lookupData.users) || lookupData.users.length === 0) {
        res.status(401).json({
          error: lookupData.error?.message || 'Token de Firebase inválido o expirado.',
        });
        return;
      }

      const user = lookupData.users[0];
      if (user.disabled) {
        res.status(403).json({ error: 'Esta cuenta está deshabilitada.' });
        return;
      }

      const email = typeof user.email === 'string' ? user.email.trim().toLowerCase() : '';
      const roles = email ? resolveRolesForEmail(email) : null;

      if (!roles || roles.length === 0) {
        res.status(403).json({
          error: 'Esta cuenta no tiene un rol institucional autorizado en la Suite.',
        });
        return;
      }

      res.json({
        authenticated: true,
        email,
        expiresAt: Date.now() + 12 * 60 * 60 * 1000,
        roles,
      });
    } catch (err) {
      console.error('[auth/firebase] Error:', err);
      res.status(500).json({ error: 'Error interno al validar la sesión con Firebase.' });
    }
  });

  app.post('/api/auth/login', async (req: Request, res: Response) => {
    try {
      const email =
        typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!email || !password) {
        res.status(400).json({ error: 'Debe ingresar correo y contraseña.' });
        return;
      }

      const adminEmail = (process.env.ADMIN_EMAIL || 'iadmindireccioniutirla@gmail.com')
        .trim()
        .toLowerCase();
      const adminPassword = process.env.ADMIN_PASSWORD || '';

      if (adminPassword && email === adminEmail && password === adminPassword) {
        const roles = resolveRolesForEmail(adminEmail) ?? ['direction'];
        res.json({
          authenticated: true,
          email: adminEmail,
          expiresAt: Date.now() + 12 * 60 * 60 * 1000,
          roles,
        });
        return;
      }

      const apiKey = getFirebaseWebApiKey();
      if (!apiKey) {
        res.status(503).json({
          error: 'Falta configurar FIREBASE_API_KEY o VITE_FIREBASE_API_KEY en el servidor.',
        });
        return;
      }

      const signInRes = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email,
            password,
            returnSecureToken: true,
          }),
        },
      );

      const signInData = (await signInRes.json()) as {
        error?: { message?: string };
        email?: string;
      };

      if (!signInRes.ok) {
        res.status(401).json({ error: 'Correo o contraseña incorrectos.' });
        return;
      }

      const resolvedEmail = (signInData.email || email).trim().toLowerCase();
      const roles = resolveRolesForEmail(resolvedEmail);

      if (!roles || roles.length === 0) {
        res.status(403).json({
          error: 'Esta cuenta no tiene un rol institucional autorizado en la Suite.',
        });
        return;
      }

      res.json({
        authenticated: true,
        email: resolvedEmail,
        expiresAt: Date.now() + 12 * 60 * 60 * 1000,
        roles,
      });
    } catch (err) {
      console.error('[auth/login] Error:', err);
      res.status(500).json({ error: 'Error interno al procesar el inicio de sesión.' });
    }
  });

  app.post('/api/assistant/chat', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as ChatRequestBody;
      const rawMessage = typeof body.message === 'string' ? body.message.trim() : '';

      if (!rawMessage) {
        res.status(400).json({ error: 'Debe ingresar una consulta o instrucción para el asistente.' });
        return;
      }
      if (rawMessage.length > 16000) {
        res.status(400).json({ error: 'El mensaje excede el límite permitido de 16.000 caracteres.' });
        return;
      }

      const rawHistory = Array.isArray(body.history) ? body.history : [];
      const sanitizedHistory: ChatMessageInput[] = rawHistory
        .filter((item): item is ChatMessageInput => {
          if (!item || typeof item !== 'object') return false;
          const candidate = item as Record<string, unknown>;
          return (
            (candidate.role === 'user' || candidate.role === 'model') &&
            typeof candidate.text === 'string' &&
            candidate.text.trim().length > 0
          );
        })
        .slice(-16)
        .map((item) => ({
          role: item.role,
          text: item.text.slice(0, 12000),
        }));

      const workspaceContext =
        typeof body.workspaceContext === 'string' && body.workspaceContext.trim()
          ? body.workspaceContext.trim().slice(0, 2000)
          : '';
      const assistantArea =
        body.assistantArea === 'control_estudios' ? 'control_estudios' : 'direccion';
      const systemInstruction =
        assistantArea === 'control_estudios'
          ? CONTROL_STUDY_SYSTEM_INSTRUCTION
          : SYSTEM_INSTRUCTION;

      const ai = getGeminiClient();

      const contents = [
        ...sanitizedHistory.map((item) => ({
          role: item.role,
          parts: [{ text: item.text }],
        })),
        {
          role: 'user' as const,
          parts: [
            {
              text: workspaceContext
                ? `Contexto operativo actual del sistema:\n${workspaceContext}\n\nSolicitud del usuario:\n${rawMessage}`
                : rawMessage,
            },
          ],
        },
      ];

      const modelsToTry = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'] as const;
      let responseText: string | undefined;
      let primaryError: unknown = null;

      for (const modelName of modelsToTry) {
        try {
          const response = await ai.models.generateContent({
            model: modelName,
            contents,
            config: {
              systemInstruction,
            },
          });
          responseText = response.text?.trim();
          if (responseText) break;
        } catch (err: unknown) {
          if (!primaryError) {
            primaryError = err;
          }
          const errMsg = err instanceof Error ? err.message : String(err);
          const errStatus =
            typeof err === 'object' && err !== null && 'status' in err
              ? Number((err as { status?: unknown }).status)
              : undefined;

          const isAuthError =
            errStatus === 401 ||
            errStatus === 403 ||
            errMsg.includes('API_KEY_INVALID') ||
            errMsg.includes('API key not valid') ||
            errMsg.includes('PERMISSION_DENIED');

          if (isAuthError) {
            throw err;
          }
        }
      }

      if (!responseText) {
        if (primaryError) {
          throw primaryError;
        }
        res.status(502).json({
          error: 'El servicio de Gemini no devolvió contenido textual en esta respuesta.',
        });
        return;
      }

      res.json({ reply: responseText });
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      const errorStatus =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status?: unknown }).status)
          : undefined;

      if (errorMessage === 'MISSING_GEMINI_API_KEY') {
        res.status(503).json({
          error:
            'No se ha configurado GEMINI_API_KEY en el entorno del servidor. Configure la clave en el panel Settings > Secrets para habilitar el Asistente IA.',
        });
        return;
      }

      if (
        errorMessage.includes('API_KEY_INVALID') ||
        errorMessage.includes('API key not valid') ||
        errorMessage.includes('PERMISSION_DENIED') ||
        errorStatus === 403
      ) {
        res.status(403).json({
          error:
            'La clave de Gemini API no es válida o carece de permisos. Verifique o seleccione su clave en el panel Settings > Secrets.',
        });
        return;
      }

      if (errorMessage.includes('RESOURCE_EXHAUSTED') || errorStatus === 429) {
        res.status(429).json({
          error:
            'Se alcanzó temporalmente el límite de solicitudes por minuto de Gemini API. Espere unos segundos antes de presionar Reintentar o seleccione una clave con mayor cuota en Settings > Secrets.',
        });
        return;
      }

      if (errorMessage.includes('UNAVAILABLE') || errorStatus === 503) {
        res.status(503).json({
          error:
            'El servicio de Gemini presenta alta demanda temporal en este momento. Por favor, presione Reintentar en unos segundos.',
        });
        return;
      }

      if (errorMessage.includes('NOT_FOUND') || errorStatus === 404) {
        res.status(404).json({
          error:
            'El modelo de Gemini solicitado no está disponible para esta clave o región.',
        });
        return;
      }

      console.error('[assistant/chat] Error:', errorStatus, errorMessage);
      res.status(500).json({
        error:
          'Ocurrió un error inesperado al comunicarse con el servicio de Gemini. Intente nuevamente en unos instantes.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build no encontrado. Ejecute npm run build primero.');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`IUTIRLA Suite server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
