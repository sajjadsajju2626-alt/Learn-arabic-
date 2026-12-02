import type { TenseFormulaCard } from './verbConjugations';

export interface GrammarPrepositionItem {
  id: string;
  ar: string;
  tr: string;
  ml: string;
  en: string;
  usageMl: string;
  exampleAr: string;
  exampleTr: string;
  exampleMl: string;
}

export interface AttachedPronounForm {
  ar: string;
  stem: string;
  suffix: string;
  tr: string;
  ml: string;
  exampleAr: string;
  exampleTr: string;
  exampleMl: string;
}

export interface AttachedPronounNoun {
  id: 'kitab' | 'bayt' | 'qalam';
  baseAr: string;
  baseTr: string;
  meaningMl: string;
  meaningEn: string;
}

export interface AttachedPronounRow {
  key: 'ana' | 'anta' | 'anti' | 'huwa' | 'hiya' | 'nahnu' | 'hum';
  pronounAr: string;
  pronounTr: string;
  pronounMl: string;
  suffixAr: string;
  forms: Record<AttachedPronounNoun['id'], AttachedPronounForm>;
}

export interface ProhibitionRuleCard {
  key: 'prohibition';
  titleMl: string;
  titleAr: string;
  titleEn: string;
  markerSummaryAr: string;
  formulaMl: string;
  exampleSummaryAr: string;
  exampleSummaryMl: string;
  unitsLabel: string;
}

export const PROHIBITION_FORMULA_CARD: ProhibitionRuleCard = {
  key: 'prohibition',
  titleMl: 'നിരോധനരൂപം',
  titleAr: 'النَّهْي',
  titleEn: 'Prohibition',
  markerSummaryAr: 'لَا تَفْعَلْ · لَا تَفْعَلِي · لَا تَفْعَلُوا',
  formulaMl:
    'രണ്ടാം പുരുഷ വർത്തമാനകാല ക്രിയയ്ക്ക് മുമ്പ് لَا ചേർത്ത് ജസ്മ് (ഏകവചനത്തിൽ സുകൂൻ ـْ, സ്ത്രീലിംഗത്തിലും ബഹുവചനത്തിലും ن നീക്കൽ) നൽകുന്നു.',
  exampleSummaryAr: 'لَا تَذْهَبْ · لَا تَذْهَبِي · لَا تَذْهَبُوا',
  exampleSummaryMl: 'പോകരുത് (പു.) · പോകരുത് (സ്ത്രീ.) · നിങ്ങൾ പോകരുത്',
  unitsLabel: 'യൂണിറ്റ് 22 · 33',
};

