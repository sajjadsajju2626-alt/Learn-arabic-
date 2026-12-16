import type { ArabicLetter, LessonQuestion, Unit } from '../types/learning';
import { ADVANCED_UNITS } from './advancedUnits';
import { MASTERY_UNITS } from './masteryUnits';
import { GRAMMAR_UNITS } from './grammarUnits';
import { FLUENCY_UNITS } from './fluencyUnits';
import { CORE_GRAMMAR_UNITS } from './coreGrammarUnits';
import { SYNTAX_UNITS } from './syntaxUnits';
import { ELITE_MASTERY_UNITS } from './eliteMasteryUnits';
import { EXPERT_CLASSICAL_UNITS } from './expertClassicalUnits';
import { FINAL_MASTERY_UNITS } from './finalMasteryUnits';
import { UNITS_51_TO_55 } from './units51to55';
import { UNITS_56_TO_60 } from './units56to60';
import { UNITS_61_TO_65 } from './units61to65';
import { UNITS_66_TO_68 } from './units66to68';
import { UNITS_69_TO_71 } from './units69to71';
import { UNITS_72_TO_74 } from './units72to74';
import { UNITS_75_TO_77 } from './units75to77';
import { UNITS_78_TO_80 } from './units78to80';
import { UNITS_81_TO_83 } from './units81to83';
import { UNITS_84_TO_86 } from './units84to86';
import { UNITS_87_TO_89 } from './units87to89';
import { UNITS_90_TO_92 } from './units90to92';
import { UNITS_93_TO_95 } from './units93to95';
import { UNITS_96_TO_98 } from './units96to98';
import { UNITS_99_TO_100 } from './units99to100';
import { expandUnitsToEightNodes } from './unitExpansion';

export const AVATAR_OPTIONS = [
  { id: 'hijab', emoji: '🧕', label: 'വിദ്യാർത്ഥിനി' },
  { id: 'turban', emoji: '👳‍♂️', label: 'വിദ്യാർത്ഥി' },
  { id: 'grad', emoji: '🧑‍🎓', label: 'പഠിതാവ്' },
  { id: 'star', emoji: '🌟', label: 'നക്ഷത്രം' },
  { id: 'lion', emoji: '🦁', label: 'സിംഹം' },
] as const;

