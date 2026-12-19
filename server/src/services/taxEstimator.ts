/**
 * Educational tax and repatriation estimator.
 *
 * All figures are illustrative estimates only. This module uses a versioned,
 * in-memory rules dataset and never presents an estimate as a definitive tax
 * liability. It does not invent treaty benefits or rates; where reliable
 * inputs are missing, the result is marked unavailable.
 */

export type TaxInput = {
  investmentType: string;
  investmentAmount: number; // INR, illustrative
  purchaseValue: number; // INR
  saleValue: number; // INR
  holdingPeriodYears: number;
  countryOfTaxResidence?: string;
  expenses?: number; // INR, applicable expenses/taxes already paid
  knownTdsRate?: number; // % withholding tax in India, if known
};

export type TaxEstimate = {
  version: string;
  available: boolean;
  gainOrLoss: number;
  gainPercent: number;
  indianTaxConsiderations: string;
  withholdingTaxConsiderations: string;
  foreignTaxImplications: string;
  repatriationQuestions: string[];
  assumptions: string[];
  limitations: string[];
  illustrativeIndianTaxInr?: number;
  illustrativeEffectiveRate?: number;
};

const VERSION = '1.0.0-illustrative';

/**
 * Very limited, versioned illustrative reference points. These are NOT tax
 * advice and are included only so the calculator can produce an illustrative
 * figure. Users must verify current rates with the Income Tax Department of
 * India and their country of residence.
 */
const ILLUSTRATIVE_REFERENCE = {
  note: 'Illustrative only — verify current rates before relying on any figure.',
  ltcgEquityInrLakhExemption: 125000, // INR, illustrative LTCG exemption (equity)
  ltcgEquityRatePercent: 10, // above exemption, illustrative
  sttcgEquityRatePercent: 15, // illustrative
  debtLtcgRatePercent: 20, // with indexation, illustrative (pre-change reference)
  nroInterestTdsPercent: 30, // indicative TDS on NRO interest, illustrative
  nreInterestTaxIndiaPercent: 0, // NRE interest generally tax-exempt in India, illustrative
};

