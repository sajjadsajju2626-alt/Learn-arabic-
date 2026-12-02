export type SarfPatternCategory = 'thulathi_mujarrad' | 'thulathi_mazid' | 'rubai';

export interface ThulathiBabEntry {
  id: string;
  babNumber: number;
  babNameAr: string;
  babNameMl: string;
  patternAr: string;
  vowelShiftLabel: string;
  pastAr: string;
  presentAr: string;
  imperativeAr: string;
  masdarAr: string;
  tr: string;
  meaningMl: string;
  explanationMl: string;
  moreExamples: readonly {
    ar: string;
    tr: string;
    ml: string;
  }[];
}

export interface ThulathiMazidFormEntry {
  id: string;
  formRoman: string;
  patternAr: string;
  masdarPatternAr: string;
  addedLettersMl: string;
  meaningShiftMl: string;
  baseRootAr: string;
  baseMeaningMl: string;
  derivedAr: string;
  derivedMeaningMl: string;
  pastAr: string;
  presentAr: string;
  imperativeAr: string;
  masdarAr: string;
  tr: string;
  exampleAr: string;
  exampleTr: string;
  exampleMl: string;
}

export interface MeaningShiftChain {
  id: string;
  rootAr: string;
  titleMl: string;
  steps: readonly {
    formLabel: string;
    ar: string;
    tr: string;
    ml: string;
  }[];
}

export interface RubaiPatternEntry {
  id: string;
  kindLabelMl: string;
  kindLabelAr: string;
  patternAr: string;
  explanationMl: string;
  examples: readonly {
    pastAr: string;
    presentAr: string;
    imperativeAr: string;
    masdarAr: string;
    tr: string;
    ml: string;
  }[];
}

export interface SoundWeakVerbEntry {
  id: string;
  group: 'sahih' | 'mutall';
  typeAr: string;
  typeMl: string;
  typeEn: string;
  examplePastAr: string;
  examplePresentAr: string;
  exampleImperativeAr: string;
  tr: string;
  meaningMl: string;
  conjugationTipMl: string;
  changeDemoAr: string;
}

export type IrabCaseKind = 'raf' | 'nasb' | 'jarr' | 'verb';

export interface SyntaxWordToken {
  stem: string;
  ending: string;
  caseKind: IrabCaseKind;
  roleAr: string;
  roleMl: string;
  meaningMl: string;
}

export interface SyntaxSentenceExample {
  id: string;
  ar: string;
  tr: string;
  ml: string;
  tokens: readonly SyntaxWordToken[];
}

export interface SentenceTypeComparison {
  id: 'ismiyyah' | 'filiyyah';
  titleAr: string;
  titleMl: string;
  titleEn: string;
  formulaAr: string;
  formulaMl: string;
  ruleMl: string;
  examples: readonly SyntaxSentenceExample[];
}

export interface TransitivityGroup {
  id: 'lazim' | 'mutaaddi';
  titleAr: string;
  titleMl: string;
  titleEn: string;
  formulaAr: string;
  ruleMl: string;
  examples: readonly SyntaxSentenceExample[];
}

