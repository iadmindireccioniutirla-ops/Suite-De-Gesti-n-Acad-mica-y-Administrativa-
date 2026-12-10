export type AssistantProvider = 'gemini' | 'cloudflare';

export interface AssistantChatMessage {
  role: 'user' | 'model';
  text: string;
}

export const DEFAULT_CLOUDFLARE_MODEL = '@cf/meta/llama-3.1-8b-instruct';

export function getAssistantProvider(value = process.env.AI_PROVIDER): AssistantProvider {
  const provider = value?.trim().toLowerCase() || 'gemini';
  if (provider !== 'gemini' && provider !== 'cloudflare') {
    throw new Error('INVALID_ASSISTANT_PROVIDER');
  }
  return provider;
}

export function getCloudflareCredentials(
  env: NodeJS.ProcessEnv = process.env,
): { accountId: string; apiToken: string } {
  const accountId = env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const apiToken = env.CLOUDFLARE_API_TOKEN?.trim();
  if (!accountId) throw new Error('MISSING_CLOUDFLARE_ACCOUNT_ID');
  if (!apiToken) throw new Error('MISSING_CLOUDFLARE_API_TOKEN');
  return { accountId, apiToken };
}

export async function generateWithCloudflare(
  accountId: string,
  apiToken: string,
  systemInstruction: string,
  history: AssistantChatMessage[],
  currentRequest: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<string | undefined> {
  const model = env.CLOUDFLARE_MODEL?.trim() || DEFAULT_CLOUDFLARE_MODEL;
  const response = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${model}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messages: [
          { role: 'system', content: systemInstruction },
          ...history.map((item) => ({
            role: item.role === 'user' ? 'user' : 'assistant',
            content: item.text,
          })),
          { role: 'user', content: currentRequest },
        ],
        max_tokens: 1024,
      }),
    },
  );

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw Object.assign(
      new Error(`Cloudflare Workers AI returned an invalid response (${response.status}).`),
      { status: response.status },
    );
  }
  if (!response.ok) {
    throw Object.assign(
      new Error(`Cloudflare Workers AI request failed (${response.status}).`),
      { status: response.status },
    );
  }
  if (!payload || typeof payload !== 'object' || !('result' in payload)) {
    throw new Error('Cloudflare Workers AI returned an unexpected response shape.');
  }
  const result = payload.result;
  if (!result || typeof result !== 'object' || !('response' in result)) return undefined;
  return typeof result.response === 'string' ? result.response.trim() : undefined;
}
