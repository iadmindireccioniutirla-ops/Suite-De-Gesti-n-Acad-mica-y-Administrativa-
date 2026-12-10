const ROLE_BY_EMAIL: Record<string, Array<'direction' | 'coordination' | 'control-studies' | 'secretariat'>> = {
    'iadmindireccioniutirla@gmail.com': ['direction'],
    'iacontroldestudioiutirla@gmail.com': ['control-studies'],
    'iasecretariaiutirla@gmail.com': ['secretariat'],
  };

  function resolveRolesForEmail(email: string) {
    const normalized = email.trim().toLowerCase();
    const extraControlEmail = process.env.CONTROL_STUDY_EMAIL?.trim().toLowerCase();
    if (extraControlEmail && normalized === extraControlEmail) {
      return ['control-studies' as const];
    }
    const extraAdminEmail = process.env.ADMIN_DIRECTION_EMAIL?.trim().toLowerCase();
    if (extraAdminEmail && normalized === extraAdminEmail) {
      return ['direction' as const];
    }
    return ROLE_BY_EMAIL[normalized] ?? null;
  }

  app.post('/api/auth/firebase', async (req: Request, res: Response) => {
    try {
      const idToken =
        typeof req.body?.idToken === 'string' ? req.body.idToken.trim() : '';

      if (!idToken) {
        res.status(400).json({ error: 'Token de Firebase faltante.' });
        return;
      }

      const apiKey = (
        process.env.FIREBASE_API_KEY ||
        process.env.VITE_FIREBASE_API_KEY ||
        ''
      ).trim();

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

      const expiresAt = Date.now() + 12 * 60 * 60 * 1000;
      res.json({
        authenticated: true,
        email,
        expiresAt,
        roles,
      });
    } catch (err) {
      console.error('[auth/firebase] Error:', err);
      res.status(500).json({ error: 'Error interno al validar la sesión con Firebase.' });
    }
  });

  app.post('/api/auth/login', async (req: Request, res: Response) => {
    try {
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!email || !password) {
        res.status(400).json({ error: 'Debe ingresar correo y contraseña.' });
        return;
      }

      const apiKey = (
        process.env.FIREBASE_API_KEY ||
        process.env.VITE_FIREBASE_API_KEY ||
        ''
      ).trim();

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

      const expiresAt = Date.now() + 12 * 60 * 60 * 1000;
      res.json({
        authenticated: true,
        email: resolvedEmail,
        expiresAt,
        roles,
      });
    } catch (err) {
      console.error('[auth/login] Error:', err);
      res.status(500).json({ error: 'Error interno al procesar el inicio de sesión.' });
    }
  });