export const THULATHI_MUJARRAD_ABWAB: readonly ThulathiBabEntry[] = [
  {
    id: 'bab_nasara',
    babNumber: 1,
    babNameAr: 'بَابُ نَصَرَ',
    babNameMl: 'ബാബ് 1 · നസ്വറ',
    patternAr: 'فَعَلَ — يَفْعُلُ',
    vowelShiftLabel: 'ഫത്ഹ് (ـَ) → ളമ്മ് (ـُ)',
    pastAr: 'نَصَرَ',
    presentAr: 'يَنْصُرُ',
    imperativeAr: 'اُنْصُرْ',
    masdarAr: 'نَصْرٌ',
    tr: 'നസ്വറ — യൻസ്വുറു',
    meaningMl: 'സഹായിച്ചു — സഹായിക്കുന്നു',
    explanationMl:
      'ഭൂതകാലത്തിൽ നടുവിലത്തെ അക്ഷരത്തിന് (ع) ഫത്ഹും (ـَ) വർത്തമാനകാലത്തിൽ ളമ്മും (ـُ) വരുന്ന ഏറ്റവും പ്രചാരമുള്ള വിഭാഗം.',
    moreExamples: [
      { ar: 'كَتَبَ — يَكْتُبُ', tr: 'കതബ — യക്തുബു', ml: 'എഴുതി' },
      { ar: 'خَرَجَ — يَخْرُجُ', tr: 'ഖറജ — യഖ്‌റുജു', ml: 'പുറപ്പെട്ടു' },
      { ar: 'دَرَسَ — يَدْرُسُ', tr: 'ദറസ — യദ്‌റുസു', ml: 'പഠിച്ചു' },
    ],
  },
  {
    id: 'bab_daraba',
    babNumber: 2,
    babNameAr: 'بَابُ ضَرَبَ',
    babNameMl: 'ബാബ് 2 · ളറബ',
    patternAr: 'فَعَلَ — يَفْعِلُ',
    vowelShiftLabel: 'ഫത്ഹ് (ـَ) → കസ്റ് (ـِ)',
    pastAr: 'ضَرَبَ',
    presentAr: 'يَضْرِبُ',
    imperativeAr: 'اِضْرِبْ',
    masdarAr: 'ضَرْبٌ',
    tr: 'ളറബ — യള്‌രിബു',
    meaningMl: 'അടിച്ചു — അടിക്കുന്നു',
    explanationMl:
      'ഭൂതകാലത്തിൽ നടുവിലത്തെ അക്ഷരത്തിന് ഫത്ഹും (ـَ) വർത്തമാനകാലത്തിൽ കസ്റും (ـِ) വരുന്ന രണ്ടാമത്തെ പ്രധാന വിഭാഗം.',
    moreExamples: [
      { ar: 'جَلَسَ — يَجْلِسُ', tr: 'ജലസ — യജ്‌ലിസു', ml: 'ഇരുന്നു' },
      { ar: 'رَجَعَ — يَرْجِعُ', tr: 'റജഅ — യർജിഉ', ml: 'മടങ്ങി' },
      { ar: 'غَسَلَ — يَغْسِلُ', tr: 'ഗസല — യഗ്‌സിലു', ml: 'കഴുകി' },
    ],
  },
  {
    id: 'bab_fataha',
    babNumber: 3,
    babNameAr: 'بَابُ فَتَحَ',
    babNameMl: 'ബാബ് 3 · ഫതഹ',
    patternAr: 'فَعَلَ — يَفْعَلُ',
    vowelShiftLabel: 'ഫത്ഹ് (ـَ) → ഫത്ഹ് (ـَ)',
    pastAr: 'فَتَحَ',
    presentAr: 'يَفْتَحُ',
    imperativeAr: 'اِفْتَحْ',
    masdarAr: 'فَتْحٌ',
    tr: 'ഫതഹ — യഫ്തഹു',
    meaningMl: 'തുറന്നു — തുറക്കുന്നു',
    explanationMl:
      'ഭൂതകാലത്തിലും വർത്തമാനകാലത്തിലും ഫത്ഹ് (ـَ) വരുന്നു; സാധാരണയായി 2-ാമത്തെയോ 3-ാമത്തെയോ അക്ഷരം കണ്ഠ്യ അക്ഷരമായിരിക്കും (ء ه ع ح غ خ).',
    moreExamples: [
      { ar: 'ذَهَبَ — يَذْهَبُ', tr: 'ദഹബ — യദ്ഹബു', ml: 'പോയി' },
      { ar: 'قَرَأَ — يَقْرَأُ', tr: 'ഖറഅ — യഖ്‌റഉ', ml: 'വായിച്ചു' },
      { ar: 'سَأَلَ — يَسْأَلُ', tr: 'സഅല — യസ്അലു', ml: 'ചോദിച്ചു' },
    ],
  },
  {
    id: 'bab_samia',
    babNumber: 4,
    babNameAr: 'بَابُ سَمِعَ',
    babNameMl: 'ബാബ് 4 · സമിഅ',
    patternAr: 'فَعِلَ — يَفْعَلُ',
    vowelShiftLabel: 'കസ്റ് (ـِ) → ഫത്ഹ് (ـَ)',
    pastAr: 'سَمِعَ',
    presentAr: 'يَسْمَعُ',
    imperativeAr: 'اِسْمَعْ',
    masdarAr: 'سَمْعٌ',
    tr: 'സമിഅ — യസ്മഉ',
    meaningMl: 'കേട്ടു — കേൾക്കുന്നു',
    explanationMl:
      'ഭൂതകാലത്തിൽ നടുവിലത്തെ അക്ഷരത്തിന് കസ്റും (ـِ) വർത്തമാനകാലത്തിൽ ഫത്ഹും (ـَ) വരുന്നു; അനുഭവങ്ങൾ, അറിവ്, വികാരങ്ങൾ എന്നിവ ധാരാളമായി ഇതിൽ വരുന്നു.',
    moreExamples: [
      { ar: 'عَلِمَ — يَعْلَمُ', tr: 'അലിമ — യഅ്‌ലമു', ml: 'അറിഞ്ഞു' },
      { ar: 'شَرِبَ — يَشْرَبُ', tr: 'ശരിബ — യശ്‌റബു', ml: 'കുടിച്ചു' },
      { ar: 'فَهِمَ — يَفْهَمُ', tr: 'ഫഹിമ — യഫ്ഹമു', ml: 'മനസ്സിലാക്കി' },
    ],
  },
  {
    id: 'bab_karuma',
    babNumber: 5,
    babNameAr: 'بَابُ كَرُمَ',
    babNameMl: 'ബാബ് 5 · കറുമ',
    patternAr: 'فَعُلَ — يَفْعُلُ',
    vowelShiftLabel: 'ളമ്മ് (ـُ) → ളമ്മ് (ـُ)',
    pastAr: 'كَرُمَ',
    presentAr: 'يَكْرُمُ',
    imperativeAr: 'اُكْرُمْ',
    masdarAr: 'كَرَمٌ',
    tr: 'കറുമ — യക്‌റുമു',
    meaningMl: 'ഉദാരനായി — ഉദാരനാകുന്നു',
    explanationMl:
      'ഭൂതകാലത്തിലും വർത്തമാനകാലത്തിലും ളമ്മ് (ـُ) വരുന്നു; സ്ഥിരമായ ഗുണങ്ങളും സ്വഭാവങ്ങളും സൂചിപ്പിക്കുന്ന അകർമ്മക ക്രിയകൾ (لازم) മാത്രമാണിതിൽ.',
    moreExamples: [
      { ar: 'حَسُنَ — يَحْسُنُ', tr: 'ഹസുന — യഹ്‌സുനു', ml: 'നന്നായി' },
      { ar: 'كَبُرَ — يَكْبُرُ', tr: 'കബുറ — യക്‌ബുറു', ml: 'വലുതായി' },
      { ar: 'قَرُبَ — يَقْرُبُ', tr: 'ഖറുബ — യഖ്‌റുബു', ml: 'അടുത്തു' },
    ],
  },
  {
    id: 'bab_hasiba',
    babNumber: 6,
    babNameAr: 'بَابُ حَسِبَ',
    babNameMl: 'ബാബ് 6 · ഹസിബ',
    patternAr: 'فَعِلَ — يَفْعِلُ',
    vowelShiftLabel: 'കസ്റ് (ـِ) → കസ്റ് (ـِ)',
    pastAr: 'حَسِبَ',
    presentAr: 'يَحْسِبُ',
    imperativeAr: 'اِحْسِبْ',
    masdarAr: 'حُسْبَانٌ',
    tr: 'ഹസിബ — യഹ്‌സിബു',
    meaningMl: 'കരുതി — കരുതുന്നു',
    explanationMl:
      'ഭൂതകാലത്തിലും വർത്തമാനകാലത്തിലും കസ്റ് (ـِ) വരുന്ന അപൂർവ്വ വിഭാഗം; അറബിയിൽ വളരെ കുറച്ചു ക്രിയകൾ മാത്രമാണ് ഈ ബാബിലുള്ളത്.',
    moreExamples: [
      { ar: 'وَرِثَ — يَرِثُ', tr: 'വരിസ — യരിസു', ml: 'അനന്തരമെടുത്തു' },
      { ar: 'وَثِقَ — يَثِقُ', tr: 'വസിഖ — യസിഖു', ml: 'വിശ്വസിച്ചു' },
      { ar: 'نَعِمَ — يَنْعِمُ', tr: 'നഇമ — യൻഇമു', ml: 'സുഖമനുഭവിച്ചു' },
    ],
  },
] as const;

