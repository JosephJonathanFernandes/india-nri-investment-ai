/**
 * Capital gains & repatriation report.
 *
 * Computes per-lot holding-period classification and illustrative Indian
 * capital-gains tax with a versioned rates table. Every figure is an
 * educational estimate, never a tax computation: rates change frequently and
 * set-off, indexation, surcharge, DTAA relief and residence-country tax are
 * intentionally not modeled. Assumptions and limitations are returned with
 * every report so the UI can display them.
 */

export type AssetType =
  | 'EQUITY_MF'
  | 'LISTED_EQUITY'
  | 'DEBT_MF'
  | 'PROPERTY'
  | 'FIXED_DEPOSIT'
  | 'OTHER';

export interface CapitalGainsLotInput {
  label?: string;
  assetType: AssetType;
  purchaseValue: number;
  saleValue: number;
  purchaseDate: string;
  saleDate: string;
  expenses?: number;
  tdsPaid?: number;
}

export interface CapitalGainsInput {
  lots: CapitalGainsLotInput[];
  countryOfTaxResidence?: string;
  financialYear?: string;
}

export type HoldingClass = 'SHORT_TERM' | 'LONG_TERM' | 'SLAB';

export interface LotResult {
  label: string;
  assetType: AssetType;
  holdingDays: number;
  holdingMonths: number;
  classification: HoldingClass;
  gain: number;
  rateLabel: string;
  notes: string[];
}

export interface CapitalGainsTotals {
  proceeds: number;
  cost: number;
  netGains: number;
  shortTermEquityGains: number;
  longTermEquityGains: number;
  longTermPropertyGains: number;
  slabTaxedGains: number;
  equityLtcgExemption: number;
  taxableLongTermEquity: number;
  estimatedTaxBeforeCess: number;
  cess: number;
  estimatedTax: number;
  tdsPaid: number;
  netTaxPayable: number;
}

export interface CapitalGainsReport {
  version: string;
  available: boolean;
  financialYear: string | null;
  lots: LotResult[];
  totals: CapitalGainsTotals;
  dtaa: { country: string | null; note: string; documents: string[] };
  repatriation: {
    accountRoute: string;
    steps: string[];
    documents: string[];
    limits: string;
  };
  assumptions: string[];
  limitations: string[];
}

import type { ServerLang } from './serverI18n';

const VERSION = '2026.1-illustrative';

/**
 * Illustrative reference points only. These are NOT authoritative rates:
 * verify current law with the Income Tax Department of India.
 */
const RATES = {
  equityLtMonths: 12,
  propertyLtMonths: 24,
  debtLtMonths: 24,
  equityStcgPercent: 20,
  equityLtcgPercent: 12.5,
  equityLtcgExemption: 125000,
  propertyLtcgPercent: 12.5,
  cessPercent: 4,
};

const ASSET_LABELS: Record<AssetType, string> = {
  EQUITY_MF: 'Equity mutual fund',
  LISTED_EQUITY: 'Listed equity shares',
  DEBT_MF: 'Debt mutual fund',
  PROPERTY: 'Property',
  FIXED_DEPOSIT: 'Fixed deposit',
  OTHER: 'Other asset',
};