export const GRAMMAR_PREPOSITIONS: readonly GrammarPrepositionItem[] = [
  {
    id: 'fi',
    ar: 'فِي',
    tr: 'ഫീ',
    ml: 'ൽ / ഉള്ളിൽ',
    en: 'In / Inside',
    usageMl: 'സ്ഥലമോ സമയമോ സൂചിപ്പിക്കാൻ ഉപയോഗിക്കുന്നു; തുടർന്നു വരുന്ന നാമത്തിന് കസ്റ് (ـِ) നൽകുന്നു.',
    exampleAr: 'الْكِتَابُ فِي الْحَقِيبَةِ',
    exampleTr: 'അൽ-കിതാബു ഫിൽ ഹഖീബതി',
    exampleMl: 'പുസ്തകം ബാഗിനുള്ളിലാണ്',
  },
  {
    id: 'ala',
    ar: 'عَلَى',
    tr: 'അലാ',
    ml: 'മുകളിൽ / മേൽ',
    en: 'On / Upon',
    usageMl: 'ഒരു വസ്തുവിന്റെ ഉപരിതലത്തിലോ മുകളിലോ ഉള്ള സ്ഥാനം കാണിക്കാൻ ഉപയോഗിക്കുന്നു.',
    exampleAr: 'الْقَلَمُ عَلَى الْمَكْتَبِ',
    exampleTr: 'അൽ-ഖലമു അലൽ മക്തബി',
    exampleMl: 'പേന മേശയുടെ മുകളിലാണ്',
  },
  {
    id: 'ila',
    ar: 'إِلَى',
    tr: 'ഇലാ',
    ml: 'ലേക്ക്',
    en: 'To / Towards',
    usageMl: 'ലക്ഷ്യസ്ഥാനത്തേക്കോ ദിശയിലേക്കോ ഉള്ള യാത്ര സൂചിപ്പിക്കുന്നു.',
    exampleAr: 'ذَهَبَ طَارِقٌ إِلَى الْمَسْجِدِ',
    exampleTr: 'ദഹബ ത്വാരിഖുൻ ഇലൽ മസ്ജിദി',
    exampleMl: 'താരിഖ് പള്ളിയിലേക്ക് പോയി',
  },
  {
    id: 'min',
    ar: 'مِنْ',
    tr: 'മിൻ',
    ml: 'ൽ നിന്ന്',
    en: 'From',
    usageMl: 'ആരംഭ സ്ഥാനം അല്ലെങ്കിൽ ഉറവിടം കാണിക്കാൻ ഉപയോഗിക്കുന്നു (അലിഫ്-ലാമിന് മുമ്പ് مِنَ).',
    exampleAr: 'خَرَجْتُ مِنَ الْبَيْتِ صَبَاحًا',
    exampleTr: 'ഖറജ്തു മിനൽ ബയ്തി സബാഹൻ',
    exampleMl: 'ഞാൻ രാവിലെ വീട്ടിൽ നിന്ന് പുറപ്പെട്ടു',
  },
  {
    id: 'an',
    ar: 'عَنْ',
    tr: 'അൻ',
    ml: 'കുറിച്ച് / നിന്നും',
    en: 'About / Away from',
    usageMl: 'ഒരു വിഷയത്തെക്കുറിച്ച് സംസാരിക്കാനോ അകലം സൂചിപ്പിക്കാനോ ഉപയോഗിക്കുന്നു.',
    exampleAr: 'سَأَلَ الطَّالِبُ عَنِ الدَّرْسِ',
    exampleTr: 'സഅലത്ത്വാലിബു അനിദ്-ദർസി',
    exampleMl: 'വിദ്യാർത്ഥി പാഠത്തെക്കുറിച്ച് ചോദിച്ചു',
  },
  {
    id: 'maa',
    ar: 'مَعَ',
    tr: 'മഅ',
    ml: 'ഒപ്പം / കൂടെ',
    en: 'With / Together',
    usageMl: 'സഹവാസം അല്ലെങ്കിൽ കൂടെയുള്ള ആളെ കാണിക്കാൻ ഉപയോഗിക്കുന്ന ളർഫ് (അവ്യയം).',
    exampleAr: 'أَجْلِسُ مَعَ صَدِيقِي فِي الْفَصْلِ',
    exampleTr: 'അജ്‌ലിസു മഅ സദീഖീ ഫിൽ ഫസ്‌ലി',
    exampleMl: 'ഞാൻ ക്ലാസ്സിൽ എന്റെ സുഹൃത്തിനോടൊപ്പം ഇരിക്കുന്നു',
  },
  {
    id: 'li',
    ar: 'لِـ',
    tr: 'ലി',
    ml: 'ക്കായി / ന്റെ',
    en: 'For / Belonging to',
    usageMl: 'ഉടമസ്ഥത അല്ലെങ്കിൽ ഉദ്ദേശ്യം കാണിക്കാൻ നാമത്തോട് ചേർത്ത് എഴുതുന്നു (لِـ + الْـ = لِلْـ).',
    exampleAr: 'هٰذَا الْكِتَابُ لِلْمُعَلِّمِ',
    exampleTr: 'ഹാദൽ കിതാബു ലിൽ-മുഅല്ലിമി',
    exampleMl: 'ഈ പുസ്തകം അധ്യാപകന്റേതാണ്',
  },
  {
    id: 'bi',
    ar: 'بِـ',
    tr: 'ബി',
    ml: 'കൊണ്ട് / വഴി',
    en: 'By / With (means)',
    usageMl: 'ഉപകരണം, മാർഗ്ഗം അല്ലെങ്കിൽ രീതി സൂചിപ്പിക്കാൻ നാമത്തിന്റെ തുടക്കത്തിൽ ചേർക്കുന്നു.',
    exampleAr: 'أَكْتُبُ الدَّرْسَ بِالْقَلَمِ',
    exampleTr: 'അക്തുബുദ്-ദർസ ബിൽ-ഖലമി',
    exampleMl: 'ഞാൻ പേന കൊണ്ട് പാഠം എഴുതുന്നു',
  },
] as const;

