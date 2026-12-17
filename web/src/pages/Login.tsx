import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { AlertCircle, Mail, Lock, ArrowRight, ShieldCheck, KeyRound, Fingerprint } from 'lucide-react';
import { isWebAuthnSupported } from '@/lib/webauthn';
import { Navbar } from '@/components/layout/Navbar';
import { useLanguage } from '@/context/LanguageContext';

export default function Login() {
  const { login, verifyMfa, loginWithPasskey, isLoading } = useAuth();
  const passkeySupported = isWebAuthnSupported();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState({ email: '', password: '' });
  const [mfaToken, setMfaToken] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [useRecovery, setUseRecovery] = useState(false);
  const [verifying, setVerifying] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res: any = await login(fields.email, fields.password);
      if (res?.mfaRequired && res.mfaToken) {
        setMfaToken(res.mfaToken);
        return;
      }
      navigate('/dashboard');
    } catch (err: any) {
      setError(err.message || 'Login failed. Please try again.');
    }
  };

  const handlePasskey = async () => {
    setError(null);
    if (!fields.email.trim()) {
      setError('Enter your account email above, then tap passkey sign-in.');
      return;
    }
    try {
      await loginWithPasskey(fields.email.trim());
      navigate('/dashboard');
    } catch (err: any) {
      setError(err.message || 'Passkey sign-in failed. Please try again.');
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaToken) return;
    setError(null);
    setVerifying(true);
    try {
      await verifyMfa(
        mfaToken,
        useRecovery ? { recoveryCode: code.trim() } : { code: code.trim() }
      );
      navigate('/dashboard');
    } catch (err: any) {
      setError(err.message || 'Verification failed. Please try again.');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-navy-900">
      <Navbar />
      <div className="container mx-auto px-4 py-12">
        <div className="max-w-md mx-auto">
          <div className="text-center mb-8">
            <Link
              to="/"
              className="flex items-center justify-center gap-2 text-navy-900 dark:text-white font-bold text-xl mb-4"
            >
              <div className="h-7 w-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center font-bold">
                N
              </div>
              NRI Investment Simplifier
            </Link>
            <h2 className="text-2xl font-bold text-navy-900 dark:text-white">{t('login.welcome')}</h2>
            <p className="text-gray-600 dark:text-gray-400">{t('login.subtitle')}</p>
          </div>

          {error && (
            <div className="mb-6 p-4 rounded-xl border border-red-200 bg-red-50 dark:border-red-900/30 dark:bg-red-900/20 text-red-700 dark:text-red-300 text-sm flex items-start gap-3">
              <AlertCircle className="w-5 h-5 mt-0.5 flex-shrink-0" />
              <div>{error}</div>
            </div>
          )}

          <Card className="p-6">
            <CardHeader>
              <CardTitle>{t('login.title')}</CardTitle>
              <CardDescription>{t('login.description')}</CardDescription>
            </CardHeader>
            <CardContent>
              {mfaToken ? (
                <form onSubmit={handleVerify} className="space-y-4">
                  <div className="flex items-start gap-3 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-900/30">
                    <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-emerald-800 dark:text-emerald-200">
                      {t('login.mfaAccepted')}
                    </p>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-navy-900 dark:text-white">
                      {useRecovery ? t('login.mfaRecovery') : t('login.mfaCode')}
                    </label>
                    <div className="relative">
                      <KeyRound className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                      <Input
                        placeholder={useRecovery ? 'XXXXX-XXXXX' : '123456'}
                        value={code}
                        onChange={(e) => setCode(e.target.value)}
                        className="pl-10"
                        autoFocus
                        autoComplete="one-time-code"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setUseRecovery((v) => !v);
                      setCode('');
                    }}
                    className="text-sm text-emerald-600 dark:text-emerald-400 hover:underline"
                  >
                    {useRecovery ? t('login.useCode') : t('login.useRecovery')}
                  </button>
                  <Button type="submit" variant="emerald" className="w-full" disabled={verifying || !code.trim()}>
                    {verifying ? t('login.verifying') : t('login.verifySignIn')}
                  </Button>
                  <button
                    type="button"
                    onClick={() => {
                      setMfaToken(null);
                      setCode('');
                      setError(null);
                    }}
                    className="w-full text-sm text-gray-500 dark:text-gray-400 hover:underline"
                  >
                    {t('login.back')}
                  </button>
                </form>
              ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-navy-900 dark:text-white">
                    {t('login.email')}
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                    <Input
                      placeholder="you@example.com"
                      value={fields.email}
                      onChange={(e) => setFields({ ...fields, email: e.target.value })}
                      className="pl-10"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-navy-900 dark:text-white">
                    {t('login.password')}
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                    <Input
                      type="password"
                      placeholder="••••••••"
                      value={fields.password}
                      onChange={(e) => setFields({ ...fields, password: e.target.value })}
                      className="pl-10"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="rounded border-gray-300 text-navy-900 focus:ring-navy-900"
                    />{' '}
                    {t('login.remember')}
                  </label>
                  <Link
                    to="/forgot-password"
                    className="text-sm text-emerald-600 dark:text-emerald-400 hover:underline"
                  >
                    {t('login.forgot')}
                  </Link>
                </div>
                <Button type="submit" variant="emerald" className="w-full" disabled={isLoading}>
                  {isLoading ? t('login.signingIn') : t('login.title')}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </form>
              )}
              {!mfaToken && (
                <div className="mt-4">
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    onClick={handlePasskey}
                    disabled={!passkeySupported}
                    title={passkeySupported ? 'Use your fingerprint/face passkey' : 'Passkeys are not supported in this browser'}
                  >
                    <Fingerprint className="w-4 h-4 mr-2" /> Sign in with a passkey
                  </Button>
                  {!passkeySupported && (
                    <p className="text-[11px] text-gray-400 text-center mt-1">Passkeys need a supporting browser over HTTPS (or localhost).</p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          <p className="text-center mt-6 text-sm text-gray-600 dark:text-gray-400">
            {t('login.noAccount')}{' '}
            <Link
              to="/register"
              className="text-emerald-600 dark:text-emerald-400 font-medium hover:underline"
            >
              {t('login.createOne')}
            </Link>
          </p>
        </div>
      </div>
      <footer className="mt-auto border-t border-gray-200 dark:border-white/10 bg-white dark:bg-navy-900 py-6">
        <div className="container mx-auto px-4 text-center text-xs text-gray-500 dark:text-gray-400">
          {t('footer.tagline')}
        </div>
      </footer>
    </div>
  );
}
