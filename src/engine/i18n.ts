import type { Language, PoseCommand, SabotageSound } from '../types/game';

export interface Translations {
  run: string;
  runVoice: string;
  freezeNow: string;
  freezeVoice: string;
  statue: string;
  statueVoice: string;
  finished: string;
  pushBackMsg: string;
  eliminated: string;
  holdToFinish: string;
  scanFinishQr: string;
  holdPhoneWarning: string;
  safetyBanner: string;
  fakeOutFlash: string;
  fakeShakeWarning: string;
  poseLabel: Record<PoseCommand, string>;
  poseVoice: Record<PoseCommand, string>;
  sabotageLabel: Record<SabotageSound, string>;
}

export const TRANSLATIONS: Record<Language, Translations> = {
  en: {
    run: 'RUN!',
    runVoice: 'Run!',
    freezeNow: 'FREEZE NOW!',
    freezeVoice: 'Freeze!',
    statue: 'STATUE!',
    statueVoice: 'Statue!',
    finished: 'FINISHED!',
    pushBackMsg: 'FREEZE 5s • STEP BACK!',
    eliminated: 'ELIMINATED',
    holdToFinish: 'HOLD TO FINISH',
    scanFinishQr: 'SCAN FINISH QR',
    holdPhoneWarning: 'Hold your phone in your hand!',
    safetyBanner:
      'Strong grip on phone • Full-width finish zone • Keep ~2m braking space clear of walls & poles • No pushing.',
    fakeOutFlash: 'PSYKE! KEEP RUNNING!',
    fakeShakeWarning: 'Fake wrist shake rejected',
    poseLabel: {
      overhead: 'PHONE OVERHEAD!',
      horizontal: 'HOLD HORIZONTAL!',
      tilt_left: 'TILT LEFT!',
    },
    poseVoice: {
      overhead: 'Phone overhead!',
      horizontal: 'Hold horizontal!',
      tilt_left: 'Tilt left!',
    },
    sabotageLabel: {
      goat: 'Goat',
      airhorn: 'Airhorn',
      laugh: 'Laugh',
      rooster: 'Rooster',
    },
  },
  hinglish: {
    run: 'BHAGO!',
    runVoice: 'Bhago!',
    freezeNow: 'RUKO ABHI!',
    freezeVoice: 'Ruko!',
    statue: 'RUK!',
    statueVoice: 'Statue! Ruk!',
    finished: 'JEET GAYE!',
    pushBackMsg: '5s FREEZE • PEECHE JAO!',
    eliminated: 'OUT HO GAYE',
    holdToFinish: 'DABAO FINISH',
    scanFinishQr: 'QR SCAN KARO',
    holdPhoneWarning: 'Phone haath mein pakdo!',
    safetyBanner:
      'Phone tightly pakdo • Poori finish line use karo • Walls/poles se ~2m door raho • Dhakka mat maro.',
    fakeOutFlash: 'DHOKHA! BHAGTE RAHO!',
    fakeShakeWarning: 'Haath mat hilao, kadam chalao!',
    poseLabel: {
      overhead: 'PHONE UPAR!',
      horizontal: 'PHONE SIDHA RAKHO!',
      tilt_left: 'LEFT TILT KARO!',
    },
    poseVoice: {
      overhead: 'Phone upar!',
      horizontal: 'Phone seedha!',
      tilt_left: 'Left tilt!',
    },
    sabotageLabel: {
      goat: 'Bakri',
      airhorn: 'Horn',
      laugh: 'Hansi',
      rooster: 'Murga',
    },
  },
  gu: {
    run: 'દોડો!',
    runVoice: 'Dodo!',
    freezeNow: 'ઊભા રહો!',
    freezeVoice: 'Ubha raho!',
    statue: 'સ્ટેચ્યુ!',
    statueVoice: 'Statue!',
    finished: 'ફિનિશ!',
    pushBackMsg: '5s ફ્રીઝ • પાછળ જાવ!',
    eliminated: 'આઉટ!',
    holdToFinish: 'ફિનિશ દબાવો',
    scanFinishQr: 'QR સ્કેન કરો',
    holdPhoneWarning: 'ફોન હાથમાં પકડો!',
    safetyBanner:
      'ફોન મજબૂત પકડો • દીવાલ અને થાંભલાથી ~2m જગ્યા રાખો • ધક્કો મારવો નહીં.',
    fakeOutFlash: 'મજાક! દોડતા રહો!',
    fakeShakeWarning: 'ફક્ત હાથ ન હલાવો!',
    poseLabel: {
      overhead: 'ફોન ઉપર!',
      horizontal: 'ફોન આડો રાખો!',
      tilt_left: 'ડાબી બાજુ નમાવો!',
    },
    poseVoice: {
      overhead: 'Phone upar!',
      horizontal: 'Phone aado!',
      tilt_left: 'Daabi baju!',
    },
    sabotageLabel: {
      goat: 'બકરી',
      airhorn: 'હોર્ન',
      laugh: 'હાસ્ય',
      rooster: 'મરઘો',
    },
  },
};

export const LANGUAGE_META: Record<Language, { label: string; speechLang: string }> = {
  en: { label: 'EN', speechLang: 'en-US' },
  hinglish: { label: 'Hinglish', speechLang: 'hi-IN' },
  gu: { label: 'ગુજરાતી', speechLang: 'gu-IN' },
};
