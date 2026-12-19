/**
 * Server-side localization (English / हिन्दी) for API-generated narratives:
 * eligibility summaries and labels, rule explanations, category guidance,
 * compliance-calendar events, goal suggestions, tax and capital-gains texts.
 *
 * Clients pass `lang` ('en' | 'hi') explicitly or via Accept-Language.
 * English output is byte-identical to the historical strings.
 */

export type ServerLang = 'en' | 'hi';

export function parseLang(value?: string | null, acceptLanguage?: string): ServerLang {
  const candidate = (value ?? '').toLowerCase();
  if (candidate === 'hi' || candidate.startsWith('hi')) return 'hi';
  if (candidate === 'en' || candidate.startsWith('en')) return 'en';
  if (acceptLanguage && acceptLanguage.toLowerCase().startsWith('hi')) return 'hi';
  return 'en';
}

export const L = (lang: ServerLang, en: string, hi: string): string => (lang === 'hi' ? hi : en);

// ---------------------------------------------------------------------------
// Eligibility outcomes
// ---------------------------------------------------------------------------

export type OutcomeKey =
  | 'POTENTIALLY_ELIGIBLE'
  | 'POTENTIAL_RESTRICTION'
  | 'VERIFICATION_REQUIRED'
  | 'INSUFFICIENT_INFO'
  | 'UNRESOLVED';

export const OUTCOME_LABELS_EN: Record<OutcomeKey, string> = {
  POTENTIALLY_ELIGIBLE: 'Potentially eligible',
  POTENTIAL_RESTRICTION: 'Potential restriction',
  VERIFICATION_REQUIRED: 'Additional verification required',
  INSUFFICIENT_INFO: 'Insufficient information',
  UNRESOLVED: 'Unresolved — manual review',
};

export const OUTCOME_LABELS_HI: Record<OutcomeKey, string> = {
  POTENTIALLY_ELIGIBLE: 'संभावित रूप से पात्र',
  POTENTIAL_RESTRICTION: 'संभावित प्रतिबंध',
  VERIFICATION_REQUIRED: 'अतिरिक्त सत्यापन आवश्यक',
  INSUFFICIENT_INFO: 'अपर्याप्त जानकारी',
  UNRESOLVED: 'अनिर्णीत — मैनुअल समीक्षा',
};

export function outcomeLabels(lang: ServerLang): Record<OutcomeKey, string> {
  return lang === 'hi' ? OUTCOME_LABELS_HI : OUTCOME_LABELS_EN;
}

