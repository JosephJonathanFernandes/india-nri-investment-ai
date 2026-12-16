import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Navbar } from '@/components/layout/Navbar';
import {
  Briefcase,
  UserPlus,
  CheckCircle2,
  XCircle,
  Download,
  MessageSquarePlus,
  ShieldCheck,
  Eye,
} from 'lucide-react';

function formatInr(v: number | undefined | null): string {
  if (v === undefined || v === null) return '—';
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(v);
}

function statusVariant(status: string) {
  return status === 'ACTIVE' ? 'eligible' : status === 'PENDING' ? 'verification' : 'insufficient';
}

export default function AdvisorWorkspace() {
  const { user, isAuthenticated } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const role = (user as any)?.role as string | undefined;
  const isAdvisor = role === 'ADVISOR' || role === 'ADMIN';

  const [clients, setClients] = useState<any[]>([]);
  const [invites, setInvites] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteNote, setInviteNote] = useState('');
  const [inviting, setInviting] = useState(false);

  const [selected, setSelected] = useState<any | null>(null);
  const [workspace, setWorkspace] = useState<any>(null);
  const [notes, setNotes] = useState<any[]>([]);
  const [noteBody, setNoteBody] = useState('');

  const load = useCallback(async () => {
    if (!isAuthenticated) { setLoading(false); return; }
    try {
      const inviteRes = await api.get<{ invites: any[] }>('/advisor/invites');
      setInvites(inviteRes.invites ?? []);
      if (isAdvisor) {
        const clientRes = await api.get<{ clients: any[] }>('/advisor/clients');
        setClients(clientRes.clients ?? []);
      }
      setError(null);
    } catch (err: any) {
      setError(err.message || 'Failed to load advisor workspace.');
    } finally { setLoading(false); }
  }, [isAuthenticated, isAdvisor]);

  useEffect(() => { load(); }, [load]);

  const invite = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviting(true);
    try {
      await api.post('/advisor/clients', { email: inviteEmail.trim(), note: inviteNote || undefined });
      setInviteEmail('');
      setInviteNote('');
      setMessage('Invite sent. The client can accept it from their Advisor Workspace page.');
      await load();
    } catch (err: any) {
      setError(err.message || 'Failed to invite client.');
    } finally { setInviting(false); }
  };

  const accept = async (id: string) => {
    try {
      await api.post(`/advisor/clients/${id}/accept`);
      setMessage('Advisor link accepted. Your advisor can now view your workspace summary.');
      await load();
    } catch (err: any) { setError(err.message || 'Failed to accept invite.'); }
  };

  const revoke = async (id: string) => {
    try {
      await api.post(`/advisor/clients/${id}/revoke`);
      if (selected?.id === id) { setSelected(null); setWorkspace(null); setNotes([]); }
      await load();
    } catch (err: any) { setError(err.message || 'Failed to revoke link.'); }
  };

  const openWorkspace = async (link: any) => {
    setSelected(link);
    setWorkspace(null);
    setNotes([]);
    setError(null);
    try {
      const [ws, ns] = await Promise.all([
        api.get<{ workspace: any }>(`/advisor/clients/${link.id}/workspace`),
        api.get<{ notes: any[] }>(`/advisor/clients/${link.id}/notes`),
      ]);
      setWorkspace(ws.workspace);
      setNotes(ns.notes ?? []);
    } catch (err: any) {
      setError(err.message || 'Workspace is available after the client accepts.');
    }
  };

  const addNote = async () => {
    if (!selected || !noteBody.trim()) return;
    try {
      await api.post(`/advisor/clients/${selected.id}/notes`, { body: noteBody.trim() });
      setNoteBody('');
      const ns = await api.get<{ notes: any[] }>(`/advisor/clients/${selected.id}/notes`);
      setNotes(ns.notes ?? []);
    } catch (err: any) { setError(err.message || 'Failed to add note.'); }
  };

  const downloadReport = async () => {
    if (!selected) return;
    const token = localStorage.getItem('access_token');
    const res = await fetch(`/api/advisor/clients/${selected.id}/report`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) { setError('Report download failed.'); return; }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nri-client-report-${selected.client?.email ?? 'client'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-navy-900">
        <Navbar />
        <div className="container mx-auto px-4 py-20 text-center">
          <Card className="max-w-md mx-auto"><CardContent className="p-8">
            <Briefcase className="w-10 h-10 text-emerald-600 mx-auto mb-4" />
            <h1 className="text-xl font-bold text-navy-900 dark:text-white mb-2">{t('page.advisor')}</h1>
            <p className="text-sm text-gray-500 mb-6">Sign in to link with your CA/advisor or manage your client workspaces.</p>
            <Button variant="emerald" className="w-full" onClick={() => navigate('/login')}>Sign in</Button>
          </CardContent></Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-navy-900">
      <Navbar />
      <div className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-navy-900 dark:text-white flex items-center gap-2">
            <Briefcase className="w-6 h-6 text-emerald-600 dark:text-emerald-400" /> {t('page.advisor')}
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            {isAdvisor
              ? 'Invite clients by email, then review their goals, holdings, documents and deadlines in one place.'
              : 'Accept an invite from your CA/advisor to share a read-only summary of your goals, holdings and documents.'}
          </p>
          {role && <p className="mt-2"><Badge variant="outline">Your role: {role}</Badge></p>}
        </div>

        {error && <div className="mb-6 p-4 rounded-xl border border-red-200 bg-red-50 dark:border-red-900/30 dark:bg-red-900/20 text-red-700 dark:text-red-300 text-sm">{error}</div>}
        {message && <div className="mb-6 p-4 rounded-xl border border-emerald-200 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-800 dark:text-emerald-300 text-sm flex items-center gap-2"><CheckCircle2 className="w-4 h-4" />{message}</div>}

        {/* Client-side invites */}
        <Card className="mb-8">
          <CardHeader className="p-5 pb-3"><CardTitle className="text-base">Advisor links on my account</CardTitle></CardHeader>
          <CardContent className="p-5 pt-0 space-y-2">
            {loading ? <p className="text-sm text-gray-500">Loading…</p> : invites.length === 0 ? (
              <p className="text-sm text-gray-500 dark:text-gray-400">No advisor has invited you yet.</p>
            ) : invites.map((link) => (
              <div key={link.id} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-gray-100 dark:border-white/10">
                <div>
                  <p className="text-sm font-medium text-navy-900 dark:text-white">
                    {link.advisor?.name || link.advisor?.email || 'Advisor'}
                  </p>
                  <p className="text-xs text-gray-400">{link.advisor?.email} · invited {new Date(link.createdAt).toLocaleDateString()}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={statusVariant(link.status) as any}>{link.status}</Badge>
                  {link.status === 'PENDING' && (
                    <Button variant="emerald" size="sm" onClick={() => accept(link.id)}><CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Accept</Button>
                  )}
                  {link.status !== 'REVOKED' && (
                    <Button variant="outline" size="sm" onClick={() => revoke(link.id)}><XCircle className="w-3.5 h-3.5 mr-1" /> Revoke</Button>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {!isAdvisor && (
          <Card className="p-6">
            <p className="text-sm text-gray-600 dark:text-gray-300 flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 mt-0.5 text-emerald-600 flex-shrink-0" />
              <span>
                The advisor workspace is for CAs/advisors (role <strong>ADVISOR</strong>). An administrator can grant the role from the admin API.
                Your advisor only sees your workspace after you accept their invite, and you can revoke access anytime. Demo advisor: <span className="font-mono">advisor@nrisimplifier.local</span>
              </span>
            </p>
          </Card>
        )}

        {isAdvisor && (
          <>
            <Card className="mb-8">
              <CardHeader className="p-5 pb-3"><CardTitle className="text-base">Invite a client</CardTitle></CardHeader>
              <CardContent className="p-5 pt-0">
                <form onSubmit={invite} className="flex flex-col sm:flex-row gap-2">
                  <Input type="email" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} placeholder="client@example.com" required className="sm:max-w-xs" />
                  <Input value={inviteNote} onChange={(e) => setInviteNote(e.target.value)} placeholder="Note (optional)" className="sm:max-w-xs" />
                  <Button type="submit" variant="emerald" disabled={inviting}><UserPlus className="w-4 h-4 mr-1" /> {inviting ? 'Sending…' : 'Send invite'}</Button>
                </form>
              </CardContent>
            </Card>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <Card>
                <CardHeader className="p-5 pb-3"><CardTitle className="text-base">My clients ({clients.length})</CardTitle></CardHeader>
                <CardContent className="p-5 pt-0 space-y-2">
                  {clients.length === 0 && <p className="text-sm text-gray-500">No clients yet.</p>}
                  {clients.map((link) => (
                    <div key={link.id} className={`p-3 rounded-xl border ${selected?.id === link.id ? 'border-emerald-300 bg-emerald-50 dark:bg-emerald-900/10' : 'border-gray-100 dark:border-white/10'}`}>
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-navy-900 dark:text-white truncate">{link.client?.name || 'Client'}</p>
                          <p className="text-xs text-gray-400 truncate">{link.client?.email}</p>
                        </div>
                        <Badge variant={statusVariant(link.status) as any}>{link.status}</Badge>
                      </div>
                      <div className="flex gap-2 mt-2">
                        <Button variant="outline" size="sm" onClick={() => openWorkspace(link)} disabled={link.status !== 'ACTIVE'}>
                          <Eye className="w-3.5 h-3.5 mr-1" /> Workspace
                        </Button>
                        {link.status !== 'REVOKED' && (
                          <Button variant="outline" size="sm" onClick={() => revoke(link.id)}>Revoke</Button>
                        )}
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <div className="lg:col-span-2 space-y-6">
                {!selected ? (
                  <Card className="p-8 text-center text-sm text-gray-500">Select a client to open their workspace.</Card>
                ) : !workspace ? (
                  <Card className="p-8 text-sm text-gray-500">Loading workspace…</Card>
                ) : (
                  <>
                    <Card>
                      <CardHeader className="p-5 pb-3 flex flex-row items-center justify-between">
                        <div>
                          <CardTitle className="text-base">{workspace.client?.name || 'Client'}</CardTitle>
                          <CardDescription>
                            {workspace.client?.email} · {workspace.profile?.countryOfResidence || '—'} · {workspace.profile?.residencyStatus || '—'}
                          </CardDescription>
                        </div>
                        <Button variant="emerald" size="sm" onClick={downloadReport}><Download className="w-3.5 h-3.5 mr-1" /> Report (JSON)</Button>
                      </CardHeader>
                      <CardContent className="p-5 pt-0 space-y-4">
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
                          <div className="rounded-lg bg-gray-50 dark:bg-white/5 p-2.5"><p className="text-gray-400">Portfolio value</p><p className="font-bold text-navy-900 dark:text-white">{formatInr(workspace.holdingsSummary?.totalValue)}</p></div>
                          <div className="rounded-lg bg-gray-50 dark:bg-white/5 p-2.5"><p className="text-gray-400">XIRR</p><p className="font-bold text-navy-900 dark:text-white">{workspace.holdingsSummary?.xirrPercent != null ? `${workspace.holdingsSummary.xirrPercent}%` : '—'}</p></div>
                          <div className="rounded-lg bg-gray-50 dark:bg-white/5 p-2.5"><p className="text-gray-400">Goals</p><p className="font-bold text-navy-900 dark:text-white">{workspace.goals?.length ?? 0}</p></div>
                          <div className="rounded-lg bg-gray-50 dark:bg-white/5 p-2.5"><p className="text-gray-400">Documents</p><p className="font-bold text-navy-900 dark:text-white">{workspace.documents?.length ?? 0}</p></div>
                        </div>

                        {workspace.goals?.map((g: any) => (
                          <div key={g.id} className="text-xs flex justify-between border-b border-gray-100 dark:border-white/5 pb-2">
                            <span className="text-gray-600 dark:text-gray-300">{g.name} — target {formatInr(g.targetAmount)}</span>
                            <Badge variant={g.projection?.onTrack ? 'eligible' : 'restriction'} className="text-[10px]">{g.projection?.onTrack ? 'On track' : 'Needs more'}</Badge>
                          </div>
                        ))}

                        <Separator />

                        <div>
                          <p className="text-[11px] uppercase tracking-wider text-gray-400 mb-1">Upcoming deadlines</p>
                          {(workspace.upcomingDeadlines ?? []).slice(0, 4).map((e: any) => (
                            <p key={e.id} className="text-xs text-gray-600 dark:text-gray-300">{e.dueDate} · {e.title}</p>
                          ))}
                          {(workspace.upcomingDeadlines ?? []).length === 0 && <p className="text-xs text-gray-400">None in the next 12 months.</p>}
                        </div>

                        <div>
                          <p className="text-[11px] uppercase tracking-wider text-gray-400 mb-1">Recent eligibility checks</p>
                          {(workspace.recentChecks ?? []).slice(0, 4).map((c: any) => (
                            <p key={c.id} className="text-xs text-gray-600 dark:text-gray-300">{new Date(c.createdAt).toLocaleDateString()} · {c.overallOutcome}</p>
                          ))}
                          {(workspace.recentChecks ?? []).length === 0 && <p className="text-xs text-gray-400">None yet.</p>}
                        </div>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader className="p-5 pb-3"><CardTitle className="text-base">Notes</CardTitle></CardHeader>
                      <CardContent className="p-5 pt-0 space-y-3">
                        <div className="flex gap-2">
                          <Input value={noteBody} onChange={(e) => setNoteBody(e.target.value)} placeholder="Add a note for this client…" />
                          <Button variant="emerald" onClick={addNote} disabled={!noteBody.trim()}><MessageSquarePlus className="w-4 h-4 mr-1" /> Add note</Button>
                        </div>
                        {notes.length === 0 && <p className="text-sm text-gray-400">No notes yet.</p>}
                        {notes.map((n) => (
                          <div key={n.id} className="p-3 rounded-xl border border-gray-100 dark:border-white/10">
                            <p className="text-sm text-gray-700 dark:text-gray-200">{n.body}</p>
                            <p className="text-[10px] text-gray-400 mt-1">{new Date(n.createdAt).toLocaleString()}</p>
                          </div>
                        ))}
                      </CardContent>
                    </Card>
                  </>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
