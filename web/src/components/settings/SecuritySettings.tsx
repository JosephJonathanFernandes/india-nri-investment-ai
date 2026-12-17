import React, { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ShieldCheck, ShieldAlert, MonitorSmartphone, Trash2, Copy, Check, Fingerprint } from 'lucide-react';
import { registerPasskey, isWebAuthnSupported } from '@/lib/webauthn';

interface SessionInfo {
  id: string;
  userAgent?: string | null;
  ip?: string | null;
  createdAt: string;
  lastSeenAt: string;
  isCurrent: boolean;
}

/**
 * Account security: TOTP authenticator enrollment and active-session management.
 */
export function SecuritySettings() {
  const [enabled, setEnabled] = useState(false);
  const [pending, setPending] = useState(false);
  const [recoveryRemaining, setRecoveryRemaining] = useState(0);
  const [setup, setSetup] = useState<{ secret: string; otpauthUrl: string; recoveryCodes: string[] } | null>(null);
  const [code, setCode] = useState('');
  const [disablePassword, setDisablePassword] = useState('');
  const [disableFactor, setDisableFactor] = useState('');
  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [passkeys, setPasskeys] = useState<any[]>([]);
  const [passkeyName, setPasskeyName] = useState('');
  const passkeySupported = isWebAuthnSupported();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    try {
      const [status, sess, pks] = await Promise.all([
        api.get<{ enabled: boolean; pendingSetup: boolean; recoveryCodesRemaining: number }>('/auth/mfa/status'),
        api.get<{ sessions: SessionInfo[] }>('/auth/sessions'),
        api.get<{ credentials: any[] }>('/auth/passkeys'),
      ]);
      setEnabled(status.enabled);
      setPending(status.pendingSetup);
      setRecoveryRemaining(status.recoveryCodesRemaining);
      setSessions(sess.sessions ?? []);
      setPasskeys(pks.credentials ?? []);
    } catch {
      // Settings page still usable without security panel data.
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const fail = (err: any, fallback: string) => setError(err?.message || fallback);

  const addPasskey = async () => {
    setError(null); setBusy(true);
    try {
      await registerPasskey(passkeyName.trim() || undefined);
      setPasskeyName('');
      setMessage('Passkey added. You can now sign in with your fingerprint or face on this device.');
      await load();
    } catch (err: any) { fail(err, 'Passkey registration failed or was cancelled.'); }
    finally { setBusy(false); }
  };

  const deletePasskey = async (id: string) => {
    try {
      await api.del(`/auth/passkeys/${id}`);
      setPasskeys((prev) => prev.filter((p) => p.id !== id));
    } catch (err: any) { fail(err, 'Could not delete passkey.'); }
  };

  const startSetup = async () => {
    setError(null); setMessage(null); setBusy(true);
    try {
      const res: any = await api.post('/auth/mfa/setup');
      setSetup(res);
      setCopied(false);
    } catch (err: any) { fail(err, 'Could not start MFA setup.'); }
    finally { setBusy(false); }
  };

  const confirmEnable = async () => {
    setError(null); setBusy(true);
    try {
      await api.post('/auth/mfa/enable', { code: code.trim() });
      setSetup(null); setCode('');
      setMessage('Authenticator enabled. You will be asked for a code after your password.');
      await load();
    } catch (err: any) { fail(err, 'Invalid code.'); }
    finally { setBusy(false); }
  };

  const disable = async () => {
    setError(null); setBusy(true);
    try {
      await api.post('/auth/mfa/disable', {
        password: disablePassword,
        ...(disableFactor.includes('-') ? { recoveryCode: disableFactor.trim() } : { code: disableFactor.trim() }),
      });
      setDisablePassword(''); setDisableFactor('');
      setMessage('Authenticator disabled. Other sessions were revoked.');
      await load();
    } catch (err: any) { fail(err, 'Could not disable MFA.'); }
    finally { setBusy(false); }
  };

  const revokeSession = async (id: string) => {
    try {
      await api.del(`/auth/sessions/${id}`);
      await load();
    } catch (err: any) { fail(err, 'Could not revoke session.'); }
  };

  const revokeOthers = async () => {
    try {
      const res: any = await api.post('/auth/sessions/revoke-all');
      setMessage(`Revoked ${res.revokedCount ?? 0} other session(s).`);
      await load();
    } catch (err: any) { fail(err, 'Could not revoke sessions.'); }
  };

  const copyRecovery = async () => {
    if (!setup) return;
    try {
      await navigator.clipboard.writeText(setup.recoveryCodes.join('\n'));
      setCopied(true);
    } catch { /* clipboard unavailable */ }
  };

  return (
    <Card className="mt-8">
      <CardHeader className="p-5 pb-3">
        <CardTitle className="flex items-center gap-2">
          {enabled ? <ShieldCheck className="w-5 h-5 text-emerald-600" /> : <ShieldAlert className="w-5 h-5 text-amber-500" />}
          Account security
        </CardTitle>
        <CardDescription>
          Add an authenticator app (TOTP) on top of your password, and review sessions signed in to your account.
        </CardDescription>
      </CardHeader>
      <CardContent className="p-5 pt-0 space-y-6">
        {message && <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50 dark:bg-emerald-900/20 text-sm text-emerald-800 dark:text-emerald-300">{message}</div>}
        {error && <div className="p-3 rounded-xl border border-red-200 bg-red-50 dark:bg-red-900/20 text-sm text-red-700 dark:text-red-300">{error}</div>}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-navy-900 dark:text-white">Authenticator app (MFA)</p>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {enabled
                ? `Enabled · ${recoveryRemaining} recovery code(s) remaining`
                : pending
                  ? 'Setup started but not confirmed yet.'
                  : 'Not enabled. Recommended for accounts holding portfolio data.'}
            </p>
          </div>
          <Badge variant={enabled ? 'eligible' : 'insufficient'}>{enabled ? 'Enabled' : 'Disabled'}</Badge>
        </div>

        {!enabled && !setup && (
          <Button variant="emerald" onClick={startSetup} disabled={busy}>
            {busy ? 'Preparing…' : pending ? 'Restart setup' : 'Set up authenticator'}
          </Button>
        )}

        {setup && !enabled && (
          <div className="space-y-3 rounded-xl border border-gray-200 dark:border-white/10 p-4">
            <p className="text-sm text-gray-600 dark:text-gray-300">
              Add this secret (or scan the otpauth URI with your app), then confirm with a 6-digit code:
            </p>
            <div className="font-mono text-xs break-all bg-gray-50 dark:bg-white/5 rounded-lg p-3">{setup.secret}</div>
            <div className="font-mono text-[11px] break-all text-gray-500">{setup.otpauthUrl}</div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <p className="text-xs font-medium text-gray-500">Recovery codes — save these now, shown once:</p>
                <button type="button" onClick={copyRecovery} className="text-xs text-emerald-600 flex items-center gap-1 hover:underline">
                  {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />} {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 font-mono text-xs">
                {setup.recoveryCodes.map((c) => <span key={c} className="bg-gray-50 dark:bg-white/5 rounded px-2 py-1 text-center">{c}</span>)}
              </div>
            </div>
            <div className="flex gap-2">
              <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="123456" autoComplete="one-time-code" className="max-w-[180px]" />
              <Button variant="emerald" onClick={confirmEnable} disabled={busy || code.trim().length !== 6}>Enable MFA</Button>
              <Button variant="outline" onClick={() => { setSetup(null); setCode(''); }}>Cancel</Button>
            </div>
          </div>
        )}

        {enabled && (
          <div className="flex flex-wrap gap-2 items-end">
            <div className="space-y-1">
              <label className="text-xs text-gray-500">Password</label>
              <Input type="password" value={disablePassword} onChange={(e) => setDisablePassword(e.target.value)} autoComplete="current-password" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-gray-500">Code or recovery code</label>
              <Input value={disableFactor} onChange={(e) => setDisableFactor(e.target.value)} placeholder="123456 or XXXXX-XXXXX" autoComplete="one-time-code" />
            </div>
            <Button variant="outline" onClick={disable} disabled={busy || !disablePassword || !disableFactor.trim()}>Disable MFA</Button>
          </div>
        )}

        <div>
          <p className="text-sm font-medium text-navy-900 dark:text-white flex items-center gap-2 mb-2">
            <Fingerprint className="w-4 h-4" /> Passkeys ({passkeys.length})
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">
            Sign in with your fingerprint or face instead of a password. Passkeys are phishing-resistant and satisfy sign-in on their own.
          </p>
          <div className="flex flex-wrap gap-2 mb-2">
            <Input value={passkeyName} onChange={(e) => setPasskeyName(e.target.value)} placeholder="Passkey name (e.g. MacBook fingerprint)" className="max-w-xs" />
            <Button variant="emerald" onClick={addPasskey} disabled={busy || !passkeySupported}>
              <Fingerprint className="w-4 h-4 mr-1" /> Add a passkey
            </Button>
          </div>
          {!passkeySupported && (
            <p className="text-xs text-amber-600 dark:text-amber-400 mb-2">This browser does not support passkeys (needs HTTPS or localhost with a supporting browser).</p>
          )}
          <div className="space-y-2">
            {passkeys.length === 0 && <p className="text-sm text-gray-500">No passkeys registered.</p>}
            {passkeys.map((pk) => (
              <div key={pk.id} className="flex items-center justify-between gap-3 p-3 rounded-xl border border-gray-100 dark:border-white/10">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-navy-900 dark:text-white truncate">{pk.name || 'Passkey'}</p>
                  <p className="text-[11px] text-gray-400">
                    Added {new Date(pk.createdAt).toLocaleDateString()}
                    {pk.lastUsedAt ? ` · last used ${new Date(pk.lastUsedAt).toLocaleDateString()}` : ' · never used'}
                  </p>
                </div>
                <button onClick={() => deletePasskey(pk.id)} className="text-gray-400 hover:text-red-500 transition-colors flex-shrink-0" aria-label="Delete passkey" title="Delete passkey">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm font-medium text-navy-900 dark:text-white flex items-center gap-2">
              <MonitorSmartphone className="w-4 h-4" /> Active sessions ({sessions.length})
            </p>
            {sessions.length > 1 && (
              <Button variant="outline" size="sm" onClick={revokeOthers}>Revoke all others</Button>
            )}
          </div>
          <div className="space-y-2">
            {sessions.length === 0 && <p className="text-sm text-gray-500">No active sessions found.</p>}
            {sessions.map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-3 p-3 rounded-xl border border-gray-100 dark:border-white/10">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-navy-900 dark:text-white truncate">
                    {s.userAgent || 'Unknown device'} {s.isCurrent && <Badge variant="eligible" className="ml-1 text-[10px]">This device</Badge>}
                  </p>
                  <p className="text-[11px] text-gray-400">
                    Signed in {new Date(s.createdAt).toLocaleString()} · last active {new Date(s.lastSeenAt).toLocaleString()}{s.ip ? ` · ${s.ip}` : ''}
                  </p>
                </div>
                {!s.isCurrent && (
                  <button onClick={() => revokeSession(s.id)} className="text-gray-400 hover:text-red-500 transition-colors flex-shrink-0" aria-label="Revoke session" title="Revoke session">
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