export function engineSummary(
  lang: ServerLang,
  args: {
    outcome: OutcomeKey;
    unresolved: boolean;
    hasRestriction: boolean;
    hasVerification: boolean;
    noRules: boolean;
  }
): string {
  if (lang !== 'hi') {
    if (args.noRules) {
      return 'No applicable eligibility rules were found for your profile and the selected investment. This does not mean the investment is restricted — it means we cannot determine eligibility from the rules currently on file.';
    }
    if (args.unresolved) {
      if (args.hasRestriction) {
        return 'Matching rules give conflicting guidance, including a possible country-specific restriction. This case requires manual review by our compliance team before any investment decision.';
      }
      if (args.hasVerification) {
        return 'Matching rules give conflicting guidance. Additional verification from an authorized financial institution is required.';
      }
      return 'Matching rules give conflicting guidance. This case has been flagged for manual review.';
    }
    switch (args.outcome) {
      case 'POTENTIALLY_ELIGIBLE':
        return 'General rules suggest this investment may be available to you, subject to the conditions and account requirements listed below.';
      case 'POTENTIAL_RESTRICTION':
        return 'A relevant rule or country-specific limitation may apply. Please review the restriction details and confirm with an authorized financial institution before proceeding.';
      case 'VERIFICATION_REQUIRED':
        return 'More information or confirmation from an authorized financial institution is necessary before eligibility can be determined.';
      case 'INSUFFICIENT_INFO':
        return 'The available rules do not provide enough information to determine eligibility reliably.';
      default:
        return 'Eligibility could not be determined from the available rules.';
    }
  }

  if (args.noRules) {
    return 'आपके प्रोफ़ाइल और चुने गए निवेश के लिए कोई लागू पात्रता नियम नहीं मिला। इसका मतलब यह नहीं कि निवेश प्रतिबंधित है — इसका मतलब है कि फ़ाइल पर मौजूद नियमों से पात्रता निर्धारित नहीं की जा सकती।';
  }
  if (args.unresolved) {
    if (args.hasRestriction) {
      return 'मेल खाते नियम परस्पर विरोधी मार्गदर्शन देते हैं, जिसमें संभावित देश-विशिष्ट प्रतिबंध शामिल है। निवेश निर्णय से पहले इस मामले की हमारी अनुपालन टीम द्वारा मैनुअल समीक्षा आवश्यक है।';
    }
    if (args.hasVerification) {
      return 'मेल खाते नियम परस्पर विरोधी मार्गदर्शन देते हैं। अधिकृत वित्तीय संस्थान से अतिरिक्त सत्यापन आवश्यक है।';
    }
    return 'मेल खाते नियम परस्पर विरोधी मार्गदर्शन देते हैं। इस मामले को मैनुअल समीक्षा के लिए चिह्नित किया गया है।';
  }
  switch (args.outcome) {
    case 'POTENTIALLY_ELIGIBLE':
      return 'सामान्य नियमों से लगता है कि यह निवेश आपके लिए उपलब्ध हो सकता है, नीचे दी गई शर्तों और खाता आवश्यकताओं के अधीन।';
    case 'POTENTIAL_RESTRICTION':
      return 'कोई संबंधित नियम या देश-विशिष्ट सीमा लागू हो सकती है। कृपया प्रतिबंध विवरण समीक्षा करें और आगे बढ़ने से पहले अधिकृत वित्तीय संस्थान से पुष्टि करें।';
    case 'VERIFICATION_REQUIRED':
      return 'पात्रता निर्धारित करने से पहले अधिकृत वित्तीय संस्थान से अधिक जानकारी या पुष्टि आवश्यक है।';
    case 'INSUFFICIENT_INFO':
      return 'उपलब्ध नियम विश्वसनीय रूप से पात्रता निर्धारित करने के लिए पर्याप्त जानकारी नहीं देते।';
    default:
      return 'उपलब्ध नियमों से पात्रता निर्धारित नहीं की जा सकी।';
  }
}

// ---------------------------------------------------------------------------
// Rule explanations (Hindi), keyed by ruleId; loop-generated rules are
// produced from the same country templates as the English data.
// ---------------------------------------------------------------------------

const COUNTRY_HI: Record<string, string> = {
  UnitedStates: 'संयुक्त राज्य अमेरिका',
  UnitedKingdom: 'यूनाइटेड किंगडम',
  UnitedArabEmirates: 'संयुक्त अरब अमीरात',
  Canada: 'कनाडा',
  Australia: 'ऑस्ट्रेलिया',
  Singapore: 'सिंगापुर',
  Other: 'अन्य',
};

