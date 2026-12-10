import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  createMailAuthorizationUrl,
  isAuthorizedForMailWorkspace,
  parseMailWorkspace,
} from './institutionalMail';
import { signPayload, verifySignedPayload } from './security';
import {
  parseAssistantArea,
  resolveAssistantAreaForRoles,
} from './assistantArea';
import {
  parseControlRecordStatus,
  parseNewControlStudyRecord,
  requiresInstitutionInvoice,
} from './controlStudies';
import { parseSharedSecretariatWorkspace } from './secretariatWorkspace';
import {
  generateWithCloudflare,
  getAssistantProvider,
  getCloudflareCredentials,
} from './assistantProvider';

describe('signed application state', () => {
  it('accepts a payload with its original signature', () => {
    const token = signPayload({ email: 'area@example.org', exp: 123 }, 'a'.repeat(32));

    assert.deepEqual(
      verifySignedPayload(token, 'a'.repeat(32)),
      { email: 'area@example.org', exp: 123 },
    );
  });

  it('rejects altered or malformed tokens', () => {
    const token = signPayload({ email: 'area@example.org' }, 'a'.repeat(32));

    assert.equal(verifySignedPayload(`${token}x`, 'a'.repeat(32)), null);
    assert.equal(verifySignedPayload('not-a-token', 'a'.repeat(32)), null);
  });
});

describe('mail workspace authorization', () => {
  it('accepts only known workspace values', () => {
    assert.equal(parseMailWorkspace('control-studies'), 'control-studies');
    assert.equal(parseMailWorkspace('admin'), null);
  });

  it('does not let one area use another area mailbox', () => {
    assert.equal(
      isAuthorizedForMailWorkspace('staff@example.org', 'control-studies', ['control-studies']),
      true,
    );
    assert.equal(
      isAuthorizedForMailWorkspace('staff@example.org', 'secretariat', ['control-studies']),
      false,
    );
  });
});

describe('assistant workspace resolution', () => {
  it('accepts only supported assistant areas', () => {
    assert.equal(parseAssistantArea('direccion'), 'direccion');
    assert.equal(parseAssistantArea('coordinacion'), 'coordinacion');
    assert.equal(parseAssistantArea('secretaria'), 'secretaria');
    assert.equal(parseAssistantArea('control_estudios'), 'control_estudios');
    assert.equal(parseAssistantArea('admin'), null);
  });

  it('derives the assistant area from the authenticated role', () => {
    assert.equal(resolveAssistantAreaForRoles(['control-studies']), 'control_estudios');
    assert.equal(resolveAssistantAreaForRoles(['secretariat']), 'secretaria');
    assert.equal(resolveAssistantAreaForRoles(['coordination']), 'coordinacion');
    assert.equal(resolveAssistantAreaForRoles(['direction']), 'direccion');
  });
});

describe('Control de Estudios record validation', () => {
  it('accepts a complete attendance record and rejects invalid dates', () => {
    const valid = parseNewControlStudyRecord({
      kind: 'attendance',
      teacherName: 'Docente de prueba',
      idNumber: 'V-12345678',
      date: '2026-11-20',
      subject: 'Matemática II',
      timeBlock: '07:30-08:15',
      checkInTime: '07:30',
      classroom: 'Aula 2',
      status: 'presente',
    });
    const invalid = parseNewControlStudyRecord({
      kind: 'attendance',
      teacherName: 'Docente de prueba',
      idNumber: 'V-12345678',
      date: '2026-02-30',
      subject: 'Matemática II',
      timeBlock: '07:30-08:15',
      checkInTime: '07:30',
      classroom: 'Aula 2',
      status: 'presente',
    });

    assert.ok('record' in valid);
    assert.equal('error' in invalid, true);
  });

  it('requires an institutional invoice only for verified payment reports and validates statuses', () => {
    assert.equal(parseControlRecordStatus('permission', 'Aprobado'), 'Aprobado');
    assert.equal(parseControlRecordStatus('permission', 'aprobado'), null);
    assert.equal(parseControlRecordStatus('payment', 'verificado'), 'verificado');
    assert.equal(requiresInstitutionInvoice('payment', 'verificado'), true);
    assert.equal(requiresInstitutionInvoice('payment', 'en_revision'), false);

    const invalidPayment = parseNewControlStudyRecord({
      kind: 'payment',
      studentName: 'Estudiante de prueba',
      idNumber: 'V-12345678',
      referenceNumber: 'REF-001',
      bankName: 'Banco de prueba',
      amount: 10,
      currency: 'VES',
      concept: 'Pago de prueba',
      paymentDate: '2026-11-20',
    });
    assert.ok('record' in invalidPayment);
    if ('record' in invalidPayment) {
      assert.equal(invalidPayment.record.status, 'en_revision');
    }
  });
});