export const ARABIC_ALPHABET: ArabicLetter[] = [
  { base: 'ا', name: 'അലിഫ്', fatha: 'أَ', fathaTr: 'അ', kasra: 'إِ', kasraTr: 'ഇ', damma: 'أُ', dammaTr: 'ഉ', tanween: 'أً', tanweenTr: 'അൻ' },
  { base: 'ب', name: 'ബാ', fatha: 'بَ', fathaTr: 'ബ', kasra: 'بِ', kasraTr: 'ബി', damma: 'بُ', dammaTr: 'ബു', tanween: 'بًا', tanweenTr: 'ബൻ' },
  { base: 'ت', name: 'താ', fatha: 'تَ', fathaTr: 'ത', kasra: 'تِ', kasraTr: 'തി', damma: 'تُ', dammaTr: 'തു', tanween: 'تًا', tanweenTr: 'തൻ' },
  { base: 'ث', name: 'ഥാ', fatha: 'ثَ', fathaTr: 'ഥ', kasra: 'ثِ', kasraTr: 'ഥി', damma: 'ثُ', dammaTr: 'ഥു', tanween: 'ثًا', tanweenTr: 'ഥൻ' },
  { base: 'ج', name: 'ജീം', fatha: 'جَ', fathaTr: 'ജ', kasra: 'جِ', kasraTr: 'ജി', damma: 'جُ', dammaTr: 'ജു', tanween: 'جًا', tanweenTr: 'ജൻ' },
  { base: 'ح', name: 'ഹാ', fatha: 'حَ', fathaTr: 'ഹ', kasra: 'حِ', kasraTr: 'ഹി', damma: 'حُ', dammaTr: 'ഹു', tanween: 'حًا', tanweenTr: 'ഹൻ' },
  { base: 'خ', name: 'ഖാ', fatha: 'خَ', fathaTr: 'ഖ', kasra: 'خِ', kasraTr: 'ഖി', damma: 'خُ', dammaTr: 'ഖു', tanween: 'خًا', tanweenTr: 'ഖൻ' },
  { base: 'د', name: 'ദാൽ', fatha: 'دَ', fathaTr: 'ദ', kasra: 'دِ', kasraTr: 'ദി', damma: 'دُ', dammaTr: 'ദു', tanween: 'دًا', tanweenTr: 'ദൻ' },
  { base: 'ذ', name: 'ദാൽ (ഥ്)', fatha: 'ذَ', fathaTr: 'ദ', kasra: 'ذِ', kasraTr: 'ദി', damma: 'ذُ', dammaTr: 'ദു', tanween: 'ذًا', tanweenTr: 'ദൻ' },
  { base: 'ر', name: 'റാ', fatha: 'رَ', fathaTr: 'റ', kasra: 'رِ', kasraTr: 'രി', damma: 'رُ', dammaTr: 'റു', tanween: 'رًا', tanweenTr: 'റൻ' },
  { base: 'ز', name: 'സായ്', fatha: 'زَ', fathaTr: 'സ', kasra: 'زِ', kasraTr: 'സി', damma: 'زُ', dammaTr: 'സു', tanween: 'زًا', tanweenTr: 'സൻ' },
  { base: 'س', name: 'സീൻ', fatha: 'سَ', fathaTr: 'സ', kasra: 'سِ', kasraTr: 'സി', damma: 'سُ', dammaTr: 'സു', tanween: 'سًا', tanweenTr: 'സൻ' },
  { base: 'ش', name: 'ഷീൻ', fatha: 'شَ', fathaTr: 'ഷ', kasra: 'شِ', kasraTr: 'ഷി', damma: 'شُ', dammaTr: 'ഷു', tanween: 'شًا', tanweenTr: 'ഷൻ' },
  { base: 'ص', name: 'സ്വാദ്', fatha: 'صَ', fathaTr: 'സ്വ', kasra: 'صِ', kasraTr: 'സ്വി', damma: 'صُ', dammaTr: 'സ്വു', tanween: 'صًا', tanweenTr: 'സ്വൻ' },
  { base: 'ض', name: 'ള്വാദ്', fatha: 'ضَ', fathaTr: 'ള്വ', kasra: 'ضِ', kasraTr: 'ള്വി', damma: 'ضُ', dammaTr: 'ള്വു', tanween: 'ضًا', tanweenTr: 'ള്വൻ' },
  { base: 'ط', name: 'ത്വാ', fatha: 'طَ', fathaTr: 'ത്വ', kasra: 'طِ', kasraTr: 'ത്വി', damma: 'طُ', dammaTr: 'ത്വു', tanween: 'طًا', tanweenTr: 'ത്വൻ' },
  { base: 'ظ', name: 'ള്വാ', fatha: 'ظَ', fathaTr: 'ള്വ', kasra: 'ظِ', kasraTr: 'ള്വി', damma: 'ظُ', dammaTr: 'ള്വു', tanween: 'ظًا', tanweenTr: 'ള്വൻ' },
  { base: 'ع', name: 'ഐൻ', fatha: 'عَ', fathaTr: "അ'", kasra: 'عِ', kasraTr: "ഇ'", damma: 'عُ', dammaTr: "ഉ'", tanween: 'عًا', tanweenTr: 'അൻ' },
  { base: 'غ', name: 'ഗൈൻ', fatha: 'غَ', fathaTr: 'ഗ', kasra: 'غِ', kasraTr: 'ഗി', damma: 'غُ', dammaTr: 'ഗു', tanween: 'غًا', tanweenTr: 'ഗൻ' },
  { base: 'ف', name: 'ഫാ', fatha: 'فَ', fathaTr: 'ഫ', kasra: 'فِ', kasraTr: 'ഫി', damma: 'فُ', dammaTr: 'ഫു', tanween: 'فًا', tanweenTr: 'ഫൻ' },
  { base: 'ق', name: 'ഖാഫ്', fatha: 'قَ', fathaTr: 'ഖ', kasra: 'قِ', kasraTr: 'ഖി', damma: 'قُ', dammaTr: 'ഖു', tanween: 'قًا', tanweenTr: 'ഖൻ' },
  { base: 'ك', name: 'കാഫ്', fatha: 'كَ', fathaTr: 'ക', kasra: 'كِ', kasraTr: 'കി', damma: 'كُ', dammaTr: 'കു', tanween: 'كًا', tanweenTr: 'കൻ' },
  { base: 'ل', name: 'ലാം', fatha: 'لَ', fathaTr: 'ല', kasra: 'لِ', kasraTr: 'ലി', damma: 'لُ', dammaTr: 'ലു', tanween: 'لًا', tanweenTr: 'ലൻ' },
  { base: 'م', name: 'മീം', fatha: 'مَ', fathaTr: 'മ', kasra: 'مِ', kasraTr: 'മി', damma: 'مُ', dammaTr: 'മു', tanween: 'مًا', tanweenTr: 'മൻ' },
  { base: 'ن', name: 'നൂൻ', fatha: 'نَ', fathaTr: 'ന', kasra: 'نِ', kasraTr: 'നി', damma: 'نُ', dammaTr: 'നു', tanween: 'نًا', tanweenTr: 'നൻ' },
  { base: 'ه', name: 'ഹാ', fatha: 'هَ', fathaTr: 'ഹ', kasra: 'هِ', kasraTr: 'ഹി', damma: 'هُ', dammaTr: 'ഹു', tanween: 'هًا', tanweenTr: 'ഹൻ' },
  { base: 'و', name: 'വാവ്', fatha: 'وَ', fathaTr: 'വ', kasra: 'وِ', kasraTr: 'വി', damma: 'وُ', dammaTr: 'വു', tanween: 'وًا', tanweenTr: 'വൻ' },
  { base: 'ي', name: 'യാ', fatha: 'يَ', fathaTr: 'യ', kasra: 'يِ', kasraTr: 'യി', damma: 'يُ', dammaTr: 'യു', tanween: 'يًا', tanweenTr: 'യൻ' },
];