const SINGLES_HI: Record<string, string> = {
  'MF-US-001':
    'अमेरिका-आधारित NRI सामान्यतः NRE या NRO खाते के माध्यम से भारतीय म्युचुअल फंड में निवेश कर सकते हैं। कुछ फंड हाउस अमेरिकी व्यक्तियों के लिए अतिरिक्त FATCA/CRS दस्तावेज़ लागू करते हैं और कुछ योजनाओं को प्रतिबंधित कर सकते हैं।',
  'MF-US-OCI-001':
    'अमेरिका-आधारित OCI कार्डधारकों के साथ भारतीय म्युचुअल फंड निवेश के लिए सामान्यतः NRI जैसा व्यवहार होता है, फंड-हाउस और KYC आवश्यकताओं के अधीन।',
  'MF-UK-001': 'UK-आधारित NRI सामान्यतः NRE/NRO खातों के माध्यम से भारतीय म्युचुअल फंड में निवेश कर सकते हैं।',
  'MF-AE-001': 'UAE-आधारित NRI सामान्यतः NRE/NRO खातों के माध्यम से भारतीय म्युचुअल फंड में निवेश कर सकते हैं।',
  'MF-CA-001':
    'कनाडा-निवासी NRI भारतीय म्युचुअल फंड में निवेश कर सकते हैं, लेकिन कुछ फंड हाउस CRS के तहत कनाडाई निवासियों के लिए अतिरिक्त उचित परिश्रम लागू करते हैं; फंड हाउस से सत्यापन अनुशंसित है।',
  'MF-AU-001': 'ऑस्ट्रेलिया-आधारित NRI सामान्यतः NRE/NRO खातों के माध्यम से भारतीय म्युचुअल फंड में निवेश कर सकते हैं।',
  'MF-SG-001': 'सिंगापुर-आधारित NRI सामान्यतः NRE/NRO खातों के माध्यम से भारतीय म्युचुअल फंड में निवेश कर सकते हैं।',
  'MF-OTHER-001':
    'स्पष्ट रूप से शामिल न किए गए देशों के लिए, फ़ाइल पर मौजूद नियमों से पात्रता निर्धारित नहीं की जा सकती। फंड हाउस और अपने बैंक से पुष्टि करें।',
  'MF-OCI-ANY-001':
    'OCI कार्डधारकों के साथ भारतीय म्युचुअल फंड निवेश के लिए सामान्यतः NRI जैसा व्यवहार होता है, फंड-हाउस और KYC आवश्यकताओं के अधीन।',
  'EQ-US-001':
    'अमेरिका-आधारित NRI भारतीय सूचीबद्ध इक्विटी में NRI डीमैट और ट्रेडिंग खाते के माध्यम से निवेश कर सकते हैं। PIS अनुमोदन और अतिरिक्त प्रकटीकरण लागू हो सकते हैं; SEBI-पंजीकृत ब्रोकर से पुष्टि आवश्यक है।',
  'EQ-UK-001':
    'UK-आधारित NRI भारतीय सूचीबद्ध इक्विटी में NRI डीमैट और ट्रेडिंग खाते के माध्यम से निवेश कर सकते हैं। प्रत्यावर्तनीय निवेशों के लिए PIS लागू हो सकता है।',
  'EQ-AE-001': 'UAE-आधारित NRI भारतीय सूचीबद्ध इक्विटी में NRI डीमैट और ट्रेडिंग खाते के माध्यम से निवेश कर सकते हैं।',
  'EQ-CA-001':
    'कनाडा-निवासी NRI भारतीय सूचीबद्ध इक्विटी में निवेश कर सकते हैं, ब्रोकर उचित परिश्रम और CRS के अधीन; SEBI-पंजीकृत ब्रोकर से सत्यापन आवश्यक है।',
  'EQ-AU-001': 'ऑस्ट्रेलिया-आधारित NRI भारतीय सूचीबद्ध इक्विटी में NRI डीमैट और ट्रेडिंग खाते के माध्यम से निवेश कर सकते हैं।',
  'EQ-SG-001': 'सिंगापुर-आधारित NRI भारतीय सूचीबद्ध इक्विटी में NRI डीमैट और ट्रेडिंग खाते के माध्यम से निवेश कर सकते हैं।',
  'EQ-OTHER-RESTRICTED-001':
    'जो निवेशक न NRI हैं न OCI, उन्हें भारतीय सूचीबद्ध इक्विटी में सीधे निवेश पर प्रतिबंधों का सामना करना पड़ सकता है। पात्रता अनिश्चित है और सत्यापन आवश्यक है।',
  'EQ-OCI-ANY-001':
    'OCI कार्डधारकों के साथ भारतीय सूचीबद्ध इक्विटी निवेश के लिए सामान्यतः NRI जैसा व्यवहार होता है, डीमैट और PIS आवश्यकताओं के अधीन।',
  'ETF-OCI-ANY-001': 'OCI कार्डधारक सामान्यतः NRI डीमैट और ट्रेडिंग खाते के माध्यम से भारतीय ETF में निवेश कर सकते हैं।',
  'FD-OCI-ANY-001': 'OCI कार्डधारक सामान्यतः भारतीय बैंकों में NRE, NRO या FCNR सावधि जमा खोल सकते हैं।',
  'RE-ANY-001':
    'NRI सामान्यतः भारत में आवासीय और वाणिज्यिक संपत्ति खरीद सकते हैं, लेकिन कृषि भूमि, बागान संपत्ति या फार्महाउस की खरीद प्रतिबंधित है। बिक्री आय का प्रत्यावर्तन FEMA शर्तों के अधीन है।',
  'RE-OCI-001':
    'OCI कार्डधारक सामान्यतः भारत में आवासीय और वाणिज्यिक संपत्ति खरीद सकते हैं, कृषि भूमि पर समान प्रतिबंधों के अधीन।',
  'GFT-ANY-001':
    'GIFT City IFSC उत्पाद घरेलू भारतीय निवेशों से अलग विनियमित होते हैं। पात्रता, KYC और प्रत्यावर्तन विशिष्ट उत्पाद और IFSC ढांचे पर निर्भर करता है।',
  'GFT-OCI-001': 'OCI कार्डधारक IFSC ढांचे और उत्पाद-विशिष्ट पात्रता के अधीन GIFT City IFSC उत्पादों में निवेश कर सकते हैं।',
  'RE-AG-001':
    'प्रस्तावित: 2027 से कुछ राज्यों में कृषि भूमि खरीदने से NRI प्रतिबंधित हो सकते हैं। राज्य-स्तरीय नियम समीक्षा अधीन हैं।',
  'FD-TAX-001':
    'प्रस्तावित: अमेरिका-आधारित NRI को $10,000 से अधिक NRO सावधि जमा ब्याज पर अतिरिक्त FATCA रिपोर्टिंग का सामना करना पड़ सकता है। IRS मार्गदर्शन लंबित है।',
};