export const MEANING_SHIFT_CHAINS: readonly MeaningShiftChain[] = [
  {
    id: 'chain_ilm',
    rootAr: 'ع ل م',
    titleMl: 'അക്ഷരങ്ങൾ ചേരുമ്പോൾ അർത്ഥം മാറുന്ന വിധം',
    steps: [
      { formLabel: 'Form I · فَعِلَ', ar: 'عَلِمَ', tr: 'അലിമ', ml: 'അറിഞ്ഞു' },
      { formLabel: 'Form II · فَعَّلَ', ar: 'عَلَّمَ', tr: 'അല്ലമ', ml: 'പഠിപ്പിച്ചു' },
      { formLabel: 'Form V · تَفَعَّلَ', ar: 'تَعَلَّمَ', tr: 'തഅല്ലമ', ml: 'പഠിച്ചു' },
    ],
  },
  {
    id: 'chain_khrj',
    rootAr: 'خ ر ج',
    titleMl: 'അകർമ്മകത്തിൽ നിന്ന് കാരണക്രിയയും തേടലും',
    steps: [
      { formLabel: 'Form I · فَعَلَ', ar: 'خَرَجَ', tr: 'ഖറജ', ml: 'പുറപ്പെട്ടു' },
      { formLabel: 'Form IV · أَفْعَلَ', ar: 'أَخْرَجَ', tr: 'അഖ്‌റജ', ml: 'പുറത്താക്കി' },
      { formLabel: 'Form X · اِسْتَفْعَلَ', ar: 'اِسْتَخْرَجَ', tr: 'ഇസ്തഖ്‌റജ', ml: 'പുറത്തെടുത്തു' },
    ],
  },
] as const;