function monthsBetween(start: Date, end: Date): number {
  const days = Math.max(0, Math.round((end.getTime() - start.getTime()) / 86400000));
  return days / 30.4375;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function buildCapitalGainsReport(
  input: CapitalGainsInput,
  lang: ServerLang = 'en'
): CapitalGainsReport {
  const L = (en: string, hi: string): string => (lang === 'hi' ? hi : en);
  const lotResults: LotResult[] = [];

  let stEquity = 0;
  let ltEquity = 0;
  let ltProperty = 0;
  let slabGains = 0;
  let proceeds = 0;
  let cost = 0;
  let tdsPaid = 0;
  let hasSlabLots = false;

  for (const lot of input.lots) {
    const purchase = new Date(lot.purchaseDate);
    const sale = new Date(lot.saleDate);
    const validDates = !isNaN(purchase.getTime()) && !isNaN(sale.getTime());
    const holdingMonths = validDates ? monthsBetween(purchase, sale) : 0;
    const holdingDays = Math.round(holdingMonths * 30.4375);
    const expenses = lot.expenses ?? 0;
    const gain = round2(lot.saleValue - lot.purchaseValue - expenses);

    const isEquity = lot.assetType === 'EQUITY_MF' || lot.assetType === 'LISTED_EQUITY';
    const isProperty = lot.assetType === 'PROPERTY';
    const isSlab =
      lot.assetType === 'DEBT_MF' ||
      lot.assetType === 'FIXED_DEPOSIT' ||
      lot.assetType === 'OTHER';

    let classification: HoldingClass;
    let rateLabel: string;
    const notes: string[] = [];

    if (isEquity) {
      classification = holdingMonths >= RATES.equityLtMonths ? 'LONG_TERM' : 'SHORT_TERM';
      rateLabel =
        classification === 'LONG_TERM'
          ? L(
              `Long-term equity (illustrative ${RATES.equityLtcgPercent}%, exemption applied on aggregate)`,
              `दीर्घकालिक इक्विटी (दर्शनीय ${RATES.equityLtcgPercent}%, छूट कुल पर लागू)`
            )
          : L(
              `Short-term equity (illustrative ${RATES.equityStcgPercent}%)`,
              `अल्पकालिक इक्विटी (दर्शनीय ${RATES.equityStcgPercent}%)`
            );
      if (classification === 'LONG_TERM') ltEquity += gain;
      else stEquity += gain;
    } else if (isProperty) {
      classification = holdingMonths >= RATES.propertyLtMonths ? 'LONG_TERM' : 'SHORT_TERM';
      rateLabel =
        classification === 'LONG_TERM'
          ? L(
              `Long-term property (illustrative ${RATES.propertyLtcgPercent}%)`,
              `दीर्घकालिक संपत्ति (दर्शनीय ${RATES.propertyLtcgPercent}%)`
            )
          : L('Short-term property (slab rates apply)', 'अल्पकालिक संपत्ति (slab दरें लागू)');
      if (classification === 'LONG_TERM') ltProperty += gain;
      else {
        slabGains += gain;
        hasSlabLots = true;
        notes.push(
          L(
            'Short-term property gains are taxed at slab rates, not computed here.',
            'अल्पकालिक संपत्ति लाभ slab दरों पर कर योग्य हैं, यहां गणना नहीं की गई।'
          )
        );
      }
    } else if (isSlab) {
      classification = holdingMonths >= RATES.debtLtMonths ? 'SLAB' : 'SLAB';
      rateLabel = L('Taxed at slab rates (not computed)', 'slab दरों पर कर योग्य (गणना नहीं)');
      slabGains += gain;
      hasSlabLots = true;
      notes.push(
        L(
          'Debt, deposits and other assets are largely taxed at slab rates under current rules; holding-period benefits have changed repeatedly and are not modeled.',
          'ऋण, जमा और अन्य संपत्तियां वर्तमान नियमों में मुख्यतः slab दरों पर कर योग्य हैं; धारण-अवधि लाभ बार-बार बदले हैं और मॉडल नहीं किए गए।'
        )
      );
    } else {
      classification = 'SLAB';
      rateLabel = L('Unrecognized asset type', 'अमान्यता प्राप्त संपत्ति प्रकार');
      hasSlabLots = true;
    }

    if (!validDates) {
      notes.push(
        L(
          'Purchase or sale date was invalid, so holding-period classification may be wrong.',
          'खरीद या बिक्री तिथि अमान्य थी, इसलिए धारण-अवधि वर्गीकरण गलत हो सकता है।'
        )
      );
    }
    if (gain < 0) {
      notes.push(
        L(
          'Loss-making lot: set-off and carry-forward rules apply and are not modeled.',
          'हानि वाला लॉट: सेट-ऑफ और आगे ले जाने के नियम लागू होते हैं और मॉडल नहीं किए गए।'
        )
      );
    }

    lotResults.push({
      label: lot.label || `${ASSET_LABELS[lot.assetType]} lot`,
      assetType: lot.assetType,
      holdingDays,
      holdingMonths: round2(holdingMonths),
      classification,
      gain,
      rateLabel,
      notes,
    });

    proceeds += lot.saleValue;
    cost += lot.purchaseValue + expenses;
    tdsPaid += lot.tdsPaid ?? 0;
  }

  const stTaxable = Math.max(0, stEquity);
  const ltEquityAfterExemption = Math.max(0, ltEquity - RATES.equityLtcgExemption);
  const ltPropertyTaxable = Math.max(0, ltProperty);

  const stTax = stTaxable * (RATES.equityStcgPercent / 100);
  const ltEquityTax = ltEquityAfterExemption * (RATES.equityLtcgPercent / 100);
  const ltPropertyTax = ltPropertyTaxable * (RATES.propertyLtcgPercent / 100);
  const taxBeforeCess = stTax + ltEquityTax + ltPropertyTax;
  const cess = taxBeforeCess * (RATES.cessPercent / 100);
  const totalTax = taxBeforeCess + cess;

  const totals: CapitalGainsTotals = {
    proceeds: round2(proceeds),
    cost: round2(cost),
    netGains: round2(proceeds - cost),
    shortTermEquityGains: round2(stEquity),
    longTermEquityGains: round2(ltEquity),
    longTermPropertyGains: round2(ltProperty),
    slabTaxedGains: round2(slabGains),
    equityLtcgExemption: RATES.equityLtcgExemption,
    taxableLongTermEquity: round2(ltEquityAfterExemption),
    estimatedTaxBeforeCess: round2(taxBeforeCess),
    cess: round2(cess),
    estimatedTax: round2(totalTax),
    tdsPaid: round2(tdsPaid),
    netTaxPayable: round2(Math.max(0, totalTax - tdsPaid)),
  };

  const country = input.countryOfTaxResidence ?? null;
  const dtaa = {
    country,
    note: country
      ? L(
          `${country} may tax your worldwide income including these Indian gains, and may offer a foreign tax credit for Indian tax paid under the India–${country} treaty, if one applies. Treaty relief in India generally requires a Tax Residency Certificate and Form 10F. We do not compute treaty benefits or foreign tax.`,
          `${country} आपकी विश्वव्यापी आय पर कर लगा सकता है, इन भारतीय लाभों सहित, और भारत–${country} संधि लागू होने पर भारतीय भुगतान कर के लिए विदेशी कर क्रेडिट दे सकता है। भारत में संधि राहत के लिए सामान्यतः कर निवास प्रमाणपत्र और फॉर्म 10F आवश्यक है। हम संधि लाभ या विदेशी कर गणना नहीं करते।`
        )
      : L(
          'No country of tax residence provided. A foreign tax credit may be available in your country of residence for Indian tax paid under an applicable DTAA.',
          'कोई कर निवास देश नहीं दिया गया। लागू DTAA के तहत भारतीय भुगतान कर के लिए आपके निवास देश में विदेशी कर क्रेडिट उपलब्ध हो सकता है।'
        ),
    documents: [
      L('Tax Residency Certificate (TRC) from your country of residence', 'आपके निवास देश से कर निवास प्रमाणपत्र (TRC)'),
      L('Form 10F (if required for treaty benefits)', 'फॉर्म 10F (संधि लाभ के लिए आवश्यक हो तो)'),
      L('Proof of Indian tax paid / TDS certificates (Form 16A, Form 26AS)', 'भारतीय भुगतान कर का प्रमाण / TDS प्रमाणपत्र (फॉर्म 16A, फॉर्म 26AS)'),
      L('Capital gains computation statement', 'पूंजीगत लाभ गणना विवरण'),
    ],
  };

  const repatriation = {
    accountRoute: L(
      'Sale proceeds credited to an NRE account are generally repatriable; proceeds in an NRO account require tax evidence before outward remittance.',
      'NRE खाते में जमा बिक्री आय सामान्यतः प्रत्यावर्तनीय है; NRO खाते की आय के लिए बाहरी प्रेषण से पहले कर प्रमाण आवश्यक है।'
    ),
    steps: [
      L(
        'Confirm whether proceeds are credited to an NRE (repatriable) or NRO (non-repatriable without tax evidence) account.',
        'पुष्टि करें कि आय NRE (प्रत्यावर्तनीय) या NRO (कर प्रमाण के बिना अप्रत्यावर्तनीय) खाते में जमा होगी।'
      ),
      L(
        'For NRO proceeds: settle or provide for Indian taxes and obtain a CA certificate (Form 15CB) where required.',
        'NRO आय के लिए: भारतीय कर निपटाएं या प्रावधान करें और जहां आवश्यक हो CA प्रमाणपत्र (फॉर्म 15CB) प्राप्त करें।'
      ),
      L(
        'File Form 15CA online with the Income Tax Department before remittance.',
        'प्रेषण से पहले आयकर विभाग के साथ ऑनलाइन फॉर्म 15CA दाखिल करें।'
      ),
      L(
        'Submit the bank’s outward remittance request with supporting documents and the 15CA/15CB reference.',
        'सहायक दस्तावेज़ों और 15CA/15CB संदर्भ के साथ बैंक का बाहरी प्रेषण अनुरोध जमा करें।'
      ),
      L(
        'Keep TDS certificates, the gains computation, and purchase/sale documents for your records and for your home-country return.',
        'अपने रिकॉर्ड और गृह-देश रिटर्न के लिए TDS प्रमाणपत्र, लाभ गणना और खरीद/बिक्री दस्तावेज़ रखें।'
      ),
    ],
    documents: [
      L('PAN card', 'PAN कार्ड'),
      L('Form 15CA acknowledgment and Form 15CB CA certificate', 'फॉर्म 15CA पावती और फॉर्म 15CB CA प्रमाणपत्र'),
      L('TDS certificates (Form 16A) and Form 26AS tax credit statement', 'TDS प्रमाणपत्र (फॉर्म 16A) और फॉर्म 26AS कर क्रेडिट विवरण'),
      L('Bank statements for the NRE/NRO accounts', 'NRE/NRO खातों के बैंक विवरण'),
      L('Purchase and sale documents (contract notes, deeds, statements)', 'खरीद और बिक्री दस्तावेज़ (अनुबंध नोट, विलेख, विवरण)'),
      L('Tax Residency Certificate and Form 10F if claiming DTAA benefits', 'DTAA लाभ लेने पर कर निवास प्रमाणपत्र और फॉर्म 10F'),
    ],
    limits: L(
      'Outward remittance from an NRO account is generally subject to the USD 1 million per financial year scheme limit. Confirm the current limit and documentation with your bank.',
      'NRO खाते से बाहरी प्रेषण सामान्यतः प्रति वित्तीय वर्ष USD 1 मिलियन योजना सीमा के अधीन है। वर्तमान सीमा और दस्तावेज़ अपने बैंक से पुष्टि करें।'
    ),
  };

  const assumptions = [
    L('All amounts are in INR and illustrative.', 'सभी राशियां INR में और दर्शनीय हैं।'),
    L(
      `Rates reference version ${VERSION}; classification assumes the lot was held in the account specified by the dates provided.`,
      `दरें संस्करण ${VERSION} संदर्भित हैं; वर्गीकरण मानता है कि लॉट दी गई तिथियों में निर्दिष्ट खाते में रखा था।`
    ),
    L(
      'The equity LTCG exemption is applied once across all long-term equity lots in this report.',
      'इक्विटी LTCG छूट इस रिपोर्ट के सभी दीर्घकालिक इक्विटी लॉट पर एक बार लागू होती है।'
    ),
    L(
      'Only capital gains are estimated; dividend, interest and business income are out of scope.',
      'केवल पूंजीगत लाभ अनुमानित हैं; लाभांश, ब्याज और व्यावसायिक आय दायरे से बाहर हैं।'
    ),
  ];

  const limitations = [
    L(
      'Educational illustration only — this is not a tax computation, return, or liability.',
      'केवल शैक्षिक चित्रण — यह कर गणना, रिटर्न या दायित्व नहीं है।'
    ),
    L(
      'Rates, exemptions and holding periods are versioned illustrative references and may not reflect current law.',
      'दरें, छूटें और धारण अवधियां संस्करणित दर्शनीय संदर्भ हैं और वर्तमान कानून को न दर्शा सकती हैं।'
    ),
    L(
      'Surcharge, indexation, loss set-off/carry-forward, and alternate tax regimes are not modeled.',
      'अधिभार, सूचकांकन, हानि सेट-ऑफ/आगे ले जाना और वैकल्पिक कर व्यवस्थाएं मॉडल नहीं की गईं।'
    ),
    L(
      'Slab-rate gains (debt, deposits, short-term property) are shown but not taxed numerically.',
      'slab-दर लाभ (ऋण, जमा, अल्पकालिक संपत्ति) दिखाए गए हैं लेकिन संख्यात्मक कर नहीं लगाया गया।'
    ),
    L(
      'Treaty benefits and tax in your country of residence are not computed.',
      'संधि लाभ और आपके निवास देश का कर गणना नहीं किया गया।'
    ),
    L(
      'Residential status (NRI/RNOR/ROR) changes the scope of Indian taxation and is not assessed here.',
      'निवास स्थिति (NRI/RNOR/ROR) भारतीय कराधान का दायरा बदलती है और यहां मूल्यांकन नहीं किया गया।'
    ),
  ];

  if (hasSlabLots) {
    limitations.push(
      L(
        'Some lots fall in slab-rate buckets; their tax depends on your total Indian income and is not estimated.',
        'कुछ लॉट slab-दर श्रेणियों में आते हैं; उनका कर आपकी कुल भारतीय आय पर निर्भर है और अनुमानित नहीं है।'
      )
    );
  }

  return {
    version: VERSION,
    available: true,
    financialYear: input.financialYear ?? null,
    lots: lotResults,
    totals,
    dtaa,
    repatriation,
    assumptions,
    limitations,
  };
}

export { VERSION as CAPITAL_GAINS_VERSION };