function loopExplanationHi(ruleId: string): string | undefined {
  const match = ruleId.match(/^(ETF|IPO|GSEC|FD|REIT)-([A-Za-z]+)-001$/);
  if (!match) return undefined;
  const [, prefix, countryKey] = match;
  const country = COUNTRY_HI[countryKey] ?? countryKey;
  const extra = ruleId.includes('UnitedStates') || ruleId.includes('Canada');
  switch (prefix) {
    case 'ETF':
      return `${country}-आधारित NRI सामान्यतः NRI डीमैट और ट्रेडिंग खाते के माध्यम से भारतीय ETF में निवेश कर सकते हैं।${extra ? ' अतिरिक्त उचित परिश्रम लागू हो सकता है; ब्रोकर सत्यापन अनुशंसित।' : ''}`;
    case 'IPO':
      return `${country}-आधारित NRI ASBA का उपयोग करके NRE/NRO डीमैट खाते के माध्यम से भारतीय IPO के लिए आवेदन कर सकते हैं।${extra ? ' ब्रोकर/मध्यस्थ से अतिरिक्त सत्यापन अनुशंसित।' : countryKey === 'Other' ? ' पात्रता फ़ाइल पर मौजूद नियमों से निर्धारित नहीं की जा सकती।' : ''}`;
    case 'GSEC':
      return `${country}-आधारित NRI सामान्यतः FEMA और RBI सीमाओं के अधीन भारतीय सरकारी प्रतिभूतियों में निवेश कर सकते हैं।`;
    case 'FD':
      return `${country}-आधारित NRI सामान्यतः भारतीय बैंकों में NRE, NRO या FCNR सावधि जमा खोल सकते हैं, बैंक की KYC और दस्तावेज़ आवश्यकताओं के अधीन।`;
    case 'REIT':
      return `${country}-आधारित NRI सामान्यतः NRI डीमैट और ट्रेडिंग खाते के माध्यम से SEBI-पंजीकृत REIT और InvIT में निवेश कर सकते हैं।`;
    default:
      return undefined;
  }
}

export function hindiRuleExplanation(ruleId: string): string | undefined {
  return SINGLES_HI[ruleId] ?? loopExplanationHi(ruleId);
}

// ---------------------------------------------------------------------------
// Category-level guidance fields (Hindi), keyed by category name.
// ---------------------------------------------------------------------------

export interface CategoryFieldsHi {
  conditionsDetail: string;
  accountType: string;
  documentation: string;
  repatriation: string;
  taxConsiderations: string;
}