export const THULATHI_MAZID_FORMS: readonly ThulathiMazidFormEntry[] = [
  {
    id: 'form_iv_afala',
    formRoman: 'Form IV',
    patternAr: 'أَفْعَلَ',
    masdarPatternAr: 'إِفْعَالٌ',
    addedLettersMl: '+1 അക്ഷരം (തുടക്കത്തിൽ أَـ)',
    meaningShiftMl: 'കാരണക്രിയ (Causative) — മറ്റൊരാളെക്കൊണ്ട് ചെയ്യിപ്പിക്കൽ / സകർമ്മകമാക്കൽ',
    baseRootAr: 'خَرَجَ',
    baseMeaningMl: 'പുറപ്പെട്ടു',
    derivedAr: 'أَخْرَجَ',
    derivedMeaningMl: 'പുറത്താക്കി',
    pastAr: 'أَخْرَجَ',
    presentAr: 'يُخْرِجُ',
    imperativeAr: 'أَخْرِجْ',
    masdarAr: 'إِخْرَاجٌ',
    tr: 'അഖ്‌റജ — യുഖ്‌രിജു — അഖ്‌രിജ് — ഇഖ്‌റാജുൻ',
    exampleAr: 'أَخْرَجَ الطَّالِبُ الْكِتَابَ مِنَ الْحَقِيبَةِ',
    exampleTr: 'അഖ്‌റജത്ത്വാലിബുൽ കിതാബ മിനൽ ഹഖീബതി',
    exampleMl: 'വിദ്യാർത്ഥി ബാഗിൽ നിന്ന് പുസ്തകം പുറത്തെടുത്തു',
  },
  {
    id: 'form_ii_faala',
    formRoman: 'Form II',
    patternAr: 'فَعَّلَ',
    masdarPatternAr: 'تَفْعِيلٌ',
    addedLettersMl: '+1 അക്ഷരം (നടുവിലെ അക്ഷരത്തിന് ശദ്ദ് ـّ)',
    meaningShiftMl: 'പഠിപ്പിക്കൽ / ചെയ്യിപ്പിക്കൽ / പ്രവൃത്തിയുടെ തീവ്രത (Causative & Intensive)',
    baseRootAr: 'عَلِمَ',
    baseMeaningMl: 'അറിഞ്ഞു',
    derivedAr: 'عَلَّمَ',
    derivedMeaningMl: 'പഠിപ്പിച്ചു',
    pastAr: 'عَلَّمَ',
    presentAr: 'يُعَلِّمُ',
    imperativeAr: 'عَلِّمْ',
    masdarAr: 'تَعْلِيمٌ',
    tr: 'അല്ലമ — യുഅല്ലിമു — അല്ലിം — തഅ്‌ലീമുൻ',
    exampleAr: 'عَلَّمَ الْأُسْتَاذُ الطُّلَّابَ اللُّغَةَ الْعَرَبِيَّةَ',
    exampleTr: 'അല്ലമൽ ഉസ്താദുത്ത്വുല്ലാബൽ ലുഗതൽ അറബിയ്യത',
    exampleMl: 'അധ്യാപകൻ വിദ്യാർത്ഥികളെ അറബി ഭാഷ പഠിപ്പിച്ചു',
  },
  {
    id: 'form_iii_faala_long',
    formRoman: 'Form III',
    patternAr: 'فَاعَلَ',
    masdarPatternAr: 'مُفَاعَلَةٌ',
    addedLettersMl: '+1 അക്ഷരം (ഒന്നാം അക്ഷരത്തിന് ശേഷം ا)',
    meaningShiftMl: 'പരസ്പര പങ്കാളിത്തം / മറ്റൊരാളുമായി ചേർന്നുള്ള പ്രവൃത്തി (Mutual)',
    baseRootAr: 'سَعِدَ',
    baseMeaningMl: 'സന്തോഷിച്ചു',
    derivedAr: 'سَاعَدَ',
    derivedMeaningMl: 'സഹായിച്ചു',
    pastAr: 'سَاعَدَ',
    presentAr: 'يُسَاعِدُ',
    imperativeAr: 'سَاعِدْ',
    masdarAr: 'مُسَاعَدَةٌ',
    tr: 'സാഅദ — യുസാഇദു — സാഇദ് — മുസാഅദതുൻ',
    exampleAr: 'سَاعَدَ طَارِقٌ صَدِيقَهُ فِي الدَّرْسِ',
    exampleTr: 'സാഅദ ത്വാരിഖുൻ സ്വദീഖഹു ഫിദ്-ദർസി',
    exampleMl: 'താരിഖ് തന്റെ കൂട്ടുകാരനെ പാഠത്തിൽ സഹായിച്ചു',
  },
  {
    id: 'form_vii_infaala',
    formRoman: 'Form VII',
    patternAr: 'اِنْفَعَلَ',
    masdarPatternAr: 'اِنْفِعَالٌ',
    addedLettersMl: '+2 അക്ഷരം (തുടക്കത്തിൽ اِنْـ)',
    meaningShiftMl: 'സ്വയം സംഭവിക്കൽ / ഫലം സ്വീകരിക്കൽ (Reflexive / Quasi-Passive)',
    baseRootAr: 'فَتَحَ',
    baseMeaningMl: 'തുറന്നു',
    derivedAr: 'اِنْفَتَحَ',
    derivedMeaningMl: 'തുറക്കപ്പെട്ടു',
    pastAr: 'اِنْفَتَحَ',
    presentAr: 'يَنْفَتِحُ',
    imperativeAr: 'اِنْفَتِحْ',
    masdarAr: 'اِنْفِتَاحٌ',
    tr: 'ഇൻഫതഹ — യൻഫതിഹു — ഇൻഫതിഹ് — ഇൻഫിതാഹുൻ',
    exampleAr: 'اِنْفَتَحَ الْبَابُ بِسُهُولَةٍ',
    exampleTr: 'ഇൻഫതഹൽ ബാബു ബി-സുഹൂലതിൻ',
    exampleMl: 'വാതിൽ എളുപ്പത്തിൽ തുറക്കപ്പെട്ടു',
  },
  {
    id: 'form_viii_iftaala',
    formRoman: 'Form VIII',
    patternAr: 'اِفْتَعَلَ',
    masdarPatternAr: 'اِفْتِعَالٌ',
    addedLettersMl: '+2 അക്ഷരം (തുടക്കത്തിൽ اِ + രണ്ടാമതായി تَ)',
    meaningShiftMl: 'ശ്രദ്ധയോടെയുള്ള പ്രവൃത്തി / ഒത്തുചേരൽ (Effort / Reflexive)',
    baseRootAr: 'جَمَعَ',
    baseMeaningMl: 'ശേഖരിച്ചു',
    derivedAr: 'اِجْتَمَعَ',
    derivedMeaningMl: 'ഒത്തുകൂടി',
    pastAr: 'اِجْتَمَعَ',
    presentAr: 'يَجْتَمِعُ',
    imperativeAr: 'اِجْتَمِعْ',
    masdarAr: 'اِجْتِمَاعٌ',
    tr: 'ഇജ്തമഅ — യജ്തമിഉ — ഇജ്തമിഅ് — ഇജ്തിമാഉൻ',
    exampleAr: 'اِجْتَمَعَ الْأَصْدِقَاءُ فِي الْمَكْتَبَةِ',
    exampleTr: 'ഇജ്തമഅൽ അസ്വ്ദിഖാഉ ഫിൽ മക്തബതി',
    exampleMl: 'കൂട്ടുകാർ ലൈബ്രറിയിൽ ഒത്തുകൂടി',
  },
  {
    id: 'form_v_tafaala',
    formRoman: 'Form V',
    patternAr: 'تَفَعَّلَ',
    masdarPatternAr: 'تَفَعُّلٌ',
    addedLettersMl: '+2 അക്ഷരം (തുടക്കത്തിൽ تَـ + ശദ്ദ് ـّ)',
    meaningShiftMl: 'Form II-ന്റെ പ്രതിഫലനം — ക്രമേണ സ്വയം ആർജ്ജിക്കൽ',
    baseRootAr: 'عَلَّمَ',
    baseMeaningMl: 'പഠിപ്പിച്ചു',
    derivedAr: 'تَعَلَّمَ',
    derivedMeaningMl: 'പഠിച്ചു',
    pastAr: 'تَعَلَّمَ',
    presentAr: 'يَتَعَلَّمُ',
    imperativeAr: 'تَعَلَّمْ',
    masdarAr: 'تَعَلُّمٌ',
    tr: 'തഅല്ലമ — യതഅല്ലമു — തഅല്ലം — തഅല്ലുമുൻ',
    exampleAr: 'تَعَلَّمَ الطَّالِبُ قَوَاعِدَ الصَّرْفِ',
    exampleTr: 'തഅല്ലമത്ത്വാലിബു ഖവാഇദസ്സ്വർഫി',
    exampleMl: 'വിദ്യാർത്ഥി സ്വറഫ് നിയമങ്ങൾ പഠിച്ചു',
  },
  {
    id: 'form_vi_tafaala_long',
    formRoman: 'Form VI',
    patternAr: 'تَفَاعَلَ',
    masdarPatternAr: 'تَفَاعُلٌ',
    addedLettersMl: '+2 അക്ഷരം (തുടക്കത്തിൽ تَـ + മധ്യത്തിൽ ا)',
    meaningShiftMl: 'ഇരുകൂട്ടരും തമ്മിലുള്ള പരസ്പര പ്രവൃത്തി (Reciprocal)',
    baseRootAr: 'عَاوَنَ',
    baseMeaningMl: 'സഹായിച്ചു',
    derivedAr: 'تَعَاوَنَ',
    derivedMeaningMl: 'പരസ്പരം സഹകരിച്ചു',
    pastAr: 'تَعَاوَنَ',
    presentAr: 'يَتَعَاوَنُ',
    imperativeAr: 'تَعَاوَنْ',
    masdarAr: 'تَعَاوُنٌ',
    tr: 'തആവന — യതആവനു — തആവൻ — തആവുനുൻ',
    exampleAr: 'تَعَاوَنَ الْفَرِيقُ عَلَى النَّجَاحِ',
    exampleTr: 'തആവനൽ ഫരീഖു അലൻ-നജാഹി',
    exampleMl: 'വിജയത്തിനായി ടീം പരസ്പരം സഹകരിച്ചു',
  },
  {
    id: 'form_x_istafala',
    formRoman: 'Form X',
    patternAr: 'اِسْتَفْعَلَ',
    masdarPatternAr: 'اِسْتِفْعَالٌ',
    addedLettersMl: '+3 അക്ഷരം (തുടക്കത്തിൽ اِسْتَـ)',
    meaningShiftMl: 'ആവശ്യപ്പെടൽ / തേടൽ / പ്രയോജനപ്പെടുത്തൽ (Seeking / Requesting)',
    baseRootAr: 'غَفَرَ',
    baseMeaningMl: 'പൊറുത്തു',
    derivedAr: 'اِسْتَغْفَرَ',
    derivedMeaningMl: 'പാപമോചനം തേടി',
    pastAr: 'اِسْتَغْفَرَ',
    presentAr: 'يَسْتَغْفِرُ',
    imperativeAr: 'اِسْتَغْفِرْ',
    masdarAr: 'اِسْتِغْفَارٌ',
    tr: 'ഇസ്തഗ്ഫറ — യസ്തഗ്ഫിറു — ഇസ്തഗ്ഫിർ — ഇസ്തിഗ്ഫാറുൻ',
    exampleAr: 'اِسْتَغْفَرَ الْمُؤْمِنُ رَبَّهُ بِإِخْلَاصٍ',
    exampleTr: 'ഇസ്തഗ്ഫറൽ മുഅ്മിനു റബ്ബഹു ബി-ഇഖ്‌ലാസ്വിൻ',
    exampleMl: 'വിശ്വാസി ആത്മാർത്ഥമായി തന്റെ രക്ഷിതാവിനോട് പാപമോചനം തേടി',
  },
] as const;

