export type RulesLanguage = 'gu' | 'en';

export interface RuleBullet {
  title?: string;
  body: string;
}

export interface RuleSection {
  id: string;
  accent: 'green' | 'amber' | 'red' | 'cyan' | 'purple';
  heading: string;
  items: RuleBullet[];
}

export interface RulesPack {
  langLabel: string;
  title: string;
  quickGoalLabel: string;
  quickGoal: string;
  closeLabel: string;
  sections: RuleSection[];
}

export const INSTRUCTIONS_CONTENT: Record<RulesLanguage, RulesPack> = {
  en: {
    langLabel: 'English',
    title: 'Game Rules & How to Play',
    quickGoalLabel: 'Quick Goal',
    quickGoal:
      'Run from Start to Finish across the court when the light is GREEN, stop and freeze like a statue when it turns RED, and be the first to cross the Finish Line! Play solo (with AI bots), 1v1, or with 3–15+ friends — everyone on their own phone.',
    closeLabel: 'Got It — Close',
    sections: [
      {
        id: 'setup',
        accent: 'cyan',
        heading: 'Section 1 — Before Round 1 (Setup)',
        items: [
          {
            body: 'Tap "Enable Motion & Sound" so your phone allows motion sensors and audio (required on iPhone/iOS Safari and recommended on Android).',
          },
          {
            body: 'Keep volume up and hold your phone in portrait with a strong grip.',
          },
          {
            body: 'Wait through the 3-second Auto-Calibration while holding the phone naturally still — this learns your normal hand tremor so tiny natural shakes don’t unfairly eliminate you.',
          },
          {
            body: 'Keep a ~2m braking buffer past the finish line clear of walls, poles, and obstacles. No pushing or grabbing!',
          },
        ],
      },
      {
        id: 'phases',
        accent: 'green',
        heading: 'Section 2 — What Happens in Each Phase / Round',
        items: [
          {
            title: '🟢 GREEN LIGHT (RUN!) — 2.5–6.5s random',
            body: 'Upbeat music plays. Run forward! Motion penalty is OFF and your step counter tracks progress.',
          },
          {
            title: '⚡ FAKE-OUT DROP (Don’t Flinch!, Optional Twist) — ~30% chance during Green',
            body: 'The music suddenly slows down or stutters for a split second, then slams straight back to Green! Zero penalty — don’t freeze too early or friends will overtake you!',
          },
          {
            title: '🟡 GRACE PERIOD (FREEZE NOW!)',
            body: 'Music cuts and the screen turns amber. Braking window before Red activates: Easy 1.2s • Normal 0.9s • Chaos 0.65s. No penalties during Grace!',
          },
          {
            title: '🟠 SETTLE (0.3s)',
            body: 'Short transition forgiving final deceleration and heavy breathing. Only extreme running/jumping spikes count.',
          },
          {
            title: '🔴 RED LIGHT (STATUE!) — 2.0–4.0s',
            body: 'Total freeze! Your Crack / Shake Meter (0%–100%) fills as you move and slowly drains when you stay still. Anti-Sneak catches slow creeping footsteps. Anti-Table warns if left flat on the ground/table (Hold your phone!). Vibration Safe pauses motion checks whenever your phone vibrates on its own so you never self-eliminate.',
          },
          {
            title: '🤸 CRAZY POSE (Optional Twist)',
            body: 'Every 3rd Red Light may call a pose (Phone Overhead, Horizontal, Tilt Left). Hold it leniently once Red locks.',
          },
        ],
      },
      {
        id: 'penalties',
        accent: 'red',
        heading: 'Section 3 — Penalties & Modes',
        items: [
          {
            title: 'Push-Back / Freeze (Default)',
            body: 'Hit 100% Crack Meter → 5-second freeze buzzer + -4 steps step-back so you stay in the game!',
          },
          {
            title: '3-Strike Out',
            body: '3 fills to 100% eliminates you.',
          },
          {
            title: 'Instant Elimination',
            body: '1 fill to 100% turns you into a Ghost Spectator.',
          },
          {
            title: 'Formats',
            body: 'Solo (vs AI ghosts + Personal Best), 1v1 Duel (Best-of-3), Squad Chaos (3–15+ players via 4-digit Room Code).',
          },
        ],
      },
      {
        id: 'finish',
        accent: 'amber',
        heading: 'Section 4 — How to Finish the Race',
        items: [
          {
            title: 'Mode A — Hold to Finish (No Extra Phone)',
            body: 'Host walks Start→Finish once to calibrate steps. Once you hit both the minimum Green time and ~75% calibrated steps (real walking/running cadence — shaking your wrist in place won’t count!), press and HOLD TO FINISH for 1.2s. Optional Victory Snap takes a fun finish-line proof photo!',
          },
          {
            title: 'Mode B — Pro Finish Line (Spare Phone)',
            body: 'Backlit Rotating QR: Place a spare phone ~1.5–2m off to the side displaying a bright QR code rotating every 4s. Scan it when crossing (old screenshots won’t work). Judge One-Tap: One non-runner taps each player’s name as they cross, with optional photo-finish snap.',
          },
          {
            title: 'Safe Finish Freeze',
            body: 'Starting Hold or QR scan during Green (or first half of Grace) pauses the Crack Meter so braking to finish won’t eliminate you. During Red Light, Finish stays locked.',
          },
          {
            title: 'Tie-Breaker',
            body: 'Finishes within 150 ms using synced server clock are declared a DEAD HEAT TIE with a 1-tap sudden-death sprint!',
          },
        ],
      },
      {
        id: 'sabotage',
        accent: 'purple',
        heading: 'Section 5 — Ghost Horn Sabotage (Optional Twist)',
        items: [
          {
            body: 'Eliminated or finished players become Ghosts with 2 Horn Charges per round.',
          },
          {
            body: 'Tap any running friend to fire a surprise 1-second funny sound (Goat Bleat, Airhorn, Spooky Laugh, Rooster) on their phone! (Sound only — never vibrates their phone, so sensor fairness stays intact.)',
          },
        ],
      },
      {
        id: 'tips',
        accent: 'cyan',
        heading: 'Section 6 — Quick Tips',
        items: [
          {
            body: 'Weak network? Clocks auto-sync in the lobby (±ms) so everyone’s music cuts together.',
          },
          {
            body: 'Best first round on the court: Easy (1200ms) + Push-Back Mode + Hold to Finish.',
          },
        ],
      },
    ],
  },
  gu: {
    langLabel: 'ગુજરાતી',
    title: 'ગેમના નિયમો અને કેવી રીતે રમવું',
    quickGoalLabel: 'ઝડપી ધ્યેય',
    quickGoal:
      'લીલી લાઈટ પર સ્ટાર્ટ લાઈનથી ફિનિશ લાઈન તરફ દોડો, લાલ લાઈટ થતાં જ સ્ટેચ્યુ થઈ જાઓ, અને સૌથી પહેલા ફિનિશ લાઈન પાર કરો! એકલા (AI બોટ્સ સામે), 1v1, અથવા 3–15+ મિત્રો સાથે પોતપોતાના ફોનથી રમી શકાય છે.',
    closeLabel: 'સમજાઈ ગયું — બંધ કરો',
    sections: [
      {
        id: 'setup',
        accent: 'cyan',
        heading: 'વિભાગ 1 — શરૂ કરતાં પહેલાં (સેટઅપ)',
        items: [
          {
            body: 'ગેમ શરૂ કરતાં પહેલાં "Enable Motion & Sound" બટન દબાવો (iPhone / iOS Safari અને Android માં મોશન સેન્સર અને અવાજ માટે જરૂરી).',
          },
          {
            body: 'ફોનનો અવાજ ફૂલ રાખો અને ફોન સીધો (Portrait) તથા મજબૂત પકડ સાથે હાથમાં રાખો.',
          },
          {
            body: 'રાઉન્ડ 1 પહેલાં 3-સેકન્ડનું Auto-Calibration થશે — ત્યારે ફોન હાથમાં સામાન્ય રીતે સ્થિર રાખો. એનાથી એપ તમારા હાથની કુદરતી ધ્રૂજારી ઓળખી લેશે જેથી નાના કંપન પર ખોટું આઉટ ન થવાય.',
          },
          {
            body: 'ફિનિશ લાઈન પછી ઓછામાં ઓછી ~2 મીટર બ્રેક મારવાની ખાલી જગ્યા રાખો (દીવાલ કે થાંભલાથી દૂર). કોઈને ધક્કો ન મારવો.',
          },
        ],
      },
      {
        id: 'phases',
        accent: 'green',
        heading: 'વિભાગ 2 — દરેક રાઉન્ડ અને લાઈટમાં શું થાય છે?',
        items: [
          {
            title: '🟢 લીલી લાઈટ (દોડો!) — રેન્ડમ 2.5–6.5 સેકન્ડ',
            body: 'મ્યુઝિક વાગશે — ફટાફટ આગળ દોડો! આ સમયે હલવાથી કોઈ આઉટ નહીં થાય અને તમારા સ્ટેપ્સ ગણાશે.',
          },
          {
            title: '⚡ નકલી બ્રેક / ફેક-આઉટ (ચોંકશો નહીં!, ઓપ્શનલ) — લીલી લાઈટમાં ~30% ચાન્સ',
            body: 'મ્યુઝિક અચાનક ધીમું પડીને ફરી તરત ફાસ્ટ ચાલુ થઈ જાય! આમાં કોઈ આઉટ થતું નથી — વહેલા ગભરાઈને ઊભા રહી જાઓ તો મિત્રો આગળ નીકળી જશે!',
          },
          {
            title: '🟡 પીળી લાઈટ — ગ્રેસ પીરિયડ (બ્રેક મારો!)',
            body: 'મ્યુઝિક બંધ થતાં જ સ્ક્રીન પીળી થશે. રેડ લાઈટ લોક થાય એ પહેલાં બ્રેક મારીને ઊભા રહેવાનો સમય: Easy 1.2s • Normal 0.9s • Chaos 0.65s. આ સમયમાં આઉટ થશો નહીં!',
          },
          {
            title: '🟠 સેટલ સમય (0.3s)',
            body: 'શરીર સ્થિર થાય અને શ્વાસ સંભળાય એના માટેની નાની છૂટ — ફક્ત જોરદાર દોડ કે કૂદકો જ પકડાય.',
          },
          {
            title: '🔴 લાલ લાઈટ (સ્ટેચ્યુ!) — 2.0–4.0 સેકન્ડ',
            body: 'બિલકુલ સ્થિર ઊભા રહો! એક નાના ઝટકાથી સીધા આઉટ નહીં થાઓ — હલવાથી Crack / Shake Meter (0%–100%) ભરાશે અને સ્થિર રહેવાથી ધીમે-ધીમે ખાલી થશે. ધીમી ચાલ પકડાશે: સાવ ધીમે પગલાં ભરવાથી મીટર ભરાશે. ફોન નીચે મૂકવો મનાઈ છે: વોર્નિંગ આવશે (ફોન હાથમાં પકડો!). વાઈબ્રેશન સેફ્ટી: એપ પોતે વાઈબ્રેટ કરે ત્યારે સેન્સર થોડો સમય બંધ રહે છે.',
          },
          {
            title: '🤸 રેન્ડમ પોઝ ચેલેન્જ (ઓપ્શનલ)',
            body: 'દર ત્રીજી લાલ લાઈટ પર અજીબ પોઝ કમાન્ડ આવી શકે (જેમ કે: ફોન માથા ઉપર, આડો રાખો, ડાબે નમાવો).',
          },
        ],
      },
      {
        id: 'penalties',
        accent: 'red',
        heading: 'વિભાગ 3 — સજા અને ગેમ મોડ્સ',
        items: [
          {
            title: 'Push-Back / Freeze (ડિફોલ્ટ)',
            body: 'મીટર 100% થાય એટલે 5 સેકન્ડ ફ્રીઝ + -4 સ્ટેપ્સ પાછળ જવું પડશે (બધા ગેમમાં ટકી રહે!).',
          },
          {
            title: '3-Strike Out',
            body: '3 વાર 100% ભરાય એટલે આઉટ.',
          },
          {
            title: 'Instant Elimination',
            body: '1 વાર 100% થાય એટલે સીધા Ghost Spectator.',
          },
          {
            title: 'મોડ્સ',
            body: 'સોલો (AI બોટ્સ સામે), 1v1 ડ્યુઅલ (Best-of-3), અને સ્ક્વોડ કેઓસ (3–15+ મિત્રો 4-અંકના રૂમ કોડથી).',
          },
        ],
      },
      {
        id: 'finish',
        accent: 'amber',
        heading: 'વિભાગ 4 — ફિનિશ લાઈન કેવી રીતે પાર કરવી?',
        items: [
          {
            title: 'મોડ A — Hold to Finish (વધારાના ફોન વગર)',
            body: 'પહેલા રાઉન્ડ પહેલાં હોસ્ટ સ્ટાર્ટથી ફિનિશ ચાલીને સ્ટેપ્સ સેટ કરે છે. ઓછામાં ઓછો ગ્રીન સમય અને ~75% સાચા સ્ટેપ્સ (જગ્યા પર ઊભા-ઊભા હાથ હલાવવાથી સ્ટેપ્સ નહીં ગણાય!) પૂરા થાય એટલે HOLD TO FINISH બટન 1.2s દબાવી રાખો. ઓપ્શનલ Victory Snap થી ફિનિશ લાઈનનો ફની પ્રૂફ ફોટો પણ ખેંચાશે!',
          },
          {
            title: 'મોડ B — પ્રો ફિનિશ લાઈન (એક્સ્ટ્રા ફોન સાથે)',
            body: 'રોટેટિંગ QR: એક ફોનને ફિનિશ લાઈનની સાઈડમાં ~1.5–2 મીટર દૂર મૂકો — એના પર દર 4 સેકન્ડે નવો તેજસ્વી QR કોડ બદલાશે. ત્યાં પહોંચીને સ્કેન કરો (જૂનો સ્ક્રીનશોટ નહીં ચાલે). જજ વન-ટેપ: બહાર બેઠેલો મિત્ર લાઈન ક્રોસ થતાં જ પ્લેયરનું નામ ટેપ કરી શકે (ઓપ્શનલ ફોટો-ફિનિશ સાથે).',
          },
          {
            title: 'સેફ ફિનિશ નિયમ',
            body: 'લીલી લાઈટ અથવા પીળી લાઈટના પહેલા અડધા ભાગ દરમિયાન બટન દબાવશો કે QR સ્કેન કરશો તો Crack Meter થોડી વાર અટકી જશે, એટલે અટકતી વખતે ખોટું આઉટ નહીં થાઓ. લાલ લાઈટમાં ફિનિશ બટન લોક રહેશે.',
          },
          {
            title: 'ટાઈ-બ્રેકર',
            body: 'જો બે મિત્રો 150 ms ની અંદર એકસાથે ફિનિશ કરે તો DEAD HEAT TIE જાહેર થશે અને તરત ટાઈ-બ્રેકર રેસ રમી શકાશે!',
          },
        ],
      },
      {
        id: 'sabotage',
        accent: 'purple',
        heading: 'વિભાગ 5 — ભૂત હોર્ન પ્રેન્ક (સબોટાજ ટ્વિસ્ટ)',
        items: [
          {
            body: 'આઉટ થઈ ગયેલા અથવા જીતી ગયેલા મિત્રોને રાઉન્ડમાં 2 હોર્ન ચાર્જ મળે છે.',
          },
          {
            body: 'ચાલુ દોડતા કોઈ પણ મિત્રના નામ પર ટેપ કરીને અચાનક 1 સેકન્ડનો ફની અવાજ (બકરી, એરહોર્ન, ભૂતનું હસવું, કૂકડો) વગાડી એને ચોંકાવી શકો! (ફક્ત અવાજ — ફોન વાઈબ્રેટ નહીં થાય, જેથી ગેમ નિષ્પક્ષ રહે.)',
          },
        ],
      },
      {
        id: 'tips',
        accent: 'cyan',
        heading: 'વિભાગ 6 — ઝડપી ટિપ્સ',
        items: [
          {
            body: 'નેટવર્ક થોડું ધીમું હોય તો પણ ચિંતા નહીં — લોબીમાં બધાના ફોનની ઘડિયાળ ઓટો-સિંક (±ms) થઈ જાય છે એટલે મ્યુઝિક એકસાથે બંધ થાય છે.',
          },
          {
            body: 'પહેલી રાત્રે બેસ્ટ શરૂઆત: Easy (1200ms) + Push-Back Mode + Hold to Finish.',
          },
        ],
      },
    ],
  },
};
