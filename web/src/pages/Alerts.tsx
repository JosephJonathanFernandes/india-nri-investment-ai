import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Navbar } from '@/components/layout/Navbar';
import { COUNTRIES, RESIDENCY_STATUSES } from '@/lib/constants';
import type { AppNotification, WatchlistSubscription } from '@/types';
import {
  BellRing,
  Bell,
  CheckCheck,
  Plus,
  Trash2,
  MapPin,
  UserCheck,
  Mail,
} from 'lucide-react';

export default function Alerts() {
  const { isAuthenticated } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [subscriptions, setSubscriptions] = useState<WatchlistSubscription[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [country, setCountry] = useState('United States');
  const [residency, setResidency] = useState('NRI');
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    try {
      const [w, n] = await Promise.all([
        api.get<{ subscriptions: WatchlistSubscription[] }>('/watchlist'),
        api.get<{ notifications: AppNotification[]; unreadCount: number }>('/notifications'),
      ]);
      setSubscriptions(w.subscriptions ?? []);
      setNotifications(n.notifications ?? []);
      setUnreadCount(n.unreadCount ?? 0);
      setError(null);
    } catch (err: any) {
      setError(err.message || 'Failed to load alerts.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    load();
  }, [load]);

  const addSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/watchlist', { country, residencyStatus: residency, emailAlerts });
      await load();
    } catch (err: any) {
      setError(err.message || 'Failed to add subscription.');
    } finally {
      setSaving(false);
    }
  };

  const removeSubscription = async (id: string) => {
    try {
      await api.del(`/watchlist/${id}`);
      setSubscriptions((prev) => prev.filter((s) => s.id !== id));
    } catch (err: any) {
      setError(err.message || 'Failed to remove subscription.');
    }
  };

  const markRead = async (id: string) => {
    try {
      await api.post(`/notifications/${id}/read`);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, readAt: new Date().toISOString() } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      // ignore
    }
  };

  const markAllRead = async () => {
    try {
      await api.post('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, readAt: new Date().toISOString() })));
      setUnreadCount(0);
    } catch {
      // ignore
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-navy-900">
        <Navbar />
        <div className="container mx-auto px-4 py-20 text-center">
          <Card className="max-w-md mx-auto">
            <CardContent className="p-8">
              <BellRing className="w-10 h-10 text-emerald-600 dark:text-emerald-400 mx-auto mb-4" />
              <h1 className="text-xl font-bold text-navy-900 dark:text-white mb-2">
                {t('page.alerts')}
              </h1>
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
                Sign in to follow rule changes that affect your profile and receive alerts.
              </p>
              <Button variant="emerald" className="w-full" onClick={() => navigate('/login')}>
                Sign in
              </Button>
            </CardContent>
          </Card>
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
            <BellRing className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
            {t('page.alerts')}
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            Follow rule changes for your country and residency status. When a rule you follow is
            updated, you get an in-app notification and an optional email alert.
          </p>
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-xl border border-red-200 bg-red-50 dark:border-red-900/30 dark:bg-red-900/20 text-red-700 dark:text-red-300 text-sm">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Watchlist */}
          <Card>
            <CardHeader className="p-5 pb-3">
              <CardTitle className="flex items-center gap-2">
                <MapPin className="w-4 h-4" /> Watchlist ({subscriptions.length})
              </CardTitle>
              <CardDescription>
                Subscribe to the jurisdictions you care about. Matching is case-insensitive and
                covers wildcard rules too.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-5 pt-0 space-y-4">
              <form onSubmit={addSubscription} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-gray-500 dark:text-gray-400">
                      Country of residence
                    </label>
                    <Select value={country} onChange={(e) => setCountry(e.target.value)}>
                      {COUNTRIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-gray-500 dark:text-gray-400">
                      Residency status
                    </label>
                    <Select value={residency} onChange={(e) => setResidency(e.target.value)}>
                      {RESIDENCY_STATUSES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>
                <label className="flex items-center gap-2 text-sm text-navy-900 dark:text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={emailAlerts}
                    onChange={(e) => setEmailAlerts(e.target.checked)}
                    className="h-4 w-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <Mail className="w-4 h-4 text-gray-400" /> Also send email alerts
                </label>
                <Button type="submit" variant="emerald" disabled={saving}>
                  <Plus className="w-4 h-4 mr-1" /> {saving ? 'Adding...' : 'Follow this profile'}
                </Button>
              </form>

              <div className="space-y-2 pt-2 border-t border-gray-100 dark:border-white/10">
                {subscriptions.length === 0 ? (
                  <p className="text-sm text-gray-500 dark:text-gray-400 py-2">
                    No subscriptions yet.
                  </p>
                ) : (
                  subscriptions.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between p-3 rounded-xl border border-gray-100 dark:border-white/10 bg-white dark:bg-navy-800"
                    >
                      <div className="flex items-center gap-2 text-sm text-navy-900 dark:text-white">
                        <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        <span className="font-medium">{s.country}</span>
                        <Badge variant="outline" className="text-[10px]">
                          {s.residencyStatus}
                        </Badge>
                        {s.emailAlerts && (
                          <Badge variant="verification" className="text-[10px]">
                            <Mail className="w-3 h-3 mr-0.5" /> Email
                          </Badge>
                        )}
                      </div>
                      <button
                        onClick={() => removeSubscription(s.id)}
                        className="text-gray-400 hover:text-red-500 transition-colors"
                        aria-label={`Remove ${s.country} ${s.residencyStatus}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>

          {/* Notifications */}
          <Card>
            <CardHeader className="p-5 pb-3 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Bell className="w-4 h-4" /> Notifications
                  {unreadCount > 0 && (
                    <span className="text-xs font-bold text-white bg-emerald-600 rounded-full px-2 py-0.5">
                      {unreadCount} new
                    </span>
                  )}
                </CardTitle>
                <CardDescription>Rule updates that match your watchlist.</CardDescription>
              </div>
              {unreadCount > 0 && (
                <Button variant="outline" size="sm" onClick={markAllRead}>
                  <CheckCheck className="w-3.5 h-3.5 mr-1" /> Mark all read
                </Button>
              )}
            </CardHeader>
            <CardContent className="p-5 pt-0">
              {loading ? (
                <p className="text-sm text-gray-500 dark:text-gray-400 py-4">Loading...</p>
              ) : notifications.length === 0 ? (
                <div className="text-center py-8">
                  <Bell className="w-8 h-8 text-gray-300 dark:text-gray-600 mx-auto mb-2" />
                  <p className="text-sm text-gray-500 dark:text-gray-400">No notifications yet.</p>
                  <p className="text-xs text-gray-400 mt-1">
                    Follow a profile and you will be alerted when its rules change.
                  </p>
                </div>
              ) : (
                <div className="space-y-2 max-h-[28rem] overflow-y-auto">
                  {notifications.map((n) => (
                    <button
                      key={n.id}
                      onClick={() => !n.readAt && markRead(n.id)}
                      className={`w-full text-left p-3 rounded-xl border transition-colors ${
                        n.readAt
                          ? 'opacity-60 border-gray-100 dark:border-white/10'
                          : 'border-emerald-200 dark:border-emerald-900/30 bg-emerald-50/50 dark:bg-emerald-900/10 hover:bg-emerald-50 dark:hover:bg-emerald-900/20'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-navy-900 dark:text-white">
                          {n.title}
                        </span>
                        {!n.readAt && (
                          <span className="h-2 w-2 rounded-full bg-emerald-500 flex-shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-gray-600 dark:text-gray-300 mt-1">{n.message}</p>
                      <p className="text-[10px] text-gray-400 mt-1.5">
                        {new Date(n.createdAt).toLocaleString()}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