const CATEGORY_HI: Record<string, CategoryFieldsHi> = {
  'Indian Mutual Funds': {
    conditionsDetail: 'SEBI-पंजीकृत म्युचुअल फंडों पर लागू। फंड-हाउस ऑनबोर्डिंग नीतियां देश अनुसार भिन्न होती हैं।',
    accountType: 'NRE या NRO खाता',
    documentation: 'PAN, पासपोर्ट, विदेशी पता प्रमाण, KYC',
    repatriation: 'NRE आधार पर निवेशित होने पर प्रत्यावर्तनीय; NRO आय सीमाओं के अधीन',
    taxConsiderations: 'भारतीय पूंजीगत लाभ कर लागू हो सकता है; मोचन पर TDS काटा जा सकता है। निवास देश का कर अलग से सत्यापित करें।',
  },
  'Listed Indian Equities': {
    conditionsDetail: 'NSE/BSE-सूचीबद्ध इक्विटी पर लागू। प्रत्यावर्तनीय निवेशों के लिए PIS अनुमोदन आवश्यक हो सकता है।',
    accountType: 'NRE (प्रत्यावर्तनीय) या NRO (अप्रत्यावर्तनीय) + NRI डीमैट व ट्रेडिंग खाता',
    documentation: 'PAN, PIS अनुमति पत्र (जहां लागू), पासपोर्ट, विदेशी पता प्रमाण, FATCA घोषणा',
    repatriation: 'NRE/PIS मार्ग से प्रत्यावर्तनीय; NRO से अप्रत्यावर्तनीय',
    taxConsiderations: 'भारत में पूंजीगत लाभ कर लागू हो सकता है; बिक्री पर TDS लग सकता है। निवास देश का कर भी लागू हो सकता है।',
  },
  'Exchange-Traded Funds (ETFs)': {
    conditionsDetail: 'भारतीय एक्सचेंजों पर सूचीबद्ध सूचकांक और कमोडिटी ETF पर लागू।',
    accountType: 'NRE/NRO खाता + NRI डीमैट खाता',
    documentation: 'PAN, पासपोर्ट, विदेशी पता प्रमाण, KYC, FATCA घोषणा (जहां लागू)',
    repatriation: 'सूचीबद्ध इक्विटी जैसा — NRE/NRO आधार पर निर्भर',
    taxConsiderations: 'भारतीय पूंजीगत लाभ कर लागू हो सकता है; TDS काटा जा सकता है।',
  },
  IPOs: {
    conditionsDetail: 'भारतीय कंपनियों के प्रारंभिक सार्वजनिक प्रस्तावों पर लागू।',
    accountType: 'NRE/NRO खाता + NRI डीमैट खाता',
    documentation: 'PAN, पासपोर्ट, विदेशी पता प्रमाण, KYC, जहां लागू ASBA/UPI मैंडेट',
    repatriation: 'FEMA और आवंटन शर्तों के अधीन',
    taxConsiderations: 'सूचीकरण लाभ पर पूंजीगत लाभ कर लागू हो सकता है; TDS लग सकता है।',
  },
  'Government Securities and Bonds': {
    conditionsDetail: 'भारतीय सरकारी बांड और प्रतिभूतियों पर लागू (जहां पात्र हों, Sovereign Gold Bonds सहित)।',
    accountType: 'NRE/NRO खाता + डीमैट खाता (जहां डीमैट में रखा गया हो)',
    documentation: 'PAN, पासपोर्ट, विदेशी पता प्रमाण, KYC',
    repatriation: 'FEMA के तहत उपकरण और मार्ग अनुसार भिन्न',
    taxConsiderations: 'ब्याज आय भारत में कर योग्य है; पूंजीगत लाभ नियम उपकरण और धारण अवधि पर निर्भर हैं।',
  },
  'Fixed Deposits': {
    conditionsDetail: 'भारतीय बैंकों में NRE, NRO और FCNR सावधि जमा पर लागू।',
    accountType: 'NRE, NRO या FCNR खाता',
    documentation: 'PAN, पासपोर्ट, विदेशी पता प्रमाण, KYC',
    repatriation: 'NRE/FCNR जमा प्रत्यावर्तनीय हैं; NRO जमा प्रत्यावर्तन सीमाओं के अधीन',
    taxConsiderations: 'NRE ब्याज सामान्यतः भारत में कर-मुक्त है; NRO ब्याज कर योग्य है और TDS लग सकता है।',
  },
  'Real Estate': {
    conditionsDetail: 'भारत में आवासीय और वाणिज्यिक अचल संपत्ति पर लागू। कृषि भूमि, बागान संपत्ति और फार्महाउस सामान्यतः प्रतिबंधित हैं।',
    accountType: 'बिक्री आय के लिए सामान्यतः NRO खाता',
    documentation: 'PAN, पासपोर्ट, OCI कार्ड (यदि लागू), पता प्रमाण, बिक्री समझौता, बैंक प्रमाणपत्र',
    repatriation: 'बिक्री आय का प्रत्यावर्तन FEMA सीमाओं और दस्तावेज़ों के अधीन',
    taxConsiderations: 'NRI द्वारा संपत्ति बिक्री पर पूंजीगत लाभ कर और TDS लागू हो सकता है; कर पेशेवर से सत्यापित करें।',
  },
  'REITs and InvITs': {
    conditionsDetail: 'भारतीय एक्सचेंजों पर सूचीबद्ध SEBI-पंजीकृत रियल एस्टेट निवेश ट्रस्ट और इंफ्रास्ट्रक्चर निवेश ट्रस्ट पर लागू।',
    accountType: 'NRE/NRO खाता + NRI डीमैट खाता',
    documentation: 'PAN, पासपोर्ट, विदेशी पता प्रमाण, KYC, डीमैट खाता विवरण',
    repatriation: 'संरचना अनुसार भिन्न; NRE/NRO आधार पर निर्भर',
    taxConsiderations: 'REIT/InvIT वितरण और पूंजीगत लाभ का कर उपचार जटिल हो सकता है; कर पेशेवर से सत्यापित करें।',
  },
  'GIFT City Investment Products': {
    conditionsDetail: 'GIFT City (Gujarat International Finance Tec-City) में IFSC-विनियमित निवेश उत्पादों पर लागू।',
    accountType: 'IFSC-अनुपालन खाता + मध्यस्थ KYC',
    documentation: 'IFSC-विनियमित मध्यस्थ अनुसार KYC, पासपोर्ट, पता प्रमाण',
    repatriation: 'IFSC और FEMA नियमों के अधीन',
    taxConsiderations: 'IFSC उत्पादों का कर उपचार घरेलू निवेशों से भिन्न हो सकता है; कर पेशेवर से सत्यापित करें।',
  },
};