export const RUBAI_PATTERNS: readonly RubaiPatternEntry[] = [
  {
    id: 'rubai_mujarrad',
    kindLabelMl: 'റുബാഈ മുജർറദ് (4-അക്ഷര അടിസ്ഥാനം)',
    kindLabelAr: 'رُبَاعِيّ مُجَرَّد',
    patternAr: 'فَعْلَلَ — يُفَعْلِلُ',
    explanationMl:
      'നാലു മൂലാക്ഷരങ്ങൾ മാത്രമുള്ള അടിസ്ഥാന ക്രിയ. ഇതിന് ഒരേയൊരു ബാബ് മാത്രമേയുള്ളൂ; വർത്തമാനകാലം എപ്പോഴും ളമ്മുള്ള يُـ ൽ തുടങ്ങുന്നു.',
    examples: [
      {
        pastAr: 'تَرْجَمَ',
        presentAr: 'يُتَرْجِمُ',
        imperativeAr: 'تَرْجِمْ',
        masdarAr: 'تَرْجَمَةٌ',
        tr: 'തർജമ — യുതർജിമു — തർജിം — തർജമതുൻ',
        ml: 'വിവർത്തനം ചെയ്തു',
      },
      {
        pastAr: 'دَحْرَجَ',
        presentAr: 'يُدَحْرِجُ',
        imperativeAr: 'دَحْرِجْ',
        masdarAr: 'دَحْرَجَةٌ',
        tr: 'ദഹ്‌റജ — യുദഹ്‌രിജു — ദഹ്‌രിജ് — ദഹ്‌റജതുൻ',
        ml: 'ഉരുട്ടി',
      },
    ],
  },
  {
    id: 'rubai_mazid_tafalala',
    kindLabelMl: 'റുബാഈ മസീദ് (+1 അക്ഷരം: تَـ)',
    kindLabelAr: 'رُبَاعِيّ مَزِيد · تَفَعْلَلَ',
    patternAr: 'تَفَعْلَلَ — يَتَفَعْلَلُ',
    explanationMl:
      'നാലക്ഷര ക്രിയയ്ക്ക് മുമ്പ് تَـ ചേരുമ്പോൾ ആ പ്രവൃത്തി സ്വയം സംഭവിക്കുന്ന അർത്ഥം (ഉരുട്ടി → ഉരുണ്ടു) ലഭിക്കുന്നു.',
    examples: [
      {
        pastAr: 'تَدَحْرَجَ',
        presentAr: 'يَتَدَحْرَجُ',
        imperativeAr: 'تَدَحْرَجْ',
        masdarAr: 'تَدَحْرُجٌ',
        tr: 'തദഹ്‌റജ — യതദഹ്‌റജു — തദഹ്‌റജ് — തദഹ്‌റുജുൻ',
        ml: 'സ്വയം ഉരുണ്ടു',
      },
    ],
  },
  {
    id: 'rubai_mazid_ifalalla',
    kindLabelMl: 'റുബാഈ മസീദ് (+2 അക്ഷരം: اِ + ശദ്ദ്)',
    kindLabelAr: 'رُبَاعِيّ مَزِيد · اِفْعَلَلَّ',
    patternAr: 'اِفْعَلَلَّ — يَفْعَلِلُّ',
    explanationMl:
      'തുടക്കത്തിൽ اِ ചേർക്കുകയും അവസാന അക്ഷരത്തിന് ശദ്ദ് (ـّ) നൽകുകയും ചെയ്യുമ്പോൾ ആഴത്തിലുള്ള സ്ഥിരതയും തീവ്രതയും പ്രകടിപ്പിക്കുന്നു.',
    examples: [
      {
        pastAr: 'اِطْمَأَنَّ',
        presentAr: 'يَطْمَئِنُّ',
        imperativeAr: 'اِطْمَئِنَّ',
        masdarAr: 'اِطْمِئْنَانٌ',
        tr: 'ഇത്വ്‌മഅന്ന — യത്വ്‌മഇന്നു — ഇത്വ്‌മഇന്ന — ഇത്വ്‌മിഅ്നാനുൻ',
        ml: 'സമാധാനിച്ചു / ശാന്തമായി',
      },
    ],
  },
] as const;