export function estimateTax(input: TaxInput, lang: 'en' | 'hi' = 'en'): TaxEstimate {
  const L = (en: string, hi: string): string => (lang === 'hi' ? hi : en);
  const assumptions: string[] = [];
  const limitations: string[] = [];
  const repatriationQuestions: string[] = [];

  const gainOrLoss = input.saleValue - input.purchaseValue - (input.expenses ?? 0);
  const gainPercent = input.purchaseValue > 0 ? (gainOrLoss / input.purchaseValue) * 100 : 0;

  limitations.push(
    L(
      'This is an educational illustration, not a tax computation or liability.',
      'यह शैक्षिक चित्रण है, कर गणना या दायित्व नहीं।'
    )
  );
  limitations.push(
    L(
      'Rates and rules shown are illustrative versioned references and may not reflect current law.',
      'दिखाए गए दरें और नियम संस्करणित दर्शनीय संदर्भ हैं और वर्तमान कानून को न दर्शा सकते हैं।'
    )
  );
  limitations.push(
    L(
      'Double Taxation Avoidance Agreement (DTAA) benefits, if any, are not computed.',
      'दोहरा कर परिहार समझौता (DTAA) लाभ, यदि कोई हो, गणना नहीं किए गए हैं।'
    )
  );
  limitations.push(
    L(
      'Tax treatment in your country of tax residence is not calculated here.',
      'आपके कर निवास देश में कर उपचार यहां गणना नहीं किया गया है।'
    )
  );
  limitations.push(
    L(
      'SEBI/RBI/FEMA investment eligibility is separate from tax treatment and is not assessed here.',
      'SEBI/RBI/FEMA निवेश पात्रता कर उपचार से अलग है और यहां मूल्यांकन नहीं किया गया है।'
    )
  );
  limitations.push(
    L(
      'We do not store or report this data to any tax authority.',
      'हम यह डेटा किसी कर प्राधिकरण को संग्रहीत या रिपोर्ट नहीं करते।'
    )
  );

  assumptions.push(L(`Investment type: ${input.investmentType}.`, `निवेश प्रकार: ${input.investmentType}।`));
  assumptions.push(
    L(`Holding period: ${input.holdingPeriodYears} year(s).`, `धारण अवधि: ${input.holdingPeriodYears} वर्ष।`)
  );
  assumptions.push(L('Amounts are in INR and illustrative.', 'राशियां INR में और दर्शनीय हैं।'));
  if (input.countryOfTaxResidence)
    assumptions.push(
      L(
        `Country of tax residence declared: ${input.countryOfTaxResidence}.`,
        `घोषित कर निवास देश: ${input.countryOfTaxResidence}।`
      )
    );

  // --- Indian tax considerations (illustrative, equity vs debt split) ---
  const isEquity = /equity|share|stock|mutual fund|etf|ipo/i.test(input.investmentType);
  const isDebt = /deposit|bond|debenture|debt/i.test(input.investmentType);
  const isLongTerm = isEquity ? input.holdingPeriodYears > 1 : input.holdingPeriodYears > 3;

  let illustrativeIndianTaxInr: number | undefined;
  let illustrativeEffectiveRate: number | undefined;
  let indianTaxConsiderations = '';

  if (gainOrLoss <= 0) {
    indianTaxConsiderations = L(
      'No illustrative capital gain arises (a loss or break-even position). Indian capital-gains tax would not apply on a loss, though losses may be subject to set-off/carry-forward rules under the Income Tax Act that you should verify with a tax professional.',
      'कोई दर्शनीय पूंजीगत लाभ नहीं बनता (हानि या सम-विच्छेद स्थिति)। हानि पर भारतीय पूंजीगत लाभ कर लागू नहीं होगा, हालांकि हानियों पर आयकर अधिनियम के तहत सेट-ऑफ/आगे ले जाने के नियम लागू हो सकते हैं — कर पेशेवर से सत्यापित करें।'
    );
  } else if (isEquity) {
    const exemption = ILLUSTRATIVE_REFERENCE.ltcgEquityInrLakhExemption;
    const rate = isLongTerm
      ? ILLUSTRATIVE_REFERENCE.ltcgEquityRatePercent
      : ILLUSTRATIVE_REFERENCE.sttcgEquityRatePercent;
    const taxable = isLongTerm ? Math.max(0, gainOrLoss - exemption) : gainOrLoss;
    illustrativeIndianTaxInr = taxable * (rate / 100);
    illustrativeEffectiveRate = (illustrativeIndianTaxInr / gainOrLoss) * 100;
    indianTaxConsiderations =
      lang === 'hi'
        ? `दर्शनीय: इक्विटी पर ${isLongTerm ? 'दीर्घकालिक' : 'अल्पकालिक'} पूंजीगत लाभ। ₹${exemption.toLocaleString()} की दर्शनीय छूट से ऊपर दीर्घकालिक लाभ पर कर लगभग ${rate}% (लागू उपकर/अधिभार सहित) है। अल्पकालिक लाभ लगभग ${rate}% दर से कर योग्य हैं। ये दर्शनीय आंकड़े हैं — भारत के आयकर विभाग से वर्तमान दरें पुष्टि करें।`
        : `Illustrative: ${isLongTerm ? 'long-term' : 'short-term'} capital gains on equity. ` +
          `For long-term gains above an illustrative exemption of ₹${exemption.toLocaleString()}, tax is approximately ${rate}% (plus applicable cess/surcharge). ` +
          `Short-term gains are taxed at approximately ${rate}%. These are illustrative figures — confirm current rates with the Income Tax Department of India.`;
  } else if (isDebt) {
    const rate = isLongTerm ? ILLUSTRATIVE_REFERENCE.debtLtcgRatePercent : null;
    if (rate) {
      illustrativeIndianTaxInr = gainOrLoss * (rate / 100);
      illustrativeEffectiveRate = (illustrativeIndianTaxInr / gainOrLoss) * 100;
      indianTaxConsiderations =
        lang === 'hi'
          ? `दर्शनीय: ऋण उपकरण पर दीर्घकालिक पूंजीगत लाभ लगभग ${rate}% कर (ऐतिहासिक सूचकांकन लाभ सहित; नियम बदल चुके हैं — वर्तमान उपचार सत्यापित करें)। अल्पकालिक ऋण लाभ slab दरों पर कर योग्य हैं।`
          : `Illustrative: long-term capital gains on a debt instrument taxed at approximately ${rate}% (with indexation benefits historically applicable; rules have changed — verify current treatment). Short-term debt gains are taxed at applicable slab rates.`;
    } else {
      indianTaxConsiderations = L(
        'Short-term debt gains are taxed at applicable income-tax slab rates; verify current rates and holding-period classifications with a tax professional.',
        'अल्पकालिक ऋण लाभ लागू आयकर slab दरों पर कर योग्य हैं; वर्तमान दरें और धारण-अवधि वर्गीकरण कर पेशेवर से सत्यापित करें।'
      );
    }
  } else {
    indianTaxConsiderations = L(
      'The investment category was not recognized as equity or debt. Indian tax treatment cannot be illustrated reliably without a recognized category and current rules.',
      'निवेश श्रेणी इक्विटी या ऋण के रूप में पहचानी नहीं गई। मान्यता प्राप्त श्रेणी और वर्तमान नियमों के बिना भारतीय कर उपचार विश्वसनीय रूप से दर्शाया नहीं जा सकता।'
    );
  }

  let withholdingTaxConsiderations = '';

  // --- Withholding tax (TDS) considerations ---
  if (input.knownTdsRate) {
    const tds = gainOrLoss > 0 ? gainOrLoss * (input.knownTdsRate / 100) : 0;
    withholdingTaxConsiderations =
      lang === 'hi'
        ? `आपने ${input.knownTdsRate}% की भारत स्रोत कर कटौती (TDS) दर बताई। लाभ पर दर्शनीय TDS: ₹${tds.toLocaleString(undefined, { maximumFractionDigits: 0 })}। पुष्टि करें कि TDS आपके निवेश मार्ग पर लागू होता है या नहीं और क्या कम DTAA दर उपलब्ध है।`
        : `You indicated an India withholding (TDS) rate of ${input.knownTdsRate}%. Illustrative TDS on the gain: ₹${tds.toLocaleString(undefined, { maximumFractionDigits: 0 })}. Confirm whether TDS applies to your investment route and whether a lower DTAA rate is available.`;
  } else if (/deposit|nro|interest/i.test(input.investmentType)) {
    withholdingTaxConsiderations = L(
      'Interest or gains routed through an NRO account may be subject to TDS in India (commonly around 30% illustrative on NRO interest, subject to DTAA). NRE-based investment proceeds are generally not subject to TDS on interest in India, but capital-gains rules may still apply. Confirm with your bank.',
      'NRO खाते के माध्यम से ब्याज या लाभ भारत में TDS के अधीन हो सकते हैं (NRO ब्याज पर सामान्यतः लगभग 30% दर्शनीय, DTAA के अधीन)। NRE-आधारित निवेश आय पर सामान्यतः भारत में ब्याज पर TDS नहीं लगता, लेकिन पूंजीगत लाभ नियम फिर भी लागू हो सकते हैं। अपने बैंक से पुष्टि करें।'
    );
  } else {
    withholdingTaxConsiderations = L(
      'No withholding rate was provided. If tax is deducted at source in India, you may be able to claim a credit in your country of residence under a DTAA — verify with a tax professional.',
      'कोई स्रोत कर दर नहीं दी गई। यदि भारत में स्रोत पर कर काटा गया है, तो आप अपने निवास देश में DTAA के तहत क्रेडिट ले सकते हैं — कर पेशेवर से सत्यापित करें।'
    );
  }

  repatriationQuestions.push(
    L(
      'Will redemption/sale proceeds be credited to an NRE or NRO account?',
      'क्या मोचन/बिक्री आय NRE या NRO खाते में जमा होगी?'
    )
  );
  repatriationQuestions.push(
    L(
      'Is the investment on a repatriable or non-repatriable basis under FEMA?',
      'क्या निवेश FEMA के तहत प्रत्यावर्तनीय या अप्रत्यावर्तनीय आधार पर है?'
    )
  );
  repatriationQuestions.push(
    L(
      'What documentation (bank certificate, Form 15CA/15CB where applicable) will your bank require for outward remittance?',
      'बाहरी प्रेषण के लिए आपका बैंक कौन से दस्तावेज़ (बैंक प्रमाणपत्र, जहां लागू फॉर्म 15CA/15CB) मांगेगा?'
    )
  );

  let foreignTaxImplications = '';

  // --- Foreign tax implications ---
  if (input.countryOfTaxResidence) {
    foreignTaxImplications =
      lang === 'hi'
        ? `आपने ${input.countryOfTaxResidence} को अपना कर निवास देश घोषित किया। वह देश आपकी विश्वव्यापी आय पर कर लगा सकता है, भारतीय निवेश लाभ सहित, और भारत में भुगतान कर के लिए विदेशी कर क्रेडिट दे सकता है (भारत और ${input.countryOfTaxResidence} के बीच DTAA लागू होने पर)। हम विदेशी कर दायित्व गणना नहीं करते — ${input.countryOfTaxResidence} में कर सलाहकार से परामर्श करें।`
        : `You declared ${input.countryOfTaxResidence} as your country of tax residence. That country may tax your worldwide income, including Indian investment gains, and may offer a foreign tax credit for tax paid in India (subject to a DTAA between India and ${input.countryOfTaxResidence}, if one exists). We do not compute foreign tax liability — consult a tax adviser in ${input.countryOfTaxResidence}.`;
  } else {
    foreignTaxImplications = L(
      'No country of tax residence was provided, so foreign tax implications cannot be assessed.',
      'कोई कर निवास देश नहीं दिया गया, इसलिए विदेशी कर प्रभावों का आकलन नहीं किया जा सकता।'
    );
  }

  const available = true; // calculation runs, but marked illustrative

  return {
    version: VERSION,
    available,
    gainOrLoss,
    gainPercent,
    indianTaxConsiderations: indianTaxConsiderations ?? '',
    withholdingTaxConsiderations: withholdingTaxConsiderations ?? '',
    foreignTaxImplications: foreignTaxImplications ?? '',
    repatriationQuestions,
    assumptions,
    limitations,
    ...(illustrativeIndianTaxInr !== undefined ? { illustrativeIndianTaxInr } : {}),
    ...(illustrativeEffectiveRate !== undefined ? { illustrativeEffectiveRate } : {}),
  };
}

export { VERSION };
