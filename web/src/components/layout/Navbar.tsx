import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Menu,
  User,
  X,
  ChevronDown,
  Scale,
  Shield,
  Sparkles,
  Activity,
  BarChart3,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { ThemeToggle } from './ThemeToggle';
import { NotificationBell } from './NotificationBell';
import { LanguageToggle } from './LanguageToggle';
import { useLanguage } from '@/context/LanguageContext';
import type { TranslationKey } from '@/lib/i18n';

const PRIMARY_LINKS: Array<{ key: TranslationKey; href: string; icon: any }> = [
  { key: 'nav.dashboard', href: '/dashboard', icon: Scale },
  { key: 'nav.eligibilityCheck', href: '/eligibility', icon: Shield },
  { key: 'nav.assistant', href: '/assistant', icon: Sparkles },
  { key: 'nav.checklist', href: '/checklist', icon: Activity },
  { key: 'nav.comparison', href: '/comparison', icon: BarChart3 },
  { key: 'nav.settings', href: '/settings', icon: User },
];

const SECONDARY_LINKS: Array<{ key: TranslationKey; href: string }> = [
  { key: 'nav.scenarioSimulator', href: '/simulator' },
  { key: 'nav.ruleExplorer', href: '/rules' },
  { key: 'nav.regulatoryAlerts', href: '/alerts' },
  { key: 'nav.complianceCalendar', href: '/calendar' },
  { key: 'nav.capitalGainsReport', href: '/capital-gains' },
  { key: 'nav.portfolioTracker', href: '/portfolio' },
  { key: 'nav.goalPlanner', href: '/goals' },
  { key: 'nav.familyProfiles', href: '/family' },
  { key: 'nav.documentVault', href: '/vault' },
  { key: 'nav.advisorWorkspace', href: '/advisor' },
  { key: 'page.remittance', href: '/remittance' },
];