export const SOUND_WEAK_VERBS: readonly SoundWeakVerbEntry[] = [
  {
    id: 'sahih_salim',
    group: 'sahih',
    typeAr: 'سَالِم',
    typeMl: 'സാലിം (പൂർണ്ണ ബലമുള്ളത്)',
    typeEn: 'Sound Regular',
    examplePastAr: 'كَتَبَ',
    examplePresentAr: 'يَكْتُبُ',
    exampleImperativeAr: 'اُكْتُبْ',
    tr: 'കതബ — യക്തുബു',
    meaningMl: 'എഴുതി',
    conjugationTipMl:
      'മൂലാക്ഷരങ്ങളിൽ ദുർബല അക്ഷരങ്ങളോ (و ا ي) ഹംസയോ ഇരട്ടിപ്പോ ഇല്ല. എല്ലാ കാലങ്ങളിലും മൂന്ന് അക്ഷരങ്ങളും മാറ്റമില്ലാതെ നിൽക്കും.',
    changeDemoAr: 'كَتَبَ → كَتَبْتُ → يَكْتُبُ → اُكْتُبْ',
  },
  {
    id: 'sahih_mahmuz',
    group: 'sahih',
    typeAr: 'مَهْمُوز',
    typeMl: 'മഹ്‌മൂസ് (ഹംസ ഉള്ളത്)',
    typeEn: 'Hamzated',
    examplePastAr: 'أَكَلَ',
    examplePresentAr: 'يَأْكُلُ',
    exampleImperativeAr: 'كُلْ',
    tr: 'അകല — യഅ്കുലു — കുൽ',
    meaningMl: 'കഴിച്ചു',
    conjugationTipMl:
      'മൂലാക്ഷരങ്ങളിലൊന്ന് ഹംസ (ء) ആണ്. ഉച്ചാരണ എളുപ്പത്തിനായി ചില ആജ്ഞാരൂപങ്ങളിൽ (أَكَلَ → كُلْ, أَخَذَ → خُذْ) ആദ്യ ഹംസ ലോപിക്കുന്നു.',
    changeDemoAr: 'أَكَلَ → يَأْكُلُ → كُلْ (ആദ്യ ء ലോപിച്ചു)',
  },
  {
    id: 'sahih_mudaaf',
    group: 'sahih',
    typeAr: 'مُضَاعَف',
    typeMl: 'മുളാഅഫ് (ഇരട്ടിപ്പുള്ളത്)',
    typeEn: 'Doubled / Geminate',
    examplePastAr: 'مَدَّ',
    examplePresentAr: 'يَمُدُّ',
    exampleImperativeAr: 'مُدَّ',
    tr: 'മദ്ദ — യമുദ്ദു',
    meaningMl: 'നീട്ടി',
    conjugationTipMl:
      'രണ്ടാമത്തെയും മൂന്നാമത്തെയും അക്ഷരങ്ങൾ ഒന്നായതിനാൽ ശദ്ദ് (ـّ) വരുന്നു. أَنَا / نَحْنُ ചേരുമ്പോൾ ശദ്ദ് വേർപെട്ട് രണ്ട് അക്ഷരമായി മാറും (مَدَدْتُ).',
    changeDemoAr: 'مَدَّ → مَدَدْتُ (ശദ്ദ് വേർപെട്ടു) → يَمُدُّ',
  },
  {
    id: 'mutall_mithal',
    group: 'mutall',
    typeAr: 'مِثَال',
    typeMl: 'മിസാൽ (തുടക്കം ദുർബലം)',
    typeEn: 'Assimilated (1st Weak)',
    examplePastAr: 'وَجَدَ',
    examplePresentAr: 'يَجِدُ',
    exampleImperativeAr: 'جِدْ',
    tr: 'വജദ — യജിദു — ജിദ്',
    meaningMl: 'കണ്ടെത്തി',
    conjugationTipMl:
      'ആദ്യ മൂലാക്ഷരം و ആകുമ്പോൾ വർത്തമാനകാലത്തിലും ആജ്ഞാരൂപത്തിലും ആ و ലോപിക്കുന്നു (وَجَدَ → يَجِدُ → جِدْ).',
    changeDemoAr: 'وَجَدَ → يَجِدُ → جِدْ (ആദ്യ و ലോപിച്ചു)',
  },
  {
    id: 'mutall_ajwaf',
    group: 'mutall',
    typeAr: 'أَجْوَف',
    typeMl: 'അജ്‌വഫ് (നടുവ് ദുർബലം)',
    typeEn: 'Hollow (Middle Weak)',
    examplePastAr: 'قَالَ',
    examplePresentAr: 'يَقُولُ',
    exampleImperativeAr: 'قُلْ',
    tr: 'ഖാല — യഖൂലു — ഖുൽ',
    meaningMl: 'പറഞ്ഞു',
    conjugationTipMl:
      'നടുവിലെ അലിഫ് യഥാർത്ഥത്തിൽ و / ي ആണ്. അവസാന അക്ഷരത്തിന് സുകൂൻ വരുമ്പോൾ (قُلْتُ, قُلْ, لَمْ يَقُلْ) നടുവിലെ ദുർബല അക്ഷരം ലോപിക്കുന്നു.',
    changeDemoAr: 'قَالَ → يَقُولُ → قُلْتُ / قُلْ (നടുവിലെ و വീണു)',
  },
  {
    id: 'mutall_naqis',
    group: 'mutall',
    typeAr: 'نَاقِص',
    typeMl: 'നാഖിസ് (അവസാനം ദുർബലം)',
    typeEn: 'Defective (Final Weak)',
    examplePastAr: 'دَعَا',
    examplePresentAr: 'يَدْعُو',
    exampleImperativeAr: 'اُدْعُ',
    tr: 'ദആ — യദ്‌ഊ — ഉദ്‌ഉ',
    meaningMl: 'പ്രാർത്ഥിച്ചു / വിളിച്ചു',
    conjugationTipMl:
      'അവസാന അക്ഷരം و / ي ആയതിനാൽ ആജ്ഞാരൂപത്തിലും ജസ്മിലും (اُدْعُ, لَمْ يَدْعُ) അവസാന ദുർബല അക്ഷരം വീഴുകയും മുമ്പത്തെ ഹറകത്ത് നിലനിൽക്കുകയും ചെയ്യുന്നു.',
    changeDemoAr: 'دَعَا → يَدْعُو → اُدْعُ (അവസാന و വീണു)',
  },
] as const;