const BASE_UNITS: Unit[] = [
  {
    id: 'u1',
    number: 1,
    title: 'യൂണിറ്റ് 1: അറബി അക്ഷരങ്ങളും ഹറകത്തുകളും',
    subtitle: 'അക്ഷരങ്ങളും സ്വരചിഹ്നങ്ങളും പഠിക്കാം',
    theme: {
      bg: 'bg-[#4AA802]',
      border: 'border-[#388000]',
      ring: 'ring-[#4AA802]/25',
      text: 'text-[#357A00]',
      softBg: 'bg-[#F0FBE6]',
      softBorder: 'border-[#C5EB9E]',
    },
    lessons: [
      {
        id: 'u1_l1',
        title: 'ആദ്യ അക്ഷരങ്ങൾ (അലിഫ്, ബാ, താ)',
        icon: 'أ',
        questions: [
          {
            type: 'mcq',
            prompt: 'ഈ അറബി അക്ഷരം ഏതാണ്?',
            arabic: 'ب',
            translit: 'ബാ',
            options: ['അലിഫ് (Alif)', 'ബാ (Ba)', 'താ (Ta)', 'ജീം (Jeem)'],
            answer: 'ബാ (Ba)',
          },
          {
            type: 'mcq',
            prompt: "'അലിഫ്' എന്ന അക്ഷരം തിരഞ്ഞെടുക്കുക",
            options: ['ا', 'ب', 'ت', 'ث'],
            isArabicOption: true,
            answer: 'ا',
          },
          {
            type: 'pairs',
            prompt: 'അക്ഷരങ്ങളും പേരുകളും യോജിപ്പിക്കുക',
            pairs: [
              { ar: 'ا', ml: 'അലിഫ്' },
              { ar: 'ب', ml: 'ബാ' },
              { ar: 'ت', ml: 'താ' },
              { ar: 'ث', ml: 'ഥാ' },
            ],
          },
          {
            type: 'listen',
            prompt: 'ശബ്ദം കേട്ട് ശരിയായ അക്ഷരം തിരഞ്ഞെടുക്കുക',
            arabic: 'تَ',
            translit: 'ത (Ta with Fatha)',
            options: ['بَ (ബ)', 'تَ (ത)', 'ثَ (ഥ)', 'أَ (അ)'],
            answer: 'تَ (ത)',
          },
          {
            type: 'mcq',
            prompt: 'മുകളിൽ 3 പുള്ളികളുള്ള അക്ഷരം ഏതാണ്?',
            options: ['ب', 'ت', 'ث', 'ن'],
            isArabicOption: true,
            answer: 'ث',
          },
        ],
      },
      {
        id: 'u1_l2',
        title: 'ഹറകത്തുകൾ (ഫത്ഹ്, കസ്റ്, ളമ്മ്)',
        icon: 'بَ',
        questions: [
          {
            type: 'mcq',
            prompt: 'അക്ഷരത്തിന് മുകളിൽ വരുന്ന ചെറിയ വര ( َ ) ഏതാണ്?',
            arabic: 'بَ',
            translit: 'ബ',
            options: ['ഫത്ഹ് (Fatha)', 'കസ്റ് (Kasra)', 'ളമ്മ് (Damma)', 'സുക്കൂൻ (Sukoon)'],
            answer: 'ഫത്ഹ് (Fatha)',
          },
          {
            type: 'mcq',
            prompt: "'ബി' എന്ന ശബ്ദം നൽകുന്ന അക്ഷരം ഏതാണ്?",
            options: ['بَ', 'بِ', 'بُ', 'بْ'],
            isArabicOption: true,
            answer: 'بِ',
          },
          {
            type: 'pairs',
            prompt: 'ശബ്ദങ്ങൾ കൃത്യമായി യോജിപ്പിക്കുക',
            pairs: [
              { ar: 'بَ', ml: 'ബ' },
              { ar: 'بِ', ml: 'ബി' },
              { ar: 'بُ', ml: 'ബു' },
              { ar: 'تُ', ml: 'തു' },
            ],
          },
          {
            type: 'listen',
            prompt: 'ശബ്ദം കേട്ട് ശരിയായ ഉച്ചാരണം തിരഞ്ഞെടുക്കുക',
            arabic: 'أُ',
            translit: 'ഉ (U)',
            options: ['അ (أَ)', 'ഇ (إِ)', 'ഉ (أُ)', 'ബ (بَ)'],
            answer: 'ഉ (أُ)',
          },
          {
            type: 'wordbank',
            prompt: 'ഈ അറബി വാക്ക് അക്ഷരങ്ങളായി ചേർത്ത് വായിക്കൂ (അവൻ എഴുതി)',
            arabic: 'كَتَبَ',
            translit: 'ക - ത - ബ',
            words: ['ക', 'ത', 'ബ', 'കി', 'തു'],
            answer: ['ക', 'ത', 'ബ'],
          },
        ],
      },
      {
        id: 'u1_l3',
        title: 'കൂടുതൽ അക്ഷരങ്ങൾ (ജീം, ഹാ, ഖാ)',
        icon: 'ج',
        questions: [
          {
            type: 'mcq',
            prompt: "'ജീം' എന്ന അക്ഷരം ഏതാണ്?",
            options: ['ج', 'ح', 'خ', 'د'],
            isArabicOption: true,
            answer: 'ج',
          },
          {
            type: 'mcq',
            prompt: 'ഈ അക്ഷരത്തിന്റെ ഉച്ചാരണം എന്താണ്?',
            arabic: 'خَ',
            translit: 'ഖ',
            options: ['ജ', 'ഹ', 'ഖ', 'ദ'],
            answer: 'ഖ',
          },
          {
            type: 'pairs',
            prompt: 'അക്ഷരങ്ങളും മലയാളം ശബ്ദങ്ങളും യോജിപ്പിക്കുക',
            pairs: [
              { ar: 'جَ', ml: 'ജ' },
              { ar: 'حَ', ml: 'ഹ' },
              { ar: 'خَ', ml: 'ഖ' },
              { ar: 'دَ', ml: 'ദ' },
            ],
          },
          {
            type: 'listen',
            prompt: 'കേട്ട് ശരിയായ അക്ഷരം തിരഞ്ഞെടുക്കുക',
            arabic: 'رَ',
            translit: 'റ (Ra)',
            options: ['دَ (ദ)', 'رَ (റ)', 'جَ (ജ)', 'حَ (ഹ)'],
            answer: 'رَ (റ)',
          },
        ],
      },
    ],
  },
  {
    id: 'u2',
    number: 2,
    title: 'യൂണിറ്റ് 2: അഭിവാദ്യങ്ങളും മര്യാദകളും',
    subtitle: 'സലാം, നന്ദി, സുഖവിവരങ്ങൾ എന്നിവ പറയാം',
    theme: {
      bg: 'bg-[#0284C7]',
      border: 'border-[#0369A1]',
      ring: 'ring-[#0284C7]/25',
      text: 'text-[#0369A1]',
      softBg: 'bg-sky-50',
      softBorder: 'border-sky-200',
    },
    lessons: [
      {
        id: 'u2_l1',
        title: 'സലാമും സ്വാഗതവും',
        icon: '👋',
        questions: [
          {
            type: 'mcq',
            prompt: "'മർഹബൻ' എന്നതിന്റെ അർത്ഥം എന്താണ്?",
            arabic: 'مَرْحَبًا',
            translit: 'മർഹബൻ',
            options: ['സ്വാഗതം / ഹലോ', 'വിട', 'നന്ദി', 'ക്ഷമിക്കണം'],
            answer: 'സ്വാഗതം / ഹലോ',
          },
          {
            type: 'listen',
            prompt: 'ഈ അഭിവാദ്യം ഏതാണ്?',
            arabic: 'اَلسَّلَامُ عَلَيْكُمْ',
            translit: 'അസ്സലാമു അലൈക്കും',
            options: ['നിങ്ങൾക്ക് സമാധാനമുണ്ടാകട്ടെ', 'എന്റെ പേര് അലി', 'സുഖമാണോ?', 'നന്ദി'],
            answer: 'നിങ്ങൾക്ക് സമാധാനമുണ്ടാകട്ടെ',
          },
          {
            type: 'pairs',
            prompt: 'അറബി വാക്കുകളും അർത്ഥങ്ങളും യോജിപ്പിക്കുക',
            pairs: [
              { ar: 'مَرْحَبًا', ml: 'സ്വാഗതം' },
              { ar: 'أَهْلًا', ml: 'ഹലോ / വരൂ' },
              { ar: 'صَبَاحَ الْخَيْرِ', ml: 'സുപ്രഭാതം' },
              { ar: 'مَعَ السَّلَامَةِ', ml: 'വിട / യാത്രാമംഗളം' },
            ],
          },
          {
            type: 'wordbank',
            prompt: "'സുപ്രഭാതം' എന്നതിന് അറബി വാക്യം നിർമ്മിക്കുക",
            words: ['صَبَاحَ', 'الْخَيْرِ', 'مَرْحَبًا', 'شُكْرًا'],
            isArabicWords: true,
            answer: ['صَبَاحَ', 'الْخَيْرِ'],
          },
        ],
      },
      {
        id: 'u2_l2',
        title: 'നന്ദിയും ക്ഷമയും',
        icon: '🙏',
        questions: [
          {
            type: 'mcq',
            prompt: "'നന്ദി' എന്ന് അറബിയിൽ എങ്ങനെ പറയും?",
            options: ['شُكْرًا (ശുക്റൻ)', 'عَفْوًا (അഫ്‌വൻ)', 'نَعَمْ (നഅം)', 'لَا (ലാ)'],
            answer: 'شُكْرًا (ശുക്റൻ)',
          },
          {
            type: 'mcq',
            prompt: "ഒരാൾ 'ശുക്റൻ' പറഞ്ഞാൽ തിരിച്ച് എന്താണ് പറയുക?",
            arabic: 'عَفْوًا',
            translit: 'അഫ്‌വൻ',
            options: ['സാരമില്ല / സ്വാഗതം', 'സുപ്രഭാതം', 'വിട', 'അതെ'],
            answer: 'സാരമില്ല / സ്വാഗതം',
          },
          {
            type: 'pairs',
            prompt: 'വാക്കുകളും അർത്ഥങ്ങളും യോജിപ്പിക്കുക',
            pairs: [
              { ar: 'شُكْرًا', ml: 'നന്ദി' },
              { ar: 'عَفْوًا', ml: 'സാരമില്ല' },
              { ar: 'نَعَمْ', ml: 'അതെ' },
              { ar: 'لَا', ml: 'അല്ല / ഇല്ല' },
            ],
          },
          {
            type: 'listen',
            prompt: 'ശബ്ദം കേട്ട് അർത്ഥം തിരഞ്ഞെടുക്കുക',
            arabic: 'مِنْ فَضْلِكَ',
            translit: 'മിൻ ഫള്‌ലിക',
            options: ['ദയവായി (Please)', 'നന്ദി (Thank you)', 'ക്ഷമിക്കണം (Sorry)', 'അതെ (Yes)'],
            answer: 'ദയവായി (Please)',
          },
        ],
      },
      {
        id: 'u2_l3',
        title: 'സുഖവിവരങ്ങൾ അന്വേഷിക്കാം',
        icon: '😊',
        questions: [
          {
            type: 'mcq',
            prompt: "'നിങ്ങൾക്ക് സുഖമാണോ?' എന്ന് അറബിയിൽ ചോദിക്കുന്നത് എങ്ങനെ?",
            options: ['كَيْفَ حَالُكَ؟', 'مَا اسْمُكَ؟', 'أَيْنَ بَيْتُكَ؟', 'مَا الْأَخْبَارُ؟'],
            isArabicOption: true,
            optionTranslits: {
              'كَيْفَ حَالُكَ؟': 'കൈഫ ഹാലുക?',
              'مَا اسْمُكَ؟': 'മസ്മുക?',
              'أَيْنَ بَيْتُكَ؟': 'അയ്ന ബയ്തുക?',
              'مَا الْأَخْبَارُ؟': 'മൽ അഖ്ബാർ?',
            },
            answer: 'كَيْفَ حَالُكَ؟',
          },
          {
            type: 'wordbank',
            prompt: "'ഞാൻ സുഖമായിരിക്കുന്നു, നന്ദി' എന്ന് അറബിയിൽ എഴുതുക",
            words: ['أَنَا', 'بِخَيْرٍ', 'شُكْرًا', 'لَا'],
            isArabicWords: true,
            answer: ['أَنَا', 'بِخَيْرٍ', 'شُكْرًا'],
          },
          {
            type: 'pairs',
            prompt: 'സംഭാഷണങ്ങൾ യോജിപ്പിക്കുക',
            pairs: [
              { ar: 'كَيْفَ حَالُكَ؟', ml: 'സുഖമാണോ?' },
              { ar: 'أَنَا بِخَيْرٍ', ml: 'എനിക്ക് സുഖമാണ്' },
              { ar: 'اَلْحَمْدُ لِلّٰهِ', ml: 'സർവ്വസ്തുതിയും ദൈവത്തിന്' },
              { ar: 'وَأَنْتَ؟', ml: 'നിങ്ങൾക്കോ?' },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'u3',
    number: 3,
    title: 'യൂണിറ്റ് 3: സർവ്വനാമങ്ങളും ചോദ്യങ്ങളും',
    subtitle: 'സ്വയം പരിചയപ്പെടുത്താനും ചോദ്യങ്ങൾ ചോദിക്കാനും',
    theme: {
      bg: 'bg-[#9333EA]',
      border: 'border-[#7E22CE]',
      ring: 'ring-[#9333EA]/25',
      text: 'text-[#7E22CE]',
      softBg: 'bg-purple-50',
      softBorder: 'border-purple-200',
    },
    lessons: [
      {
        id: 'u3_l1',
        title: 'ഞാൻ, നീ, അവൻ, അവൾ',
        icon: '👥',
        questions: [
          {
            type: 'mcq',
            prompt: "'ഞാൻ' എന്നതിന്റെ അറബി വാക്ക് ഏതാണ്?",
            options: ['أَنَا (അനാ)', 'أَنْتَ (അൻത)', 'هُوَ (ഹുവ)', 'هِيَ (ഹിയ)'],
            answer: 'أَنَا (അനാ)',
          },
          {
            type: 'pairs',
            prompt: 'സർവ്വനാമങ്ങൾ യോജിപ്പിക്കുക',
            pairs: [
              { ar: 'أَنَا', ml: 'ഞാൻ' },
              { ar: 'أَنْتَ', ml: 'നീ (പുരുഷൻ)' },
              { ar: 'هُوَ', ml: 'അവൻ' },
              { ar: 'هِيَ', ml: 'അവൾ' },
            ],
          },
          {
            type: 'wordbank',
            prompt: 'ഈ അറബി വാക്യം മലയാളത്തിലേക്ക് വിവർത്തനം ചെയ്യുക',
            arabic: 'هُوَ طَالِبٌ',
            translit: 'ഹുവ ത്വാലിബുൻ',
            words: ['അവൻ', 'ഒരു', 'വിദ്യാർത്ഥിയാണ്', 'ഞാൻ', 'അധ്യാപകൻ'],
            answer: ['അവൻ', 'ഒരു', 'വിദ്യാർത്ഥിയാണ്'],
          },
        ],
      },
      {
        id: 'u3_l2',
        title: 'എന്ത്, എവിടെ, ആര്?',
        icon: '❓',
        questions: [
          {
            type: 'mcq',
            prompt: "'എവിടെ' എന്ന് ചോദിക്കാൻ ഉപയോഗിക്കുന്ന അറബി വാക്ക്?",
            options: ['أَيْنَ', 'مَنْ', 'مَتَى', 'لِمَاذَا'],
            isArabicOption: true,
            optionTranslits: {
              'أَيْنَ': 'അയ്ന',
              'مَنْ': 'മൻ',
              'مَتَى': 'മതാ',
              'لِمَاذَا': 'ലിമാദാ',
            },
            answer: 'أَيْنَ',
          },
          {
            type: 'pairs',
            prompt: 'ചോദ്യവാക്കുകൾ യോജിപ്പിക്കുക',
            pairs: [
              { ar: 'مَا', ml: 'എന്ത്' },
              { ar: 'أَيْنَ', ml: 'എവിടെ' },
              { ar: 'مَنْ', ml: 'ആര്' },
              { ar: 'كَيْفَ', ml: 'എങ്ങനെ' },
            ],
          },
          {
            type: 'wordbank',
            prompt: "'നീ എവിടെയാണ്?' എന്ന് അറബിയിൽ ചോദിക്കുക",
            words: ['أَيْنَ', 'أَنْتَ؟', 'مَنْ', 'أَنَا'],
            isArabicWords: true,
            answer: ['أَيْنَ', 'أَنْتَ؟'],
          },
        ],
      },
      {
        id: 'u3_l3',
        title: 'പരിചയപ്പെടൽ (Introduction)',
        icon: '🪪',
        questions: [
          {
            type: 'mcq',
            prompt: "'നിന്റെ പേരെന്താണ്?' എന്നതിന്റെ അറബി വാക്യം ഏതാണ്?",
            options: ['مَا اسْمُكَ؟', 'مِنْ أَيْنَ أَنْتَ؟', 'كَمْ عُمْرُكَ؟', 'كَيْفَ حَالُكَ؟'],
            isArabicOption: true,
            optionTranslits: {
              'مَا اسْمُكَ؟': 'മസ്മുക?',
              'مِنْ أَيْنَ أَنْتَ؟': 'മിൻ അയ്ന അൻത?',
              'كَمْ عُمْرُكَ؟': 'കം ഉംറുക?',
              'كَيْفَ حَالُكَ؟': 'കൈഫ ഹാലുക?',
            },
            answer: 'مَا اسْمُكَ؟',
          },
          {
            type: 'wordbank',
            prompt: "'എന്റെ പേര് അഹമ്മദ്' എന്ന് അറബിയിൽ എഴുതുക",
            words: ['اِسْمِي', 'أَحْمَدُ', 'أَنْتَ', 'مَا'],
            isArabicWords: true,
            answer: ['اِسْمِي', 'أَحْمَدُ'],
          },
          {
            type: 'listen',
            prompt: 'കേട്ട് അർത്ഥം തിരഞ്ഞെടുക്കുക',
            arabic: 'أَنَا مِنَ الْهِنْدِ',
            translit: 'അനാ മിനൽ ഹിന്ദ്',
            options: ['ഞാൻ ഇന്ത്യയിൽ നിന്നാണ്', 'ഞാൻ കേരളത്തിലാണ്', 'എന്റെ വീട് വലുതാണ്', 'ഞാൻ വിദ്യാർത്ഥിയാണ്'],
            answer: 'ഞാൻ ഇന്ത്യയിൽ നിന്നാണ്',
          },
        ],
      },
    ],
  },
  {
    id: 'u4',
    number: 4,
    title: 'യൂണിറ്റ് 4: ദൈനംദിന വാക്കുകളും വാക്യങ്ങളും',
    subtitle: 'കുടുംബം, ഭക്ഷണം, സംഖ്യകൾ എന്നിവ പഠിക്കാം',
    theme: {
      bg: 'bg-[#EA580C]',
      border: 'border-[#C2410C]',
      ring: 'ring-[#EA580C]/25',
      text: 'text-[#C2410C]',
      softBg: 'bg-orange-50',
      softBorder: 'border-orange-200',
    },
    lessons: [
      {
        id: 'u4_l1',
        title: 'എന്റെ കുടുംബം (Family)',
        icon: '🏡',
        questions: [
          {
            type: 'pairs',
            prompt: 'കുടുംബാംഗങ്ങളുടെ പേരുകൾ യോജിപ്പിക്കുക',
            pairs: [
              { ar: 'أَبٌ', ml: 'പിതാവ്' },
              { ar: 'أُمٌّ', ml: 'മാതാവ്' },
              { ar: 'أَخٌ', ml: 'സഹോദരൻ' },
              { ar: 'أُخْتٌ', ml: 'സഹോദരി' },
            ],
          },
          {
            type: 'mcq',
            prompt: "'ബയ്ത്' (بَيْتٌ) എന്നാൽ എന്ത്?",
            arabic: 'بَيْتٌ',
            translit: 'ബയ്തുൻ',
            options: ['വീട്', 'സ്കൂൾ', 'പള്ളി', 'കട'],
            answer: 'വീട്',
          },
          {
            type: 'wordbank',
            prompt: 'ഈ അറബി വാക്യം മലയാളത്തിലേക്ക് വിവർത്തനം ചെയ്യുക',
            arabic: 'هٰذَا بَيْتِي',
            translit: 'ഹാദാ ബയ്തീ',
            words: ['ഇത്', 'എന്റെ', 'വീടാണ്', 'അവന്റെ', 'സ്കൂളാണ്'],
            answer: ['ഇത്', 'എന്റെ', 'വീടാണ്'],
          },
        ],
      },
      {
        id: 'u4_l2',
        title: 'ഭക്ഷണവും വെള്ളവും',
        icon: '🍎',
        questions: [
          {
            type: 'pairs',
            prompt: 'ഭക്ഷണ പദാർത്ഥങ്ങൾ യോജിപ്പിക്കുക',
            pairs: [
              { ar: 'مَاءٌ', ml: 'വെള്ളം' },
              { ar: 'خُبْزٌ', ml: 'റൊട്ടി' },
              { ar: 'حَلِيبٌ', ml: 'പാൽ' },
              { ar: 'شَايٌ', ml: 'ചായ' },
            ],
          },
          {
            type: 'listen',
            prompt: 'ശബ്ദം കേട്ട് അർത്ഥം തിരഞ്ഞെടുക്കുക',
            arabic: 'أُرِيدُ مَاءً',
            translit: 'ഉരീദു മാഅൻ',
            options: ['എനിക്ക് വെള്ളം വേണം', 'എനിക്ക് ചായ വേണം', 'ഇത് പാലാണ്', 'ഭക്ഷണം നല്ലതാണ്'],
            answer: 'എനിക്ക് വെള്ളം വേണം',
          },
          {
            type: 'wordbank',
            prompt: "'എനിക്ക് ചായ വേണം' എന്ന് അറബിയിൽ എഴുതുക",
            words: ['أُرِيدُ', 'شَايًا', 'خُبْزًا', 'لَا'],
            isArabicWords: true,
            answer: ['أُرِيدُ', 'شَايًا'],
          },
        ],
      },
      {
        id: 'u4_l3',
        title: 'സംഖ്യകൾ 1-5 & വാക്യങ്ങൾ',
        icon: '🔢',
        questions: [
          {
            type: 'pairs',
            prompt: 'അറബി സംഖ്യകൾ യോജിപ്പിക്കുക',
            pairs: [
              { ar: 'وَاحِدٌ', ml: 'ഒന്ന് (1)' },
              { ar: 'اِثْنَانِ', ml: 'രണ്ട് (2)' },
              { ar: 'ثَلَاثَةٌ', ml: 'മൂന്ന് (3)' },
              { ar: 'خَمْسَةٌ', ml: 'അഞ്ച് (5)' },
            ],
          },
          {
            type: 'mcq',
            prompt: "'അർബഅ' (أَرْبَعَةٌ) എന്ന സംഖ്യ ഏതാണ്?",
            arabic: 'أَرْبَعَةٌ',
            translit: 'അർബഅതുൻ',
            options: ['നാല് (4)', 'രണ്ട് (2)', 'അഞ്ച് (5)', 'ഒന്ന് (1)'],
            answer: 'നാല് (4)',
          },
          {
            type: 'wordbank',
            prompt: 'ഈ അറബി വാക്യം മലയാളത്തിലേക്ക് വിവർത്തനം ചെയ്യുക',
            arabic: 'هٰذَا كِتَابٌ جَمِيلٌ',
            translit: 'ഹാദാ കിതാബുൻ ജമീലുൻ',
            words: ['ഇതൊരു', 'നല്ല', 'പുസ്തകമാണ്', 'ചെറിയ', 'വീടാണ്'],
            answer: ['ഇതൊരു', 'നല്ല', 'പുസ്തകമാണ്'],
          },
        ],
      },
    ],
  },
  ...ADVANCED_UNITS,
  ...MASTERY_UNITS,
  ...GRAMMAR_UNITS,
  ...FLUENCY_UNITS,
  ...CORE_GRAMMAR_UNITS,
  ...SYNTAX_UNITS,
  ...ELITE_MASTERY_UNITS,
  ...EXPERT_CLASSICAL_UNITS,
  ...FINAL_MASTERY_UNITS,
];

export const UNITS: Unit[] = [
  ...expandUnitsToEightNodes(BASE_UNITS),
  ...UNITS_51_TO_55,
  ...UNITS_56_TO_60,
  ...UNITS_61_TO_65,
  ...UNITS_66_TO_68,
  ...UNITS_69_TO_71,
  ...UNITS_72_TO_74,
  ...UNITS_75_TO_77,
  ...UNITS_78_TO_80,
  ...UNITS_81_TO_83,
  ...UNITS_84_TO_86,
  ...UNITS_87_TO_89,
  ...UNITS_90_TO_92,
  ...UNITS_93_TO_95,
  ...UNITS_96_TO_98,
  ...UNITS_99_TO_100,
];

export const PLACEMENT_QUESTIONS: LessonQuestion[] = [
  {
    type: 'mcq',
    prompt: "ചോദ്യം 1/8: 'സുപ്രഭാതം' (Good morning) എന്ന് അറബിയിൽ എങ്ങനെ പറയും?",
    options: ['صَبَاحُ الْخَيْرِ', 'مَسَاءُ الْخَيْرِ', 'مَعَ السَّلَامَةِ', 'عَفْوًا'],
    isArabicOption: true,
    optionTranslits: {
      'صَبَاحُ الْخَيْرِ': 'സ്വബാഹുൽ ഖൈർ',
      'مَسَاءُ الْخَيْرِ': 'മസാഉൽ ഖൈർ',
      'مَعَ السَّلَامَةِ': 'മഅസ്സലാമ',
      'عَفْوًا': 'അഫ്‌വൻ',
    },
    answer: 'صَبَاحُ الْخَيْرِ',
  },
  {
    type: 'mcq',
    prompt: "ചോദ്യം 2/8: 'ശുക്റൻ' (شُكْرًا) എന്നതിന്റെ അർത്ഥം?",
    arabic: 'شُكْرًا',
    translit: 'ശുക്റൻ',
    options: ['നന്ദി', 'സ്വാഗതം', 'ക്ഷമിക്കണം', 'വിട'],
    answer: 'നന്ദി',
  },
  {
    type: 'mcq',
    prompt: "ചോദ്യം 3/8: 'നിങ്ങൾക്ക് സുഖമാണോ?' എന്ന് അറബിയിൽ എങ്ങനെ ചോദിക്കും?",
    options: ['كَيْفَ حَالُكَ؟', 'مَا اسْمُكَ؟', 'أَيْنَ بَيْتُكَ؟', 'مَنْ أَنْتَ؟'],
    isArabicOption: true,
    answer: 'كَيْفَ حَالُكَ؟',
  },
  {
    type: 'mcq',
    prompt: "ചോദ്യം 4/8: 'അവൾ' എന്നതിന്റെ അറബി സർവ്വനാമം ഏതാണ്?",
    options: ['أَنَا', 'أَنْتَ', 'هُوَ', 'هِيَ'],
    isArabicOption: true,
    answer: 'هِيَ',
  },
  {
    type: 'wordbank',
    prompt: "ചോദ്യം 5/8: 'എന്റെ പേര് അലി' എന്ന് അറബിയിൽ ക്രമീകരിക്കുക",
    words: ['اِسْمِي', 'عَلِيٌّ', 'أَنْتَ', 'أَيْنَ'],
    isArabicWords: true,
    answer: ['اِسْمِي', 'عَلِيٌّ'],
  },
  {
    type: 'mcq',
    prompt: "ചോദ്യം 6/8: 'അയ്ന' (أَيْنَ) എന്ന ചോദ്യവാക്കിന്റെ അർത്ഥം?",
    arabic: 'أَيْنَ',
    translit: 'അയ്ന',
    options: ['എവിടെ', 'എപ്പോൾ', 'എന്ത്', 'ആര്'],
    answer: 'എവിടെ',
  },
  {
    type: 'mcq',
    prompt: "ചോദ്യം 7/8: 'വെള്ളം' എന്നതിന്റെ അറബി വാക്ക് ഏതാണ്?",
    options: ['مَاءٌ (മാഅ്)', 'خُبْزٌ (ഖുബ്സ്)', 'بَيْتٌ (ബയ്ത്)', 'أَبٌ (അബ്)'],
    answer: 'مَاءٌ (മാഅ്)',
  },
  {
    type: 'wordbank',
    prompt: 'ചോദ്യം 8/8: ഈ വാക്യം വിവർത്തനം ചെയ്യുക',
    arabic: 'أُرِيدُ شَايًا مِنْ فَضْلِكَ',
    translit: 'ഉരീദു ശായൻ മിൻ ഫള്‌ലിക',
    words: ['ദയവായി', 'എനിക്ക്', 'ചായ', 'വേണം', 'വെള്ളം'],
    answer: ['ദയവായി', 'എനിക്ക്', 'ചായ', 'വേണം'],
  },
];