export function hindiCategoryFields(categoryName: string): CategoryFieldsHi | undefined {
  return CATEGORY_HI[categoryName];
}

// ---------------------------------------------------------------------------
// Goal suggestions
// ---------------------------------------------------------------------------

export function goalSuggestion(
  lang: ServerLang,
  horizon: 'SHORT' | 'MEDIUM' | 'LONG'
): string {
  if (lang !== 'hi') {
    return horizon === 'SHORT'
      ? 'Short horizon: favor capital preservation (deposits, liquid/short-duration debt). Market-linked options carry sequencing risk you cannot wait out.'
      : horizon === 'MEDIUM'
        ? 'Medium horizon: a balanced mix (hybrid funds, debt laddering) is typically considered; check eligibility and tax treatment per category.'
        : 'Long horizon: equity exposure has time to compound. Review the category-level eligibility for your country and residency before investing.';
  }
  return horizon === 'SHORT'
    ? 'कम अवधि: पूंजी संरक्षण को प्राथमिकता दें (जमा, तरल/अल्पकालिक ऋण)। बाज़ार-जुड़े विकल्पों में अनुक्रम जोखिम होता है जिसका इंतज़ार नहीं किया जा सकता।'
    : horizon === 'MEDIUM'
      ? 'मध्यम अवधि: संतुलित मिश्रण (हाइब्रिड फंड, ऋण लैडरिंग) सामान्यतः विचार किया जाता है; श्रेणी अनुसार पात्रता और कर उपचार जांचें।'
      : 'लंबी अवधि: इक्विटी एक्सपोज़र को बढ़ने का समय मिलता है। निवेश से पहले अपने देश और निवास के लिए श्रेणी-स्तरीय पात्रता समीक्षा करें।';
}

// ---------------------------------------------------------------------------
// Compliance calendar (Hindi by event id; dynamic titles handled by pattern)
// ---------------------------------------------------------------------------

