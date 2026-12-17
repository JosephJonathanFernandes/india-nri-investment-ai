import { describe, it, expect } from 'vitest';
import {
  base64UrlToBuffer,
  bufferToBase64Url,
  serializeRegistrationCredential,
  serializeAuthenticationCredential,
} from './webauthn';

describe('webauthn client helpers', () => {
  it('round-trips base64url encoding', () => {
    const bytes = new Uint8Array([0, 1, 2, 250, 251, 252, 253, 254, 255]);
    const encoded = bufferToBase64Url(bytes);
    expect(encoded).not.toContain('+');
    expect(encoded).not.toContain('/');
    expect(encoded).not.toContain('=');
    expect(new Uint8Array(base64UrlToBuffer(encoded))).toEqual(bytes);
  });

  it('serializes registration credentials to JSON-safe fields', () => {
    const fake = {
      id: 'cred-1',
      rawId: new Uint8Array([1, 2, 3]).buffer,
      type: 'public-key',
      response: {
        clientDataJSON: new Uint8Array([4, 5]).buffer,
        attestationObject: new Uint8Array([6]).buffer,
        getTransports: () => ['internal'],
      },
      getClientExtensionResults: () => ({}),
    } as any;
    const json = serializeRegistrationCredential(fake);
    expect(json.id).toBe('cred-1');
    expect(json.response.clientDataJSON).toBe(bufferToBase64Url(new Uint8Array([4, 5]).buffer));
    expect(json.transports).toEqual(['internal']);
    expect(() => JSON.stringify(json)).not.toThrow();
  });

  it('serializes authentication credentials incl. userHandle', () => {
    const fake = {
      id: 'cred-2',
      rawId: new Uint8Array([9]).buffer,
      type: 'public-key',
      response: {
        clientDataJSON: new Uint8Array([1]).buffer,
        authenticatorData: new Uint8Array([2]).buffer,
        signature: new Uint8Array([3]).buffer,
        userHandle: new Uint8Array([7, 7]).buffer,
      },
      getClientExtensionResults: () => ({}),
    } as any;
    const json = serializeAuthenticationCredential(fake);
    expect(json.response.signature).toBe(bufferToBase64Url(new Uint8Array([3]).buffer));
    expect(json.response.userHandle).toBe(bufferToBase64Url(new Uint8Array([7, 7]).buffer));
  });
});
