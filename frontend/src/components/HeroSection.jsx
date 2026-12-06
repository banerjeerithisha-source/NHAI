import { useEffect, useState } from 'react';
import { ArrowDownRight, CheckCircle2, Play, Route } from 'lucide-react';

export default function HeroSection({ onRunAudit, isAuditing, totalFindings }) {
  const [scrollY, setScrollY] = useState(0);
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    setIsDesktop(mq.matches);
    const onMq = (e) => setIsDesktop(e.matches);
    mq.addEventListener('change', onMq);

    const onScroll = () => setScrollY(Math.min(360, window.scrollY));
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      mq.removeEventListener('change', onMq);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  const py = isDesktop ? scrollY : 0;

  return (
    <section
      id="hero"
      className="relative min-h-[92vh] pt-[96px] pb-16 px-4 sm:px-6 md:px-12 flex items-center bg-[#080d14] survey-grid overflow-hidden"
    >
      {/* Opposing Parallax Ambient Glows */}
      <div
        className="pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full bg-[#06b6d4]/10 blur-[120px]"
        style={{ transform: `translate3d(0, ${py * 0.22}px, 0)` }}
      />
      <div
        className="pointer-events-none absolute bottom-0 right-0 w-[440px] h-[440px] rounded-full bg-[#f59e0b]/10 blur-[130px]"
        style={{ transform: `translate3d(0, ${-py * 0.18}px, 0)` }}
      />

      <div className="relative z-10 max-w-7xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        {/* Left 7 Cols: Lifts slightly upward on scroll */}
        <div
          className="lg:col-span-7 space-y-6 transition-transform duration-75"
          style={{ transform: `translate3d(0, ${-py * 0.1}px, 0)` }}
        >
          <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-[#0f1722] border border-[#06b6d4]/30 font-mono-tech text-xs text-[#67e8f9]">
            <span className="w-2 h-2 rounded-full bg-[#10b981] animate-pulse" />
            NHAI INNOVATION HACKATHON 8.0 · EVIDENCE-LINKED POC
          </div>

          <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl xl:text-[4.25rem] font-extrabold text-[#f1f5f9]">
            Automated DPR{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#f59e0b] to-[#fbbf24]">
              Appraisal
            </span>{' '}
            &amp; Validation
          </h1>

          <p className="text-base sm:text-lg text-[#94a3b8] max-w-2xl leading-relaxed">
            Deterministic IRC/MoRTH schedule auditing, multi-sheet BOQ arithmetic verification, and
            cross-document chainage reconciliation for{' '}
            <span className="text-[#f1f5f9] font-semibold">NH-753B (Sagbara–Netrang)</span> — with
            optional Gemini AI &amp; Vision inspection.
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <button
              onClick={onRunAudit}
              disabled={isAuditing}
              data-cursor="Run"
              className="btn-amber"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{isAuditing ? 'Running Full DPR Audit...' : 'Run Full DPR Audit'}</span>
            </button>
            <a href="#workbench" data-cursor="View" className="btn-cyan-outline">
              <span>Inspect {totalFindings} Findings</span>
              <ArrowDownRight className="w-4 h-4" />
            </a>
          </div>

          <div className="pt-4 flex flex-wrap gap-6 font-mono-tech text-xs text-[#94a3b8]">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#10b981]" /> IRC:SP:84-2019
            </span>
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#10b981]" /> MoRTH Data Book
            </span>
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#10b981]" /> PATSC Memo Export
            </span>
          </div>
        </div>

        {/* Right 5 Cols: Opposing Downward Parallax */}
        <div
          className="lg:col-span-5 relative"
          style={{ transform: `translate3d(0, ${py * 0.14}px, 0)` }}
        >
          <div className="cad-panel p-6 md:p-7 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#94a3b8]/15 pb-4 mb-5">
              <div className="flex items-center gap-2.5">
                <Route className="w-4 h-4 text-[#f59e0b]" />
                <span className="font-mono-tech text-xs font-bold text-[#f1f5f9]">
                  CORRIDOR PROFILE // NH-753B
                </span>
              </div>
              <span className="font-mono-tech text-[11px] px-2.5 py-0.5 rounded bg-[#06b6d4]/15 text-[#67e8f9]">
                56.23 KM
              </span>
            </div>

            {/* Highway Profile SVG */}
            <div className="bg-[#080d14] rounded-xl border border-[#94a3b8]/15 p-4 mb-5">
              <svg viewBox="0 0 420 150" className="w-full h-36">
                <defs>
                  <linearGradient id="corridorGrad" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#06b6d4" />
                    <stop offset="100%" stopColor="#f59e0b" />
                  </linearGradient>
                </defs>
                {[30, 65, 100, 135].map((y) => (
                  <line
                    key={y}
                    x1="0"
                    y1={y}
                    x2="420"
                    y2={y}
                    stroke="rgba(148,163,184,0.1)"
                    strokeDasharray="3 4"
                  />
                ))}
                <path
                  d="M 18 112 C 100 112, 130 42, 210 70 C 295 98, 330 36, 402 48"
                  fill="none"
                  stroke="url(#corridorGrad)"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
                <path
                  d="M 18 122 C 100 122, 130 52, 210 80 C 295 108, 330 46, 402 58"
                  fill="none"
                  stroke="rgba(241,245,249,0.22)"
                  strokeWidth="1.2"
                  strokeDasharray="5 4"
                />
                {[
                  { x: 18, y: 112, label: '116+670', color: '#06b6d4' },
                  { x: 210, y: 70, label: 'TCS / CURVES', color: '#f1f5f9' },
                  { x: 402, y: 48, label: '172+900', color: '#f59e0b' },
                ].map((node) => (
                  <g key={node.label}>
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r="5"
                      fill={node.color}
                      stroke="#080d14"
                      strokeWidth="2"
                    />
                    <text
                      x={node.x}
                      y={node.y - 12}
                      textAnchor={node.x < 40 ? 'start' : node.x > 380 ? 'end' : 'middle'}
                      fill="#94a3b8"
                      fontSize="9.5"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {node.label}
                    </text>
                  </g>
                ))}
              </svg>
            </div>

            <div className="grid grid-cols-2 gap-3 font-mono-tech text-xs">
              <div className="bg-[#080d14]/70 border border-[#94a3b8]/15 rounded-lg p-3">
                <span className="text-[#94a3b8] text-[10px] block">START CHAINAGE</span>
                <span className="text-[#f1f5f9] font-bold">Km 116+670</span>
              </div>
              <div className="bg-[#080d14]/70 border border-[#94a3b8]/15 rounded-lg p-3">
                <span className="text-[#94a3b8] text-[10px] block">END CHAINAGE</span>
                <span className="text-[#f1f5f9] font-bold">Km 172+900</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
