import { useState } from 'react';
import type { FormEvent } from 'react';
import { AlertCircle, Eye, EyeOff, LoaderCircle, LockKeyhole, Mail } from 'lucide-react';
import {
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { InstitutionalLogo } from './InstitutionalMedia';
import { firebaseAuth } from '../firebaseAuth';
import type { WorkspaceRole } from '../types/academic';

const INSTITUTIONAL_EMAIL = 'iadmindireccioniutirla@gmail.com';

interface LoginScreenProps {
  initialError?: string | null;
  onAuthenticated: (email: string, expiresAt: number, roles: WorkspaceRole[]) => void;
}

interface LoginResponse {
  authenticated: true;
  email: string;
  expiresAt: number;
  roles: WorkspaceRole[];
}

class LoginApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const VALID_WORKSPACE_ROLES = new Set<string>([
  'direction',
  'coordination',
  'control-studies',
  'secretariat',
]);

function isAuthenticatedLoginResponse(value: unknown): value is LoginResponse {
  if (typeof value !== 'object' || value === null) return false;
  const response = value as Record<string, unknown>;
  return (
    response.authenticated === true &&
    typeof response.email === 'string' &&
    typeof response.expiresAt === 'number' &&
    Array.isArray(response.roles) &&
    response.roles.length > 0 &&
    response.roles.every((role) => typeof role === 'string' && VALID_WORKSPACE_ROLES.has(role))
  );
}

function responseError(value: unknown): string | null {
  if (typeof value !== 'object' || value === null || !('error' in value)) return null;
  return typeof value.error === 'string' ? value.error : null;
}

async function exchangeFirebaseIdToken(idToken: string): Promise<LoginResponse> {
  const response = await fetch('/api/auth/firebase', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    cache: 'no-store',
    body: JSON.stringify({ idToken }),
  });
  const data: unknown = await response.json();
  if (!response.ok || !isAuthenticatedLoginResponse(data)) {
    throw new Error(responseError(data) || 'Esta cuenta no tiene acceso autorizado a la suite.');
  }
  return data;
}

async function loginWithServerPassword(email: string, password: string): Promise<LoginResponse> {
  const response = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    cache: 'no-store',
    body: JSON.stringify({ email, password }),
  });
  const data: unknown = await response.json();
  if (!response.ok || !isAuthenticatedLoginResponse(data)) {
    throw new LoginApiError(
      response.status,
      responseError(data) || 'No se pudo iniciar sesión. Intente nuevamente.',
    );
  }
  return data;
}

function firebaseLoginError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error &&
    typeof error.code === 'string'
      ? error.code
      : '';
  if (
    [
      'auth/invalid-credential',
      'auth/invalid-login-credentials',
      'auth/user-not-found',
      'auth/wrong-password',
    ].includes(code)
  ) {
    return 'Correo o contraseña incorrectos.';
  }
  if (code === 'auth/invalid-email') return 'Ingrese un correo válido.';
  if (code === 'auth/missing-password') return 'Ingrese su contraseña.';
  if (code === 'auth/operation-not-allowed') {
    return 'El acceso con correo y contraseña no está habilitado en Firebase.';
  }
  if (code === 'auth/network-request-failed') {
    return 'No se pudo conectar con Firebase. Verifique la conexión e intente nuevamente.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Se bloquearon temporalmente los intentos. Espere e intente nuevamente.';
  }
  if (code === 'auth/user-disabled') {
    return 'Esta cuenta está deshabilitada. Contacte a Dirección.';
  }
  if (error instanceof TypeError) {
    return 'No se pudo conectar con el servidor. Verifique la conexión e intente nuevamente.';
  }
  return error instanceof Error
    ? error.message
    : 'No se pudo completar el inicio de sesión.';
}

function passwordResetError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error &&
    typeof error.code === 'string'
      ? error.code
      : '';
  if (code === 'auth/invalid-email') return 'Ingrese un correo válido.';
  if (code === 'auth/too-many-requests') {
    return 'Se limitaron temporalmente las solicitudes. Espere e intente nuevamente.';
  }
  if (code === 'auth/network-request-failed') {
    return 'No se pudo conectar con Firebase. Verifique la conexión e intente nuevamente.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'La recuperación por correo no está habilitada en Firebase.';
  }
  return 'No se pudo enviar el enlace. Verifique la configuración de Firebase e intente nuevamente.';
}