export const ATTACHED_PRONOUN_NOUNS: readonly AttachedPronounNoun[] = [
  { id: 'kitab', baseAr: 'كِتَابٌ', baseTr: 'കിതാബുൻ', meaningMl: 'പുസ്തകം', meaningEn: 'Book' },
  { id: 'bayt', baseAr: 'بَيْتٌ', baseTr: 'ബയ്തുൻ', meaningMl: 'വീട്', meaningEn: 'House' },
  { id: 'qalam', baseAr: 'قَلَمٌ', baseTr: 'ഖലമുൻ', meaningMl: 'പേന', meaningEn: 'Pen' },
] as const;

export const ATTACHED_PRONOUN_ROWS: readonly AttachedPronounRow[] = [
  {
    key: 'ana',
    pronounAr: 'أَنَا',
    pronounTr: 'അന',
    pronounMl: 'എന്റെ (My)',
    suffixAr: 'ـِي',
    forms: {
      kitab: {
        ar: 'كِتَابِي',
        stem: 'كِتَاب',
        suffix: 'ِي',
        tr: 'കിതാബീ',
        ml: 'എന്റെ പുസ്തകം',
        exampleAr: 'هٰذَا كِتَابِي الْجَدِيدُ',
        exampleTr: 'ഹാദാ കിതാബിൽ ജദീദു',
        exampleMl: 'ഇത് എന്റെ പുതിയ പുസ്തകമാണ്',
      },
      bayt: {
        ar: 'بَيْتِي',
        stem: 'بَيْت',
        suffix: 'ِي',
        tr: 'ബയ്തീ',
        ml: 'എന്റെ വീട്',
        exampleAr: 'بَيْتِي قَرِيبٌ مِنَ الْمَسْجِدِ',
        exampleTr: 'ബയ്തീ ഖരീബുൻ മിനൽ മസ്ജിദി',
        exampleMl: 'എന്റെ വീട് പള്ളിക്ക് അടുത്താണ്',
      },
      qalam: {
        ar: 'قَلَمِي',
        stem: 'قَلَم',
        suffix: 'ِي',
        tr: 'ഖലമീ',
        ml: 'എന്റെ പേന',
        exampleAr: 'أَكْتُبُ بِقَلَمِي الْأَزْرَقِ',
        exampleTr: 'അക്തുബു ബി-ഖലമിൽ അസ്റഖി',
        exampleMl: 'ഞാൻ എന്റെ നീല പേന കൊണ്ട് എഴുതുന്നു',
      },
    },
  },
  {
    key: 'anta',
    pronounAr: 'أَنْتَ',
    pronounTr: 'അൻത',
    pronounMl: 'നിന്റെ — പു. (Your m.)',
    suffixAr: 'ـكَ',
    forms: {
      kitab: {
        ar: 'كِتَابُكَ',
        stem: 'كِتَابُ',
        suffix: 'كَ',
        tr: 'കിതാബുക',
        ml: 'നിന്റെ (പു.) പുസ്തകം',
        exampleAr: 'أَيْنَ كِتَابُكَ يَا طَارِقُ؟',
        exampleTr: 'അയ്ന കിതാബുക യാ ത്വാരിഖു?',
        exampleMl: 'താരിഖ്, നിന്റെ പുസ്തകം എവിടെയാണ്?',
      },
      bayt: {
        ar: 'بَيْتُكَ',
        stem: 'بَيْتُ',
        suffix: 'كَ',
        tr: 'ബയ്തുക',
        ml: 'നിന്റെ (പു.) വീട്',
        exampleAr: 'بَيْتُكَ جَمِيلٌ وَوَاسِعٌ',
        exampleTr: 'ബയ്തുക ജമീലുൻ വ വാസിഉൻ',
        exampleMl: 'നിന്റെ വീട് മനോഹരവും വിശാലവുമാണ്',
      },
      qalam: {
        ar: 'قَلَمُكَ',
        stem: 'قَلَمُ',
        suffix: 'كَ',
        tr: 'ഖലമുക',
        ml: 'നിന്റെ (പു.) പേന',
        exampleAr: 'هَلْ هٰذَا قَلَمُكَ عَلَى الطَّاوِلَةِ؟',
        exampleTr: 'ഹൽ ഹാദാ ഖലമുക അലത്ത്വാവിലതി?',
        exampleMl: 'മേശപ്പുറത്തുള്ള ഇത് നിന്റെ പേനയാണോ?',
      },
    },
  },
  {
    key: 'anti',
    pronounAr: 'أَنْتِ',
    pronounTr: 'അൻതി',
    pronounMl: 'നിന്റെ — സ്ത്രീ. (Your f.)',
    suffixAr: 'ـكِ',
    forms: {
      kitab: {
        ar: 'كِتَابُكِ',
        stem: 'كِتَابُ',
        suffix: 'كِ',
        tr: 'കിതാബുകി',
        ml: 'നിന്റെ (സ്ത്രീ.) പുസ്തകം',
        exampleAr: 'كِتَابُكِ مُرَتَّبٌ يَا لَيْلَى',
        exampleTr: 'കിതാബുകി മുറത്തബുൻ യാ ലയ്‌ലാ',
        exampleMl: 'ലൈല, നിന്റെ പുസ്തകം വൃത്തിയുള്ളതാണ്',
      },
      bayt: {
        ar: 'بَيْتُكِ',
        stem: 'بَيْتُ',
        suffix: 'كِ',
        tr: 'ബയ്തുകി',
        ml: 'നിന്റെ (സ്ത്രീ.) വീട്',
        exampleAr: 'هَلْ بَيْتُكِ قَرِيبٌ مِنَ الْمَدْرَسَةِ؟',
        exampleTr: 'ഹൽ ബയ്തുകി ഖരീബുൻ മിനൽ മദ്റസതി?',
        exampleMl: 'നിന്റെ വീട് സ്കൂളിന് അടുത്താണോ?',
      },
      qalam: {
        ar: 'قَلَمُكِ',
        stem: 'قَلَمُ',
        suffix: 'كِ',
        tr: 'ഖലമുകി',
        ml: 'നിന്റെ (സ്ത്രീ.) പേന',
        exampleAr: 'خُذِي قَلَمَكِ مِنْ فَضْلِكِ',
        exampleTr: 'ഖുദീ ഖലമകി മിൻ ഫദ്‌ലികി',
        exampleMl: 'ദയവായി നിന്റെ പേന എടുക്കൂ',
      },
    },
  },
  {
    key: 'huwa',
    pronounAr: 'هُوَ',
    pronounTr: 'ഹുവ',
    pronounMl: 'അവന്റെ (His)',
    suffixAr: 'ـهُ',
    forms: {
      kitab: {
        ar: 'كِتَابُهُ',
        stem: 'كِتَابُ',
        suffix: 'هُ',
        tr: 'കിതാബുഹു',
        ml: 'അവന്റെ പുസ്തകം',
        exampleAr: 'فَتَحَ خَالِدٌ كِتَابَهُ فِي الصَّفِّ',
        exampleTr: 'ഫതഹ ഖാലിദുൻ കിതാബഹു ഫിസ്-സഫ്ഫി',
        exampleMl: 'ഖാലിദ് ക്ലാസ്സിൽ അവന്റെ പുസ്തകം തുറന്നു',
      },
      bayt: {
        ar: 'بَيْتُهُ',
        stem: 'بَيْتُ',
        suffix: 'هُ',
        tr: 'ബയ്തുഹു',
        ml: 'അവന്റെ വീട്',
        exampleAr: 'بَيْتُهُ فِي وَسَطِ الْمَدِينَةِ',
        exampleTr: 'ബയ്തുഹു ഫീ വസത്വിൽ മദീനതി',
        exampleMl: 'അവന്റെ വീട് നഗരമധ്യത്തിലാണ്',
      },
      qalam: {
        ar: 'قَلَمُهُ',
        stem: 'قَلَمُ',
        suffix: 'هُ',
        tr: 'ഖലമുഹു',
        ml: 'അവന്റെ പേന',
        exampleAr: 'نَسِيَ الطَّالِبُ قَلَمَهُ فِي الْبَيْتِ',
        exampleTr: 'നസിയത്ത്വാലിബു ഖലമഹു ഫിൽ ബയ്തി',
        exampleMl: 'വിദ്യാർത്ഥി അവന്റെ പേന വീട്ടിൽ മറന്നു',
      },
    },
  },
  {
    key: 'hiya',
    pronounAr: 'هِيَ',
    pronounTr: 'ഹിയ',
    pronounMl: 'അവളുടെ (Her)',
    suffixAr: 'ـهَا',
    forms: {
      kitab: {
        ar: 'كِتَابُهَا',
        stem: 'كِتَابُ',
        suffix: 'هَا',
        tr: 'കിതാബുഹാ',
        ml: 'അവളുടെ പുസ്തകം',
        exampleAr: 'تَقْرَأُ فَاطِمَةُ كِتَابَهَا بِاهْتِمَامٍ',
        exampleTr: 'തഖ്റഉ ഫാത്തിമത്തു കിതാബഹാ ബിഹ്‌തിമാമിൻ',
        exampleMl: 'ഫാത്തിമ ശ്രദ്ധയോടെ അവളുടെ പുസ്തകം വായിക്കുന്നു',
      },
      bayt: {
        ar: 'بَيْتُهَا',
        stem: 'بَيْتُ',
        suffix: 'هَا',
        tr: 'ബയ്തുഹാ',
        ml: 'അവളുടെ വീട്',
        exampleAr: 'بَيْتُهَا أَمَامَ الْحَدِيقَةِ',
        exampleTr: 'ബയ്തുഹാ അമാമൽ ഹദീഖതി',
        exampleMl: 'അവളുടെ വീട് പൂന്തോട്ടത്തിന് മുന്നിലാണ്',
      },
      qalam: {
        ar: 'قَلَمُهَا',
        stem: 'قَلَمُ',
        suffix: 'هَا',
        tr: 'ഖലമുഹാ',
        ml: 'അവളുടെ പേന',
        exampleAr: 'كَتَبَتْ أَمِينَةُ بِقَلَمِهَا الْأَحْمَرِ',
        exampleTr: 'കതബത് അമീനതു ബി-ഖലമിഹൽ അഹ്മരി',
        exampleMl: 'അമീന അവളുടെ ചുവന്ന പേന കൊണ്ട് എഴുതി',
      },
    },
  },
  {
    key: 'nahnu',
    pronounAr: 'نَحْنُ',
    pronounTr: 'നഹ്നു',
    pronounMl: 'നമ്മുടെ (Our)',
    suffixAr: 'ـنَا',
    forms: {
      kitab: {
        ar: 'كِتَابُنَا',
        stem: 'كِتَابُ',
        suffix: 'نَا',
        tr: 'കിതാബുനാ',
        ml: 'നമ്മുടെ പുസ്തകം',
        exampleAr: 'نَقْرَأُ كِتَابَنَا مَعًا كُلَّ يَوْمٍ',
        exampleTr: 'നഖ്റഉ കിതാബനാ മഅൻ കുല്ല യൗമിൻ',
        exampleMl: 'നാം എല്ലാ ദിവസവും ഒരുമിച്ച് നമ്മുടെ പുസ്തകം വായിക്കുന്നു',
      },
      bayt: {
        ar: 'بَيْتُنَا',
        stem: 'بَيْتُ',
        suffix: 'نَا',
        tr: 'ബയ്തുനാ',
        ml: 'നമ്മുടെ വീട്',
        exampleAr: 'بَيْتُنَا مَفْتُوحٌ لِلضُّيُوفِ',
        exampleTr: 'ബയ്തുനാ മഫ്തൂഹുൻ ലിള്ളുയൂഫി',
        exampleMl: 'നമ്മുടെ വീട് അതിഥികൾക്കായി തുറന്നിരിക്കുന്നു',
      },
      qalam: {
        ar: 'قَلَمُنَا',
        stem: 'قَلَمُ',
        suffix: 'نَا',
        tr: 'ഖലമുനാ',
        ml: 'നമ്മുടെ പേന',
        exampleAr: 'هٰذَا قَلَمُنَا لِكِتَابَةِ الْمُلَاحَظَاتِ',
        exampleTr: 'ഹാദാ ഖലമുനാ ലി-കിതാബതിൽ മുലാഹളാതി',
        exampleMl: 'കുറിപ്പുകൾ എഴുതാനുള്ള നമ്മുടെ പേനയാണിത്',
      },
    },
  },
  {
    key: 'hum',
    pronounAr: 'هُمْ',
    pronounTr: 'ഹും',
    pronounMl: 'അവരുടെ (Their)',
    suffixAr: 'ـهُمْ',
    forms: {
      kitab: {
        ar: 'كِتَابُهُمْ',
        stem: 'كِتَابُ',
        suffix: 'هُمْ',
        tr: 'കിതാബുഹും',
        ml: 'അവരുടെ പുസ്തകം',
        exampleAr: 'يَدْرُسُ الطُّلَّابُ كِتَابَهُمْ جَيِّدًا',
        exampleTr: 'യദ്‌റുസുത്ത്വുല്ലാബു കിതാബഹും ജയ്യിദൻ',
        exampleMl: 'വിദ്യാർത്ഥികൾ അവരുടെ പുസ്തകം നന്നായി പഠിക്കുന്നു',
      },
      bayt: {
        ar: 'بَيْتُهُمْ',
        stem: 'بَيْتُ',
        suffix: 'هُمْ',
        tr: 'ബയ്തുഹും',
        ml: 'അവരുടെ വീട്',
        exampleAr: 'بَيْتُهُمْ بَعِيدٌ عَنِ السُّوقِ',
        exampleTr: 'ബയ്തുഹും ബഈദുൻ അനിസ്-സൂഖി',
        exampleMl: 'അവരുടെ വീട് മാർക്കറ്റിൽ നിന്ന് അകലെയാണ്',
      },
      qalam: {
        ar: 'قَلَمُهُمْ',
        stem: 'قَلَمُ',
        suffix: 'هُمْ',
        tr: 'ഖലമുഹും',
        ml: 'അവരുടെ പേന',
        exampleAr: 'يَكْتُبُونَ الْإِجَابَةَ بِقَلَمِهِمْ',
        exampleTr: 'യക്തുബൂനൽ ഇജാബത ബി-ഖലമിഹിം',
        exampleMl: 'അവർ അവരുടെ പേന കൊണ്ട് ഉത്തരം എഴുതുന്നു',
      },
    },
  },
] as const;

/** Keep type reference used cleanly */
export type GrammarFormulaEntry = TenseFormulaCard | ProhibitionRuleCard;