export const SENTENCE_TYPE_COMPARISONS: readonly SentenceTypeComparison[] = [
  {
    id: 'ismiyyah',
    titleAr: 'الجُمْلَة الاِسْمِيَّة',
    titleMl: 'നാമവാക്യം',
    titleEn: 'Nominal Sentence',
    formulaAr: 'مُبْتَدَأ (ـُ) + خَبَر (ـٌ)',
    formulaMl: 'വിഷയം (മുബ്തദഅ്) + വിവരണം (ഖബർ)',
    ruleMl:
      'നാമത്തിൽ (اِسْم) തുടങ്ങുന്ന വാക്യം. മുബ്തദഅ് സാധാരണയായി അലിഫ്-ലാം ഉള്ളതും (الـ) ഖബർ അലിഫ്-ലാം ഇല്ലാത്തതുമായിരിക്കും; രണ്ടും റഫ്ഇൽ (ـُ / ـٌ) നിൽക്കും.',
    examples: [
      {
        id: 'ism_1',
        ar: 'الطَّالِبُ مُجْتَهِدٌ',
        tr: 'അത്ത്വാലിബു മുജ്തഹിദുൻ',
        ml: 'വിദ്യാർത്ഥി കഠിനാധ്വാനിയാണ്',
        tokens: [
          { stem: 'الطَّالِب', ending: 'ُ', caseKind: 'raf', roleAr: 'مُبْتَدَأ', roleMl: 'മുബ്തദഅ് (റഫ്അ്)', meaningMl: 'വിദ്യാർത്ഥി' },
          { stem: 'مُجْتَهِد', ending: 'ٌ', caseKind: 'raf', roleAr: 'خَبَر', roleMl: 'ഖബർ (റഫ്അ്)', meaningMl: 'കഠിനാധ്വാനി' },
        ],
      },
      {
        id: 'ism_2',
        ar: 'الْكِتَابُ فِي الْحَقِيبَةِ',
        tr: 'അൽ-കിതാബു ഫിൽ ഹഖീബതി',
        ml: 'പുസ്തകം ബാഗിനുള്ളിലാണ്',
        tokens: [
          { stem: 'الْكِتَاب', ending: 'ُ', caseKind: 'raf', roleAr: 'مُبْتَدَأ', roleMl: 'മുബ്തദഅ് (റഫ്അ്)', meaningMl: 'പുസ്തകം' },
          { stem: 'فِي', ending: '', caseKind: 'jarr', roleAr: 'حَرْفُ جَرٍّ', roleMl: 'അവ്യയം', meaningMl: 'ഉള്ളിൽ' },
          { stem: 'الْحَقِيبَة', ending: 'ِ', caseKind: 'jarr', roleAr: 'اِسْم مَجْرُور', roleMl: 'മജ്‌റൂർ (ജർ)', meaningMl: 'ബാഗ്' },
        ],
      },
      {
        id: 'ism_3',
        ar: 'الْعِلْمُ نُورٌ',
        tr: 'അൽ-ഇൽമു നൂറുൻ',
        ml: 'അറിവ് പ്രകാശമാണ്',
        tokens: [
          { stem: 'الْعِلْم', ending: 'ُ', caseKind: 'raf', roleAr: 'مُبْتَدَأ', roleMl: 'മുബ്തദഅ് (റഫ്അ്)', meaningMl: 'അറിവ്' },
          { stem: 'نُور', ending: 'ٌ', caseKind: 'raf', roleAr: 'خَبَر', roleMl: 'ഖബർ (റഫ്അ്)', meaningMl: 'പ്രകാശം' },
        ],
      },
    ],
  },
  {
    id: 'filiyyah',
    titleAr: 'الجُمْلَة الفِعْلِيَّة',
    titleMl: 'ക്രിയാവാക്യം',
    titleEn: 'Verbal Sentence',
    formulaAr: 'فِعْل + فَاعِل (ـُ) + مَفْعُول (ـَ)',
    formulaMl: 'ക്രിയ (ഫിഅ്‌ൽ) + കർത്താവ് (ഫാഇൽ) + കർമ്മം (മഫ്ഊൽ)',
    ruleMl:
      'ക്രിയയിൽ (فِعْل) തുടങ്ങുന്ന വാക്യം. പ്രവൃത്തി ചെയ്യുന്ന കർത്താവ് (فَاعِل) എപ്പോഴും റഫ്ഇലും (ـُ) പ്രവൃത്തിയുടെ ഫലം ഏൽക്കുന്ന കർമ്മം (مَفْعُول بِهِ) എപ്പോഴും നസ്ബിലും (ـَ) നിൽക്കും.',
    examples: [
      {
        id: 'fil_1',
        ar: 'كَتَبَ الطَّالِبُ الدَّرْسَ',
        tr: 'കതബത്ത്വാലിബുദ്-ദർസ',
        ml: 'വിദ്യാർത്ഥി പാഠം എഴുതി',
        tokens: [
          { stem: 'كَتَبَ', ending: '', caseKind: 'verb', roleAr: 'فِعْل مَاضٍ', roleMl: 'ക്രിയ', meaningMl: 'എഴുതി' },
          { stem: 'الطَّالِب', ending: 'ُ', caseKind: 'raf', roleAr: 'فَاعِل', roleMl: 'കർത്താവ് (റഫ്അ്)', meaningMl: 'വിദ്യാർത്ഥി' },
          { stem: 'الدَّرْس', ending: 'َ', caseKind: 'nasb', roleAr: 'مَفْعُول بِهِ', roleMl: 'കർമ്മം (നസ്ബ്)', meaningMl: 'പാഠം' },
        ],
      },
      {
        id: 'fil_2',
        ar: 'قَرَأَتْ فَاطِمَةُ الْكِتَابَ',
        tr: 'ഖറഅത് ഫാത്വിമതുൽ കിതാബ',
        ml: 'ഫാത്തിമ പുസ്തകം വായിച്ചു',
        tokens: [
          { stem: 'قَرَأَتْ', ending: '', caseKind: 'verb', roleAr: 'فِعْل مَاضٍ', roleMl: 'ക്രിയ', meaningMl: 'വായിച്ചു' },
          { stem: 'فَاطِمَة', ending: 'ُ', caseKind: 'raf', roleAr: 'فَاعِل', roleMl: 'കർത്താവ് (റഫ്അ്)', meaningMl: 'ഫാത്തിമ' },
          { stem: 'الْكِتَاب', ending: 'َ', caseKind: 'nasb', roleAr: 'مَفْعُول بِهِ', roleMl: 'കർമ്മം (നസ്ബ്)', meaningMl: 'പുസ്തകം' },
        ],
      },
      {
        id: 'fil_3',
        ar: 'يَشْرَبُ الْوَلَدُ الْمَاءَ فِي الْمَطْبَخِ',
        tr: 'യശ്‌റബുൽ വലദുൽ മാഅ ഫിൽ മത്വ്ബഖി',
        ml: 'കുട്ടി അടുക്കളയിൽ വെള്ളം കുടിക്കുന്നു',
        tokens: [
          { stem: 'يَشْرَبُ', ending: '', caseKind: 'verb', roleAr: 'فِعْل مُضَارِع', roleMl: 'ക്രിയ', meaningMl: 'കുടിക്കുന്നു' },
          { stem: 'الْوَلَد', ending: 'ُ', caseKind: 'raf', roleAr: 'فَاعِل', roleMl: 'കർത്താവ് (റഫ്അ്)', meaningMl: 'കുട്ടി' },
          { stem: 'الْمَاء', ending: 'َ', caseKind: 'nasb', roleAr: 'مَفْعُول بِهِ', roleMl: 'കർമ്മം (നസ്ബ്)', meaningMl: 'വെള്ളം' },
          { stem: 'فِي', ending: '', caseKind: 'jarr', roleAr: 'حَرْفُ جَرٍّ', roleMl: 'അവ്യയം', meaningMl: 'ൽ' },
          { stem: 'الْمَطْبَخ', ending: 'ِ', caseKind: 'jarr', roleAr: 'اِسْم مَجْرُور', roleMl: 'മജ്‌റൂർ (ജർ)', meaningMl: 'അടുക്കള' },
        ],
      },
    ],
  },
] as const;

