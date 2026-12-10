export const ASSISTANT_AREAS = [
  'direccion',
  'coordinacion',
  'control_estudios',
  'secretaria',
] as const;

export type AssistantArea = (typeof ASSISTANT_AREAS)[number];

export function parseAssistantArea(value: unknown): AssistantArea | null {
  return ASSISTANT_AREAS.find((area) => area === value) ?? null;
}

export function resolveAssistantAreaForRoles(roles: readonly string[]): AssistantArea {
  if (roles.includes('control-studies')) return 'control_estudios';
  if (roles.includes('secretariat')) return 'secretaria';
  if (roles.includes('coordination')) return 'coordinacion';
  return 'direccion';
}
