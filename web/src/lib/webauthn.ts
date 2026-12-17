import { api } from './api';

/**
 * Minimal WebAuthn browser client (no extra dependency).
 * Converts the server's base64url JSON options to ArrayBuffers for
 * navigator.credentials, and serializes credentials back to JSON.
 */

export function base64UrlToBuffer(input: string): ArrayBuffer {
  const base64 = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer as ArrayBuffer;
}

export function bufferToBase64Url(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function isWebAuthnSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'credentials' in navigator &&
    typeof (window as any).PublicKeyCredential !== 'undefined'
  );
}

function optionsToBufferForm(options: any): any {
  const out = { ...options };
  if (typeof options.challenge === 'string') out.challenge = base64UrlToBuffer(options.challenge);
  if (options.user && typeof options.user.id === 'string') {
    out.user = { ...options.user, id: base64UrlToBuffer(options.user.id) };
  }
  for (const key of ['excludeCredentials', 'allowCredentials'] as const) {
    if (Array.isArray(options[key])) {
      out[key] = options[key].map((c: any) => ({
        ...c,
        id: typeof c.id === 'string' ? base64UrlToBuffer(c.id) : c.id,
      }));
    }
  }
  return out;
}

export function serializeRegistrationCredential(cred: any): any {
  return {
    id: cred.id,
    rawId: bufferToBase64Url(cred.rawId),
    type: cred.type,
    response: {
      clientDataJSON: bufferToBase64Url(cred.response.clientDataJSON),
      attestationObject: bufferToBase64Url(cred.response.attestationObject),
    },
    transports: cred.response.getTransports?.() ?? undefined,
    clientExtensionResults: cred.getClientExtensionResults?.() ?? undefined,
  };
}

export function serializeAuthenticationCredential(cred: any): any {
  return {
    id: cred.id,
    rawId: bufferToBase64Url(cred.rawId),
    type: cred.type,
    response: {
      clientDataJSON: bufferToBase64Url(cred.response.clientDataJSON),
      authenticatorData: bufferToBase64Url(cred.response.authenticatorData),
      signature: bufferToBase64Url(cred.response.signature),
      userHandle: cred.response.userHandle
        ? bufferToBase64Url(cred.response.userHandle)
        : undefined,
    },
    clientExtensionResults: cred.getClientExtensionResults?.() ?? undefined,
  };
}

/** Full registration ceremony against our API. Throws on cancel/failure. */
export async function registerPasskey(name?: string): Promise<void> {
  if (!isWebAuthnSupported()) throw new Error('Passkeys are not supported in this browser.');
  const { options } = await api.post<{ options: any }>('/auth/passkeys/register/options');
  const credential = (await navigator.credentials.create({
    publicKey: optionsToBufferForm(options),
  } as any)) as any;
  if (!credential) throw new Error('Passkey registration was cancelled.');
  await api.post('/auth/passkeys/register/verify', {
    name: name || undefined,
    credential: serializeRegistrationCredential(credential),
  });
}

/** Full authentication ceremony. Returns the verify-endpoint response. */
export async function loginPasskey(email: string): Promise<any> {
  if (!isWebAuthnSupported()) throw new Error('Passkeys are not supported in this browser.');
  const { options } = await api.post<{ options: any }>('/auth/passkeys/login/options', { email });
  const credential = (await navigator.credentials.get({
    publicKey: optionsToBufferForm(options),
  } as any)) as any;
  if (!credential) throw new Error('Passkey sign-in was cancelled.');
  return api.post('/auth/passkeys/login/verify', {
    email,
    credential: serializeAuthenticationCredential(credential),
  });
}