describe('Secretaría shared workspace validation', () => {
  it('accepts the shared document and rejects unsupported notice priorities', () => {
    const validWorkspace = {
      documentDraft: {
        docType: 'Memorando',
        correlative: '',
        cityAndDate: 'Puerto Ordaz, [FECHA]',
        senderOffice: '',
        recipient: '',
        subject: '',
        body: '',
        signerName: '',
        signerRole: '',
        isConfidential: false,
      },
      milestones: [],
      notices: [],
    };
    const invalidWorkspace = {
      ...validWorkspace,
      notices: [{
        id: 'notice-1',
        title: 'Aviso de prueba',
        audience: 'Docentes',
        dateLabel: '20/11/2026',
        summary: 'Aviso de prueba.',
        priority: 'Urgent',
      }],
    };

    assert.ok('workspace' in parseSharedSecretariatWorkspace(validWorkspace));
    assert.ok('error' in parseSharedSecretariatWorkspace(invalidWorkspace));
  });
});

describe('Cloudflare Workers AI provider', () => {
  it('selects the configured provider and requires Cloudflare credentials', () => {
    assert.equal(getAssistantProvider(' cloudflare '), 'cloudflare');
    assert.equal(getAssistantProvider('gemini'), 'gemini');
    assert.throws(() => getAssistantProvider('unsupported'), /INVALID_ASSISTANT_PROVIDER/);
    assert.deepEqual(
      getCloudflareCredentials({
        CLOUDFLARE_ACCOUNT_ID: ' account-id ',
        CLOUDFLARE_API_TOKEN: ' token ',
      }),
      { accountId: 'account-id', apiToken: 'token' },
    );
    assert.throws(() => getCloudflareCredentials({}), /MISSING_CLOUDFLARE_ACCOUNT_ID/);
  });

  it('sends the area instruction and sanitized chat history to Workers AI', async () => {
    const previousFetch = globalThis.fetch;
    let requestUrl = '';
    let requestInit: RequestInit | undefined;
    globalThis.fetch = async (input, init) => {
      requestUrl = String(input);
      requestInit = init;
      return new Response(JSON.stringify({ result: { response: '  Respuesta de prueba  ' } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    try {
      const reply = await generateWithCloudflare(
        'account/segment',
        'test-token',
        'Instrucción de Control de Estudios',
        [{ role: 'model', text: 'Respuesta anterior' }],
        'Consulta actual',
        {},
      );
      const requestBody = JSON.parse(String(requestInit?.body)) as {
        messages: Array<{ role: string; content: string }>;
      };

      assert.equal(reply, 'Respuesta de prueba');
      assert.equal(
        requestUrl,
        'https://api.cloudflare.com/client/v4/accounts/account%2Fsegment/ai/run/@cf/meta/llama-3.1-8b-instruct',
      );
      assert.equal(new Headers(requestInit?.headers).get('Authorization'), 'Bearer test-token');
      assert.deepEqual(requestBody.messages, [
        { role: 'system', content: 'Instrucción de Control de Estudios' },
        { role: 'assistant', content: 'Respuesta anterior' },
        { role: 'user', content: 'Consulta actual' },
      ]);
    } finally {
      globalThis.fetch = previousFetch;
    }
  });
});

describe('Gmail OAuth permissions', () => {
  it('requests send permission without mailbox-reading scopes', () => {
    const previous = {
      clientId: process.env.GMAIL_OAUTH_CLIENT_ID,
      clientSecret: process.env.GMAIL_OAUTH_CLIENT_SECRET,
      redirectUri: process.env.GMAIL_OAUTH_REDIRECT_URI,
      sessionSecret: process.env.AUTH_SESSION_SECRET,
    };
    process.env.GMAIL_OAUTH_CLIENT_ID = 'test-client-id';
    process.env.GMAIL_OAUTH_CLIENT_SECRET = 'test-client-secret';
    process.env.GMAIL_OAUTH_REDIRECT_URI =
      'https://suite.example.org/api/mail/oauth/callback';
    process.env.AUTH_SESSION_SECRET = 'a'.repeat(32);

    try {
      const url = new URL(createMailAuthorizationUrl('control-studies', 'staff@example.org'));
      const scopes = url.searchParams.get('scope')?.split(' ') ?? [];
      assert.deepEqual(scopes, [
        'openid',
        'email',
        'https://www.googleapis.com/auth/gmail.send',
      ]);
      assert.equal(scopes.includes('https://www.googleapis.com/auth/gmail.readonly'), false);
    } finally {
      if (previous.clientId === undefined) delete process.env.GMAIL_OAUTH_CLIENT_ID;
      else process.env.GMAIL_OAUTH_CLIENT_ID = previous.clientId;
      if (previous.clientSecret === undefined) delete process.env.GMAIL_OAUTH_CLIENT_SECRET;
      else process.env.GMAIL_OAUTH_CLIENT_SECRET = previous.clientSecret;
      if (previous.redirectUri === undefined) delete process.env.GMAIL_OAUTH_REDIRECT_URI;
      else process.env.GMAIL_OAUTH_REDIRECT_URI = previous.redirectUri;
      if (previous.sessionSecret === undefined) delete process.env.AUTH_SESSION_SECRET;
      else process.env.AUTH_SESSION_SECRET = previous.sessionSecret;
    }
  });
});