export const TRANSITIVITY_GROUPS: readonly TransitivityGroup[] = [
  {
    id: 'lazim',
    titleAr: 'الفِعْلُ اللَّازِم',
    titleMl: 'അകർമ്മക ക്രിയ',
    titleEn: 'Intransitive Verb',
    formulaAr: 'فِعْل + فَاعِل (ـُ) [+ حَرْفُ جَرٍّ + اِسْم (ـِ)]',
    ruleMl:
      'കർമ്മം (مَفْعُول بِهِ) ആവശ്യമില്ലാതെ കർത്താവ് (فَاعِل) മാത്രം ചേർന്നാൽ അർത്ഥം പൂർണ്ണമാകുന്ന ക്രിയ. സ്ഥലമോ ദിശയോ പറയാൻ അവ്യയം (إِلَى / فِي) ചേർക്കാം.',
    examples: [
      {
        id: 'laz_1',
        ar: 'جَلَسَ الطَّالِبُ',
        tr: 'ജലസത്ത്വാലിബു',
        ml: 'വിദ്യാർത്ഥി ഇരുന്നു',
        tokens: [
          { stem: 'جَلَسَ', ending: '', caseKind: 'verb', roleAr: 'فِعْل لَازِم', roleMl: 'അകർമ്മക ക്രിയ', meaningMl: 'ഇരുന്നു' },
          { stem: 'الطَّالِب', ending: 'ُ', caseKind: 'raf', roleAr: 'فَاعِل', roleMl: 'കർത്താവ് (ـُ)', meaningMl: 'വിദ്യാർത്ഥി' },
        ],
      },
      {
        id: 'laz_2',
        ar: 'ذَهَبَ طَارِقٌ إِلَى السُّوقِ',
        tr: 'ദഹബ ത്വാരിഖുൻ ഇലസ്-സൂഖി',
        ml: 'താരിഖ് മാർക്കറ്റിലേക്ക് പോയി',
        tokens: [
          { stem: 'ذَهَبَ', ending: '', caseKind: 'verb', roleAr: 'فِعْل لَازِم', roleMl: 'അകർമ്മക ക്രിയ', meaningMl: 'പോയി' },
          { stem: 'طَارِق', ending: 'ٌ', caseKind: 'raf', roleAr: 'فَاعِل', roleMl: 'കർത്താവ് (ـٌ)', meaningMl: 'താരിഖ്' },
          { stem: 'إِلَى', ending: '', caseKind: 'jarr', roleAr: 'حَرْفُ جَرٍّ', roleMl: 'അവ്യയം', meaningMl: 'ലേക്ക്' },
          { stem: 'السُّوق', ending: 'ِ', caseKind: 'jarr', roleAr: 'مَجْرُور', roleMl: 'മജ്‌റൂർ (ـِ)', meaningMl: 'മാർക്കറ്റ്' },
        ],
      },
    ],
  },
  {
    id: 'mutaaddi',
    titleAr: 'الفِعْلُ المُتَعَدِّي',
    titleMl: 'സകർമ്മക ക്രിയ',
    titleEn: 'Transitive Verb',
    formulaAr: 'فِعْل + فَاعِل (ـُ) + مَفْعُول بِهِ (ـَ)',
    ruleMl:
      'അർത്ഥം പൂർണ്ണമാകാൻ കർത്താവിനോടൊപ്പം (فَاعِل) നേരിട്ട് ഒരു കർമ്മവും (مَفْعُول بِهِ — നസ്ബ് ـَ) ആവശ്യമുള്ള ക്രിയ. "എന്ത് / ആരെ?" എന്ന ചോദ്യത്തിന് ഉത്തരം നൽകുന്നു.',
    examples: [
      {
        id: 'mut_1',
        ar: 'فَتَحَ الْوَلَدُ الْبَابَ',
        tr: 'ഫതഹൽ വലദുൽ ബാബ',
        ml: 'കുട്ടി വാതിൽ തുറന്നു',
        tokens: [
          { stem: 'فَتَحَ', ending: '', caseKind: 'verb', roleAr: 'فِعْل مُتَعَدٍّ', roleMl: 'സകർമ്മക ക്രിയ', meaningMl: 'തുറന്നു' },
          { stem: 'الْوَلَد', ending: 'ُ', caseKind: 'raf', roleAr: 'فَاعِل', roleMl: 'കർത്താവ് (ـُ)', meaningMl: 'കുട്ടി' },
          { stem: 'الْبَاب', ending: 'َ', caseKind: 'nasb', roleAr: 'مَفْعُول بِهِ', roleMl: 'കർമ്മം (ـَ)', meaningMl: 'വാതിൽ' },
        ],
      },
      {
        id: 'mut_2',
        ar: 'سَمِعَ الْمُعَلِّمُ السُّؤَالَ',
        tr: 'സമിഅൽ മുഅല്ലിമുസ്-സുആല',
        ml: 'അധ്യാപകൻ ചോദ്യം കേട്ടു',
        tokens: [
          { stem: 'سَمِعَ', ending: '', caseKind: 'verb', roleAr: 'فِعْل مُتَعَدٍّ', roleMl: 'സകർമ്മക ക്രിയ', meaningMl: 'കേട്ടു' },
          { stem: 'الْمُعَلِّم', ending: 'ُ', caseKind: 'raf', roleAr: 'فَاعِل', roleMl: 'കർത്താവ് (ـُ)', meaningMl: 'അധ്യാപകൻ' },
          { stem: 'السُّؤَال', ending: 'َ', caseKind: 'nasb', roleAr: 'مَفْعُول بِهِ', roleMl: 'കർമ്മം (ـَ)', meaningMl: 'ചോദ്യം' },
        ],
      },
    ],
  },
] as const;

export const IRAB_ENDING_LEGEND = [
  {
    caseKind: 'raf' as const,
    markerAr: 'ـُ / ـٌ',
    nameAr: 'الرَّفْع',
    nameMl: 'റഫ്അ് (Nominative)',
    rolesMl: 'മുബ്തദഅ് · ഖബർ · കർത്താവ് (فَاعِل)',
  },
  {
    caseKind: 'nasb' as const,
    markerAr: 'ـَ / ـً',
    nameAr: 'النَّصْب',
    nameMl: 'നസ്ബ് (Accusative)',
    rolesMl: 'കർമ്മം (مَفْعُول بِهِ)',
  },
  {
    caseKind: 'jarr' as const,
    markerAr: 'ـِ / ـٍ',
    nameAr: 'الجَرّ',
    nameMl: 'ജർ (Genitive)',
    rolesMl: 'അവ്യയത്തിന് ശേഷമുള്ള നാമം (اِسْم مَجْرُور)',
  },
] as const;