const CALENDAR_HI: Record<string, { title: string; description: string }> = {
  'itr-filing': {
    title: 'आयकर रिटर्न (ITR) दाखिला',
    description:
      'पिछले वित्तीय वर्ष के लिए अपना भारतीय आयकर रिटर्न दाखिल करें। भारतीय आय (पूंजीगत लाभ, किराया, ब्याज) वाले NRI सामान्यतः ITR-2 या ITR-3 दाखिल करते हैं।',
  },
  'itr-belated': {
    title: 'विलंबित रिटर्न समय-सीमा',
    description:
      'पिछले वित्तीय वर्ष के लिए विलंब शुल्क सहित विलंबित रिटर्न की अंतिम तिथि, विस्तार के अधीन।',
  },
  'remittance-15ca-15cb': {
    title: 'प्रत्यावर्तन से पहले फॉर्म 15CA / 15CB',
    description:
      'NRO खाते से धन भेजने से पहले, ऑनलाइन फॉर्म 15CA दाखिल करें और जहां आवश्यक हो चार्टर्ड अकाउंटेंट से फॉर्म 15CB प्राप्त करें।',
  },
  'trc-renewal': {
    title: 'कर निवास प्रमाणपत्र (TRC) नवीनीकरण',
    description:
      'प्रत्येक वर्ष अपना TRC नवीनीकृत करें और भारतीय आय पर DTAA लाभ लेने से पहले फॉर्म 10F तैयार रखें।',
  },
  'fatca-crs-update': {
    title: 'FATCA/CRS घोषणा अपडेट',
    description:
      'जब भी आपका निवास देश या स्थिति बदले, अपने बैंक/ब्रोकर कर-निवास घोषणा को अपडेट करें।',
  },
  'residential-status-review': {
    title: 'अपनी भारतीय निवास स्थिति फिर जांचें',
    description:
      'NRI/RNOR/ROR स्थिति आपके भारतीय कर दायरे को बदलती है। प्रत्येक वित्तीय वर्ष निवास-दिन सीमाएं समीक्षा करें।',
  },
  'nre-nro-check': {
    title: 'NRE/NRO खाता और FEMA वर्गीकरण जांच',
    description:
      'पुष्टि करें कि कौन से खाते प्रत्यावर्तनीय (NRE) हैं बनाम कर प्रमाण के बिना अप्रत्यावर्तनीय (NRO), और बैंक रिकॉर्ड अद्यतन रखें।',
  },
};

const CALENDAR_DESC_HI =
  'केवल सलाहकारी कैलेंडर। वैधानिक तिथियां बढ़ाई या बदली जा सकती हैं और आप पर लागू न हों। भारत के आयकर विभाग या योग्य कर पेशेवर से सत्यापित करें।';

export function localizeCalendarEvent(
  lang: ServerLang,
  event: { id: string; title: string; description: string }
): { title: string; description: string } {
  if (lang !== 'hi') return { title: event.title, description: event.description };
  const known = CALENDAR_HI[event.id];
  if (known) return known;
  if (event.id.startsWith('advance-tax-')) {
    return {
      title: event.title.replace('Advance tax', 'अग्रिम कर'),
      description:
        'यदि आपका भारतीय कर दायित्व सीमा से अधिक है तो संचयी अग्रिम कर किस्त। किराया, लाभांश और पूंजीगत लाभ सामान्यतः इसमें आते हैं।',
    };
  }
  if (event.id.startsWith('tds-review-')) {
    return {
      title: event.title.replace('TDS statement / Form 26AS review', 'TDS विवरण / फॉर्म 26AS समीक्षा'),
      description:
        'अपनी भारतीय आय पर कटा TDS फॉर्म 26AS/AIS से मिलाएं और विदेशी कर क्रेडिट के लिए फॉर्म 16A प्रमाणपत्र एकत्र करें।',
    };
  }
  if (event.id === 'foreign-tax-credit') {
    return {
      title: event.title.replace('Foreign tax credit filing in', 'में विदेशी कर क्रेडिट दाखिला'),
      description:
        'अपने गृह-देश रिटर्न पर भारतीय भुगतान कर का क्रेडिट लें। समय-सीमाएं आपके निवास देश पर निर्भर हैं।',
    };
  }
  return { title: event.title, description: event.description };
}

export function calendarDisclaimer(lang: ServerLang): string {
  return lang === 'hi'
    ? CALENDAR_DESC_HI
    : 'Advisory calendar only. Statutory dates can be extended or changed and may not apply to you. Verify with the Income Tax Department of India or a qualified tax professional.';
}
