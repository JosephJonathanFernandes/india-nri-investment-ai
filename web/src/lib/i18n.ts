/**
 * UI translations (English / हिन्दी).
 * Keys are stable identifiers; the Hindi map mirrors the English map exactly.
 * `translate` falls back to English, then to the key itself.
 */

export type Language = 'en' | 'hi';

export const LANGUAGES: Array<{ code: Language; label: string }> = [
  { code: 'en', label: 'EN' },
  { code: 'hi', label: 'हिं' },
];

const en = {
  'nav.dashboard': 'Dashboard',
  'nav.eligibilityCheck': 'Eligibility Check',
  'nav.assistant': 'Assistant',
  'nav.checklist': 'Checklist',
  'nav.comparison': 'Comparison',
  'nav.settings': 'Settings',
  'nav.investments': 'Investments',
  'nav.eligibility': 'Eligibility',
  'nav.ruleExplorer': 'Rule Explorer',
  'nav.signIn': 'Sign in',
  'nav.signOut': 'Sign out',
  'nav.createAccount': 'Create account',
  'nav.profileSettings': 'Profile & Settings',
  'nav.scenarioSimulator': 'Scenario Simulator',
  'nav.regulatoryAlerts': 'Regulatory Alerts',
  'nav.complianceCalendar': 'Compliance Calendar',
  'nav.capitalGainsReport': 'Capital Gains Report',
  'nav.portfolioTracker': 'Portfolio Tracker',
  'nav.goalPlanner': 'Goal Planner',
  'nav.familyProfiles': 'Family Profiles',
  'nav.documentVault': 'Document Vault',
  'nav.advisorWorkspace': 'Advisor Workspace',
  'nav.tools': 'Tools',
  'footer.privacy': 'Privacy Policy',
  'footer.disclaimer': 'Disclaimer',
  'footer.contact': 'Contact',
  'footer.tagline': 'Educational guidance only — not professional legal, tax, or investment advice.',
  'login.welcome': 'Welcome back',
  'login.subtitle': 'Sign in to access your dashboard and eligibility checks.',
  'login.title': 'Sign in',
  'login.description': 'Enter your email and password to continue.',
  'login.email': 'Email address',
  'login.password': 'Password',
  'login.remember': 'Remember me',
  'login.forgot': 'Forgot password?',
  'login.signingIn': 'Signing in…',
  'login.noAccount': "Don't have an account?",
  'login.createOne': 'Create one',
  'login.mfaAccepted': 'Password accepted. Enter the verification code to finish signing in.',
  'login.mfaCode': 'Verification code',
  'login.mfaRecovery': 'Recovery code',
  'login.useRecovery': 'Use a recovery code instead',
  'login.useCode': 'Use authenticator code instead',
  'login.verifySignIn': 'Verify & sign in',
  'login.verifying': 'Verifying…',
  'login.back': 'Back to sign in',
  'offline.message': 'You are offline. Previously viewed pages and data may still be available.',
} as const;

export type TranslationKey = keyof typeof en;

const hi: Record<TranslationKey, string> = {
  'nav.dashboard': 'डैशबोर्ड',
  'nav.eligibilityCheck': 'पात्रता जांच',
  'nav.assistant': 'सहायक',
  'nav.checklist': 'चेकलिस्ट',
  'nav.comparison': 'तुलना',
  'nav.settings': 'सेटिंग्स',
  'nav.investments': 'निवेश',
  'nav.eligibility': 'पात्रता',
  'nav.ruleExplorer': 'नियम एक्सप्लोरर',
  'nav.signIn': 'साइन इन करें',
  'nav.signOut': 'साइन आउट',
  'nav.createAccount': 'खाता बनाएं',
  'nav.profileSettings': 'प्रोफ़ाइल और सेटिंग्स',
  'nav.scenarioSimulator': 'परिदृश्य सिम्युलेटर',
  'nav.regulatoryAlerts': 'नियामक अलर्ट',
  'nav.complianceCalendar': 'अनुपालन कैलेंडर',
  'nav.capitalGainsReport': 'पूंजीगत लाभ रिपोर्ट',
  'nav.portfolioTracker': 'पोर्टफोलियो ट्रैकर',
  'nav.goalPlanner': 'लक्ष्य योजनाकार',
  'nav.familyProfiles': 'परिवार प्रोफ़ाइल',
  'nav.documentVault': 'दस्तावेज़ वॉल्ट',
  'nav.advisorWorkspace': 'सलाहकार कार्यक्षेत्र',
  'nav.tools': 'टूल्स',
  'footer.privacy': 'गोपनीयता नीति',
  'footer.disclaimer': 'अस्वीकरण',
  'footer.contact': 'संपर्क करें',
  'footer.tagline': 'केवल शैक्षिक मार्गदर्शन — पेशेवर कानूनी, कर या निवेश सलाह नहीं।',
  'login.welcome': 'वापसी पर स्वागत है',
  'login.subtitle': 'अपने डैशबोर्ड और पात्रता जांच तक पहुंचने के लिए साइन इन करें।',
  'login.title': 'साइन इन करें',
  'login.description': 'जारी रखने के लिए अपना ईमेल और पासवर्ड दर्ज करें।',
  'login.email': 'ईमेल पता',
  'login.password': 'पासवर्ड',
  'login.remember': 'मुझे याद रखें',
  'login.forgot': 'पासवर्ड भूल गए?',
  'login.signingIn': 'साइन इन हो रहे हैं…',
  'login.noAccount': 'खाता नहीं है?',
  'login.createOne': 'एक बनाएं',
  'login.mfaAccepted': 'पासवर्ड स्वीकृत। साइन इन पूरा करने के लिए सत्यापन कोड दर्ज करें।',
  'login.mfaCode': 'सत्यापन कोड',
  'login.mfaRecovery': 'रिकवरी कोड',
  'login.useRecovery': 'इसके बजाय रिकवरी कोड उपयोग करें',
  'login.useCode': 'इसके बजाय ऑथेंटिकेटर कोड उपयोग करें',
  'login.verifySignIn': 'सत्यापित करें और साइन इन करें',
  'login.verifying': 'सत्यापन हो रहा है…',
  'login.back': 'साइन इन पर वापस जाएं',
  'offline.message': 'आप ऑफ़लाइन हैं। पहले देखे गए पृष्ठ और डेटा उपलब्ध हो सकते हैं।',
};

export const TRANSLATIONS: Record<Language, Record<TranslationKey, string>> = { en, hi };

export function translate(lang: Language, key: TranslationKey): string {
  return TRANSLATIONS[lang]?.[key] ?? en[key] ?? key;
}