export function LoginScreen({ initialError, onAuthenticated }: LoginScreenProps) {
  const [email, setEmail] = useState(INSTITUTIONAL_EMAIL);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleSubmitting, setIsGoogleSubmitting] = useState(false);
  const [isResettingPassword, setIsResettingPassword] = useState(false);

  const handlePasswordReset = async () => {
    setError(null);
    setResetMessage(null);
    if (!email.trim()) {
      setError('Ingrese su correo institucional para recibir el enlace de recuperación.');
      return;
    }
    if (!firebaseAuth) {
      setError('La recuperación de contraseña requiere que Firebase esté configurado.');
      return;
    }

    setIsResettingPassword(true);
    try {
      await sendPasswordResetEmail(firebaseAuth, email.trim());
      setResetMessage(
        'Si el correo corresponde a una cuenta registrada, recibirás un enlace para crear una contraseña nueva. Revisa también la carpeta de correo no deseado.',
      );
    } catch (resetError: unknown) {
      const code =
        typeof resetError === 'object' && resetError !== null && 'code' in resetError &&
        typeof resetError.code === 'string'
          ? resetError.code
          : '';
      if (code === 'auth/user-not-found') {
        setResetMessage(
          'Si el correo corresponde a una cuenta registrada, recibirás un enlace para crear una contraseña nueva. Revisa también la carpeta de correo no deseado.',
        );
      } else {
        setError(passwordResetError(resetError));
      }
    } finally {
      setIsResettingPassword(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setResetMessage(null);
    setIsSubmitting(true);

    let firebaseSessionEstablished = false;
    try {
      if (firebaseAuth) {
        const credential = await signInWithEmailAndPassword(
          firebaseAuth,
          email.trim(),
          password,
        );
        firebaseSessionEstablished = true;
        if (!credential.user.emailVerified) {
          await sendEmailVerification(credential.user);
          await signOut(firebaseAuth);
          firebaseSessionEstablished = false;
          throw new Error(
            'Se envió un enlace de verificación. Confirme su correo y vuelva a iniciar sesión.',
          );
        }
        const data = await exchangeFirebaseIdToken(await credential.user.getIdToken());
        setPassword('');
        onAuthenticated(data.email, data.expiresAt, data.roles);
        return;
      }

      const data = await loginWithServerPassword(email, password);
      setPassword('');
      onAuthenticated(data.email, data.expiresAt, data.roles);
    } catch (loginError: unknown) {
      if (firebaseSessionEstablished && firebaseAuth) {
        try {
          await signOut(firebaseAuth);
        } catch {
          setError(
            'No se pudo completar el acceso ni cerrar la sesión local de Firebase. Cierre esta ventana antes de volver a intentarlo.',
          );
          return;
        }
      }

      if (firebaseAuth && email.trim().toLowerCase() === INSTITUTIONAL_EMAIL) {
        try {
          const data = await loginWithServerPassword(email, password);
          setPassword('');
          onAuthenticated(data.email, data.expiresAt, data.roles);
          return;
        } catch (fallbackError: unknown) {
          setError(
            fallbackError instanceof LoginApiError &&
              (fallbackError.status === 429 || fallbackError.status === 503)
              ? fallbackError.message
              : fallbackError instanceof TypeError
                ? firebaseLoginError(fallbackError)
                : firebaseLoginError(loginError),
          );
          return;
        }
      }

      setError(
        loginError instanceof LoginApiError
          ? loginError.message
          : firebaseAuth
            ? firebaseLoginError(loginError)
            : 'No se pudo conectar con el servidor. Verifique la conexión e intente nuevamente.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (!firebaseAuth) {
      setError('El acceso Google aún no está configurado. Use el acceso institucional disponible.');
      return;
    }

    setError(null);
    setIsGoogleSubmitting(true);
    let googleSessionEstablished = false;
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const credential = await signInWithPopup(firebaseAuth, provider);
      googleSessionEstablished = true;
      const idToken = await credential.user.getIdToken();
      const data = await exchangeFirebaseIdToken(idToken);

      onAuthenticated(data.email, data.expiresAt, data.roles);
    } catch (loginError: unknown) {
      if (googleSessionEstablished) {
        try {
          await signOut(firebaseAuth);
        } catch {
          setError(
            'No se pudo completar el acceso ni cerrar la sesión local de Google. Cierre esta ventana antes de volver a intentarlo.',
          );
          return;
        }
      }
      setError(
        loginError instanceof Error
          ? firebaseLoginError(loginError)
          : 'No se pudo completar el acceso con Google.',
      );
    } finally {
      setIsGoogleSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#450a0a] via-[#8B0000] to-[#7f1d1d] px-4 py-10">
      <section className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-900/5">
        <div className="bg-[#8B0000] px-8 py-8 text-center text-white">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-white p-2">
            <InstitutionalLogo className="h-12 w-12" />
          </div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/75">
            IUTIRLA · Extensión Puerto Ordaz
          </p>
          <h1 className="mt-2 text-2xl font-bold">Acceso institucional</h1>
          <p className="mt-2 text-sm text-white/80">Suite de Gestión Académica y Administrativa</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 px-6 py-7 sm:px-8">
          <button
            type="button"
            onClick={() => void handleGoogleLogin()}
            disabled={!firebaseAuth || isSubmitting || isGoogleSubmitting || isResettingPassword}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isGoogleSubmitting ? (
              <>
                <LoaderCircle className="h-4 w-4 animate-spin" />
                Verificando cuenta Google...
              </>
            ) : (
              'Continuar con Google'
            )}
          </button>
          {!firebaseAuth && (
            <p className="-mt-3 text-center text-xs text-slate-500">
              El inicio con Google se habilitará al configurar Firebase en Render.
            </p>
          )}
          <div className="flex items-center gap-3 text-xs text-slate-400">
            <span className="h-px flex-1 bg-slate-200" />
            <span>o usa correo y contraseña</span>
            <span className="h-px flex-1 bg-slate-200" />
          </div>
          <div>
            <label htmlFor="login-email" className="mb-1.5 block text-sm font-medium text-slate-700">
              Correo institucional
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="login-email"
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setResetMessage(null);
                }}
                className="w-full rounded-lg border border-slate-300 py-2.5 pl-10 pr-3 text-sm text-slate-900 outline-none transition focus:border-[#8B0000] focus:ring-2 focus:ring-[#8B0000]/15"
              />
            </div>
          </div>

          <div>
            <label htmlFor="login-password" className="mb-1.5 block text-sm font-medium text-slate-700">
              Contraseña
            </label>
            <div className="relative">
              <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="w-full rounded-lg border border-slate-300 py-2.5 pl-10 pr-11 text-sm text-slate-900 outline-none transition focus:border-[#8B0000] focus:ring-2 focus:ring-[#8B0000]/15"
              />
              <button
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                aria-pressed={showPassword}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#8B0000]/30 rounded"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="-mt-3 text-right">
            <button
              type="button"
              onClick={() => void handlePasswordReset()}
              disabled={!firebaseAuth || isSubmitting || isGoogleSubmitting || isResettingPassword}
              className="text-xs font-medium text-[#8B0000] underline-offset-2 hover:underline disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isResettingPassword ? 'Enviando enlace...' : '¿Olvidaste tu contraseña?'}
            </button>
          </div>

          {resetMessage && (
            <p
              role="status"
              className="rounded-lg border border-green-200 bg-green-50 px-3 py-2.5 text-sm leading-relaxed text-green-800"
            >
              {resetMessage}
            </p>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm leading-relaxed text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting || isGoogleSubmitting || isResettingPassword || !email.trim() || !password}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#8B0000] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#6E0000] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <LoaderCircle className="h-4 w-4 animate-spin" />
                Verificando acceso...
              </>
            ) : (
              'Iniciar sesión'
            )}
          </button>
          <p className="text-center text-xs text-slate-500">
            La sesión se cerrará automáticamente después de 12 horas.
          </p>
        </form>
      </section>
    </main>
  );
}
