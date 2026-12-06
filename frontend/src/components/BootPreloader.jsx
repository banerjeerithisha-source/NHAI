import { useEffect, useState } from 'react';
import { Compass } from 'lucide-react';

const CHECKS = [
  'IRC:SP:84-2019 & MoRTH Rulebook',
  'BOQ Multi-Sheet Arithmetic Verifier',
  'NH-753B Corridor Appraisal Workspace',
];

export default function BootPreloader({ onDone }) {
  const [progress, setProgress] = useState(0);
  const [step, setStep] = useState(0);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const start = performance.now();
    const duration = 950;
    let rafId;

    const tick = (now) => {
      const pct = Math.min(100, Math.round(((now - start) / duration) * 100));
      setProgress(pct);
      setStep(pct < 35 ? 1 : pct < 70 ? 2 : 3);
      if (pct < 100) {
        rafId = requestAnimationFrame(tick);
      } else {
        setTimeout(() => {
          setFading(true);
          setTimeout(onDone, 300);
        }, 150);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [onDone]);

  return (
    <div
      className={`fixed inset-0 z-50 bg-[#080d14] survey-grid flex items-center justify-center p-6 transition-opacity duration-300 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="cad-panel max-w-md w-full p-8 shadow-2xl">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#f59e0b]/15 border border-[#f59e0b]/40 flex items-center justify-center">
              <Compass className="w-5 h-5 text-[#f59e0b] animate-spin" style={{ animationDuration: '4s' }} />
            </div>
            <div>
              <div className="font-display text-lg font-bold text-[#f1f5f9]">NHAI DPR</div>
              <div className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#06b6d4]">
                CORRIDOR TELEMETRY
              </div>
            </div>
          </div>
          <button
            onClick={onDone}
            className="font-mono-tech text-[11px] text-[#94a3b8] hover:text-[#f59e0b] cursor-pointer"
          >
            SKIP
          </button>
        </div>

        <div className="space-y-2.5 mb-6 font-mono-tech text-xs">
          {CHECKS.map((label, idx) => {
            const done = idx < step;
            return (
              <div
                key={label}
                className={`flex items-center justify-between px-3 py-2 rounded-lg border ${
                  done
                    ? 'border-[#10b981]/30 bg-[#10b981]/10 text-[#f1f5f9]'
                    : 'border-[#94a3b8]/10 bg-[#080d14]/50 text-[#94a3b8]/60'
                }`}
              >
                <span>{label}</span>
                <span className={done ? 'text-[#10b981] font-bold' : ''}>
                  {done ? 'READY' : '...'}
                </span>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between font-mono-tech text-xs text-[#94a3b8] mb-2">
          <span>INITIALIZING NH-753B</span>
          <span className="text-[#f59e0b] font-bold">{progress}%</span>
        </div>
        <div className="w-full h-1.5 rounded-full bg-[#162130] overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#06b6d4] to-[#f59e0b] transition-all duration-75"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </div>
  );
}
