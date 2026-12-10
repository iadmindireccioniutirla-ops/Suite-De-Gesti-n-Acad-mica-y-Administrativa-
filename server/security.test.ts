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
