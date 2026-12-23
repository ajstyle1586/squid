import React from 'react';
import { BookOpen, X } from 'lucide-react';
import { INSTRUCTIONS_CONTENT, type RulesLanguage } from '../data/instructionsContent';

interface InstructionsModalProps {
  open: boolean;
  rulesLang: RulesLanguage;
  onChangeRulesLang: (lang: RulesLanguage) => void;
  onClose: () => void;
}

const ACCENT_STYLES: Record<
  'green' | 'amber' | 'red' | 'cyan' | 'purple',
  { border: string; bg: string; heading: string; bullet: string }
> = {
  green: {
    border: 'border-neonGreen/50',
    bg: 'bg-neonGreen/5',
    heading: 'text-neonGreen',
    bullet: 'bg-neonGreen',
  },
  amber: {
    border: 'border-neonAmber/50',
    bg: 'bg-neonAmber/5',
    heading: 'text-neonAmber',
    bullet: 'bg-neonAmber',
  },
  red: {
    border: 'border-neonRed/50',
    bg: 'bg-neonRed/5',
    heading: 'text-neonRed',
    bullet: 'bg-neonRed',
  },
  cyan: {
    border: 'border-neonCyan/50',
    bg: 'bg-neonCyan/5',
    heading: 'text-neonCyan',
    bullet: 'bg-neonCyan',
  },
  purple: {
    border: 'border-purple-400/50',
    bg: 'bg-purple-500/10',
    heading: 'text-purple-300',
    bullet: 'bg-purple-400',
  },
};

export const InstructionsModal: React.FC<InstructionsModalProps> = ({
  open,
  rulesLang,
  onChangeRulesLang,
  onClose,
}) => {
  if (!open) return null;
  const pack = INSTRUCTIONS_CONTENT[rulesLang];

  return (
    <div
      className="fixed inset-0 z-[90] flex flex-col bg-black/95 backdrop-blur-md safe-top safe-bottom"
      role="dialog"
      aria-modal="true"
      aria-label={pack.title}
    >
      {/* Sticky Top Header + EXACTLY 2-Option Language Switcher Pill */}
      <div className="sticky top-0 z-20 border-b border-zinc-800 bg-black/95 px-4 py-3 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="h-5 w-5 text-neonCyan shrink-0" />
            <h2 className="truncate text-base sm:text-lg font-black text-white">
              {pack.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-zinc-900 border border-zinc-700 text-white active:scale-95"
            aria-label="Close instructions"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Sticky 2-option Pill: ગુજરાતી | English */}
        <div className="mx-auto mt-3 flex max-w-xs rounded-full border border-zinc-700 bg-zinc-950 p-1">
          {(['gu', 'en'] as RulesLanguage[]).map((lang) => (
            <button
              key={lang}
              type="button"
              onClick={() => onChangeRulesLang(lang)}
              className={`flex-1 rounded-full py-2 text-xs sm:text-sm font-black transition ${
                rulesLang === lang
                  ? 'bg-white text-black shadow'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {INSTRUCTIONS_CONTENT[lang].langLabel}
            </button>
          ))}
        </div>
      </div>

      {/* Scrollable High-Contrast Rules Cards */}
      <div className="flex-1 overflow-y-auto px-4 py-5">
        <div className="mx-auto flex max-w-2xl flex-col gap-4 pb-8">
          {/* Quick Goal Highlight */}
          <div className="rounded-3xl border-2 border-neonGreen/60 bg-gradient-to-br from-neonGreen/15 to-black p-4">
            <div className="text-[11px] font-black uppercase tracking-widest text-neonGreen">
              {pack.quickGoalLabel}
            </div>
            <p className="mt-1.5 text-sm sm:text-base font-bold leading-relaxed text-white">
              {pack.quickGoal}
            </p>
          </div>

          {/* Sections */}
          {pack.sections.map((section) => {
            const st = ACCENT_STYLES[section.accent];
            return (
              <section
                key={section.id}
                className={`rounded-3xl border ${st.border} ${st.bg} p-4`}
              >
                <h3 className={`text-base font-black ${st.heading}`}>
                  {section.heading}
                </h3>
                <ul className="mt-3 flex flex-col gap-2.5">
                  {section.items.map((item, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 text-sm leading-relaxed text-zinc-100"
                    >
                      <span
                        className={`mt-2 h-2 w-2 rounded-full shrink-0 ${st.bullet}`}
                        aria-hidden="true"
                      />
                      <div>
                        {item.title && (
                          <div className="font-black text-white">{item.title}</div>
                        )}
                        <div className={item.title ? 'text-zinc-200 mt-0.5' : 'font-medium'}>
                          {item.body}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </div>

      {/* Sticky Footer Close */}
      <div className="border-t border-zinc-800 bg-black/95 px-4 py-3 safe-bottom">
        <div className="mx-auto max-w-2xl">
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-2xl bg-neonGreen py-3.5 text-base font-black text-black active:scale-[0.98]"
          >
            {pack.closeLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
