import React, { Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ToastProvider } from '@/components/ui/toast';
import { AuthProvider } from '@/context/AuthContext';
import Landing from '@/pages/Landing';
import Login from '@/pages/Login';
import Register from '@/pages/Register';
import Onboarding from '@/pages/Onboarding';
import Dashboard from '@/pages/Dashboard';
import Eligibility from '@/pages/Eligibility';
import Assistant from '@/pages/Assistant';
import Checklist from '@/pages/Checklist';
import Comparison from '@/pages/Comparison';
import Tax from '@/pages/Tax';
import Settings from '@/pages/Settings';
import Investments from '@/pages/Investments';
import EligibilityHistory from '@/pages/EligibilityHistory';
import Privacy from '@/pages/Privacy';
import Disclaimer from '@/pages/Disclaimer';
import Contact from '@/pages/Contact';
import AdminPanel from '@/pages/Admin';
import Simulator from '@/pages/Simulator';
import RuleExplorer from '@/pages/RuleExplorer';
import Alerts from '@/pages/Alerts';
import ComplianceCalendar from '@/pages/ComplianceCalendar';
import CapitalGains from '@/pages/CapitalGains';
import Portfolio from '@/pages/Portfolio';
import Goals from '@/pages/Goals';
import Family from '@/pages/Family';
import DocumentVault from '@/pages/DocumentVault';
import AdvisorWorkspace from '@/pages/AdvisorWorkspace';
import Passport from '@/pages/Passport';
import Remittance from '@/pages/Remittance';
import RemittanceQuote from '@/pages/RemittanceQuote';
import { Navbar } from '@/components/layout/Navbar';
import { OfflineBanner } from '@/components/layout/OfflineBanner';
import { LanguageProvider } from '@/context/LanguageContext';

const Protected = ({ children }: { children: React.ReactNode }) => {
  // children rendered only when authenticated; AuthContext handles redirect via page
  return <>{children}</>;
};

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <LanguageProvider>
        <BrowserRouter>
          <OfflineBanner />
          <Navbar />
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/onboarding" element={<Onboarding />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/eligibility" element={<Eligibility />} />
            <Route path="/eligibility/history" element={<EligibilityHistory />} />
            <Route path="/eligibility/history/:id" element={<EligibilityHistory />} />
            <Route path="/simulator" element={<Simulator />} />
            <Route path="/rules" element={<RuleExplorer />} />
            <Route path="/alerts" element={<Alerts />} />
            <Route path="/calendar" element={<ComplianceCalendar />} />
            <Route path="/capital-gains" element={<CapitalGains />} />
            <Route path="/portfolio" element={<Portfolio />} />
            <Route path="/goals" element={<Goals />} />
            <Route path="/family" element={<Family />} />
            <Route path="/vault" element={<DocumentVault />} />
            <Route path="/advisor" element={<AdvisorWorkspace />} />
            <Route path="/passport/:token" element={<Passport />} />
            <Route path="/remittance" element={<Remittance />} />
            <Route path="/remittance/quote/:token" element={<RemittanceQuote />} />
            <Route path="/assistant" element={<Assistant />} />
            <Route path="/checklist" element={<Checklist />} />
            <Route path="/comparison" element={<Comparison />} />
            <Route path="/tax" element={<Tax />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/investments" element={<Investments />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/disclaimer" element={<Disclaimer />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/admin" element={<AdminPanel />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
        </LanguageProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