export function Navbar() {
  const { user, logout, isAuthenticated, isLoading } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const mobileLinks = PRIMARY_LINKS.map((l) => ({ ...l, name: t(l.key) }));
  const secondaryLinks = SECONDARY_LINKS.map((l) => ({ ...l, name: t(l.key) }));

  const isActive = (href: string) =>
    location.pathname === href || location.pathname.startsWith(href + '/');

  if (isLoading) return null;

  return (
    <>
      <div className="sticky top-0 z-40 border-b border-gray-200 dark:border-white/10 bg-white/80 dark:bg-navy-900/80 backdrop-blur supports-[backdrop-filter]:bg-white/60 dark:supports-[backdrop-filter]:bg-navy-900/60">
        <div className="container mx-auto flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-600 text-white font-bold">
              N
            </div>
            <span className="font-bold text-xl tracking-tight text-navy-900 dark:text-white">
              NRI Investment Simplifier
            </span>
          </Link>

          <div className="hidden md:flex items-center gap-6">
            {!isAuthenticated ? (
              <>
                <Link
                  to="/investments"
                  className="text-sm font-medium text-navy-900 hover:text-emerald-600 dark:text-white dark:hover:text-emerald-400 transition-colors"
                >
                  {t('nav.investments')}
                </Link>
                <Link
                  to="/eligibility"
                  className="text-sm font-medium text-navy-900 hover:text-emerald-600 dark:text-white dark:hover:text-emerald-400 transition-colors"
                >
                  {t('nav.eligibility')}
                </Link>
                <Link
                  to="/rules"
                  className="text-sm font-medium text-navy-900 hover:text-emerald-600 dark:text-white dark:hover:text-emerald-400 transition-colors"
                >
                  {t('nav.ruleExplorer')}
                </Link>
                <Button onClick={() => navigate('/login')} variant="navy" size="sm">
                  {t('nav.signIn')}
                </Button>
              </>
            ) : (
              <>
                {mobileLinks.map((l) => {
                  const Icon = l.icon;
                  return (
                    <Link
                      key={l.name}
                      to={l.href}
                      className={cn(
                        'text-sm font-medium',
                        isActive(l.href)
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-navy-900 dark:text-gray-300 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors'
                      )}
                    >
                      <Icon className="w-4 h-4 mr-1.5" /> {l.name}
                    </Link>
                  );
                })}
                <DropdownMenu>
                  <DropdownMenuTrigger className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium text-navy-900 dark:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors">
                    <User className="w-4 h-4" /> {user?.name || user?.email || 'Profile'}
                    <ChevronDown className="w-3 h-3 ml-1" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="w-48">
                    {secondaryLinks.map((l) => (
                      <DropdownMenuItem key={l.href} onClick={() => navigate(l.href)}>
                        {l.name}
                      </DropdownMenuItem>
                    ))}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => navigate('/settings')}>
                      {t('nav.profileSettings')}
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={logout}>{t('nav.signOut')}</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
                <NotificationBell />
              </>
            )}
          </div>

          <div className="flex items-center">
            <LanguageToggle />
            <ThemeToggle />
          </div>
          <button className="md:hidden" onClick={() => setMobileOpen((o) => !o)}>
            <Menu className="w-6 h-6 text-navy-900 dark:text-white" />
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-white dark:bg-navy-900"
          aria-label="Mobile menu"
        >
          <div className="px-6 py-4 border-b border-gray-200 dark:border-white/10 flex items-center justify-between">
            <Link to="/" className="font-bold text-xl tracking-tight">
              NRI Investment Simplifier
            </Link>
            <button
              className="text-gray-400 hover:text-gray-600"
              onClick={() => setMobileOpen(false)}
            >
              <X className="w-6 h-6" />
            </button>
          </div>
          <nav className="flex-1 overflow-y-auto px-6 py-6 space-y-4">
            {mobileLinks.map((l) => {
              const Icon = l.icon;
              return (
                <Link
                  key={l.name}
                  to={l.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    'flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium',
                    isActive(l.href)
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400'
                      : 'text-navy-900 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/10'
                  )}
                >
                  <Icon className="w-4 h-4" /> {l.name}
                </Link>
              );
            })}
            {isAuthenticated && (
              <>
                <div className="pt-4 mt-2 border-t border-gray-100 dark:border-white/10">
                  <p className="px-3 pb-2 text-[11px] uppercase tracking-wider text-gray-400">
                    {t('nav.tools')}
                  </p>
                  {secondaryLinks.map((l) => (
                    <Link
                      key={l.href}
                      to={l.href}
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium text-navy-900 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/10"
                    >
                      {l.name}
                    </Link>
                  ))}
                </div>
              </>
            )}
          </nav>
          <div className="border-t border-gray-200 dark:border-white/10 p-6">
            {isAuthenticated ? (
              <div className="space-y-3">
                <p className="text-sm font-medium">{user?.name}</p>
                <p className="text-xs text-muted-foreground">{user?.email}</p>
                <button
                  className="w-full btn-emerald"
                  onClick={() => {
                    setMobileOpen(false);
                    logout();
                  }}
                >
                  {t('nav.signOut')}
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <button
                  className="w-full btn-navy"
                  onClick={() => {
                    setMobileOpen(false);
                    navigate('/login');
                  }}
                >
                  {t('nav.signIn')}
                </button>
                <button
                  className="w-full btn-outline"
                  onClick={() => {
                    setMobileOpen(false);
                    navigate('/register');
                  }}
                >
                  {t('nav.createAccount')}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export function Footer() {
  const { t } = useLanguage();
  return (
    <footer className="border-t border-gray-200 dark:border-white/10 bg-white dark:bg-navy-900">
      <div className="container mx-auto px-4 py-10 flex flex-col md:flex-row justify-between items-center gap-4 text-sm text-muted-foreground dark:text-gray-400">
        <div className="flex items-center gap-2">
          <div className="h-6 w-6 rounded-xl bg-emerald-600 text-white flex items-center justify-center text-xs font-bold">
            N
          </div>
          <span className="font-medium text-navy-900 dark:text-white">
            NRI Investment Simplifier
          </span>
        </div>
        <div className="flex gap-6">
          <Link
            to="/privacy"
            className="hover:text-navy-900 dark:hover:text-white transition-colors"
          >
            {t('footer.privacy')}
          </Link>
          <Link
            to="/disclaimer"
            className="hover:text-navy-900 dark:hover:text-white transition-colors"
          >
            {t('footer.disclaimer')}
          </Link>
          <Link
            to="/contact"
            className="hover:text-navy-900 dark:hover:text-white transition-colors"
          >
            {t('footer.contact')}
          </Link>
        </div>
        <p className="text-xs">{t('footer.tagline')}</p>
      </div>
    </footer>
  );
}
