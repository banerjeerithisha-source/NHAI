import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, FileText } from 'lucide-react';

export default function ChainageTimeline({ spans }) {
  const sectionRef = useRef(null);
  const [drawPct, setDrawPct] = useState(0);
  const [isMd, setIsMd] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    setIsMd(mq.matches);
    const onMq = (e) => setIsMd(e.matches);
    mq.addEventListener('change', onMq);

    const onScroll = () => {
      if (!sectionRef.current) return;
      const rect = sectionRef.current.getBoundingClientRect();
      const total = rect.height;
      const entered = window.innerHeight * 0.72 - rect.top;
      const pct = Math.max(0, Math.min(1, entered / Math.max(1, total)));
      setDrawPct(pct);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => {
      mq.removeEventListener('change', onMq);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  if (!spans || spans.length === 0) return null;

  const minKm = Math.min(...spans.map((s) => s.Start_Km));
  const maxKm = Math.max(...spans.map((s) => s.End_Km));
  const rangeKm = Math.max(1, maxKm - minKm);

  return (
    <section
      id="chainage"
      ref={sectionRef}
      className="relative py-16 px-6 md:px-12 bg-[#080d14] border-t border-[#94a3b8]/10 overflow-hidden"
    >
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
          <div>
            <span className="font-mono-tech text-xs uppercase tracking-[0.18em] text-[#06b6d4] block mb-2">
              CROSS-DOCUMENT RECONCILIATION
            </span>
            <h2 className="font-display text-3xl sm:text-5xl font-bold text-[#f1f5f9]">
              Corridor Chainage Span Matrix
            </h2>
          </div>
          <div className="font-mono-tech text-xs text-[#94a3b8] bg-[#0f1722] border border-[#94a3b8]/15 px-4 py-2 rounded-lg">
            CORRIDOR RANGE: <span className="text-[#f59e0b] font-bold">Km {minKm.toFixed(2)}</span> —{' '}
            <span className="text-[#f59e0b] font-bold">Km {maxKm.toFixed(2)}</span>
          </div>
        </div>

        {/* Scroll-Drawn Sinusoidal Cyan -> Amber Laser Spine + Opposing Parallax Cards */}
        <div className="relative">
          <div className="hidden md:block absolute left-1/2 top-0 bottom-0 -translate-x-1/2 w-24 pointer-events-none">
            <svg viewBox="0 0 100 600" preserveAspectRatio="none" className="w-full h-full">
              <defs>
                <linearGradient id="spineGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#06b6d4" />
                  <stop offset="100%" stopColor="#f59e0b" />
                </linearGradient>
                <filter id="spineGlow" x="-50%" y="-50%" width="200%" height="200%">
                  <feGaussianBlur stdDeviation="3" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>
              <path
                d="M 50 0 C 82 100, 18 200, 50 300 C 82 400, 18 500, 50 600"
                fill="none"
                stroke="rgba(148,163,184,0.16)"
                strokeWidth="2"
                strokeDasharray="6 6"
              />
              <path
                d="M 50 0 C 82 100, 18 200, 50 300 C 82 400, 18 500, 50 600"
                fill="none"
                stroke="url(#spineGrad)"
                strokeWidth="3"
                pathLength="100"
                strokeDasharray="100"
                strokeDashoffset={100 - drawPct * 100}
                filter="url(#spineGlow)"
              />
            </svg>
          </div>

          <div className="space-y-12">
            {spans.map((span, idx) => {
              const isLeft = idx % 2 === 0;
              const leftPct = ((span.Start_Km - minKm) / rangeKm) * 100;
              const widthPct = Math.max(8, ((span.End_Km - span.Start_Km) / rangeKm) * 100);

              // Scroll-scrubbed opposing entry & vertical parallax (desktop/tablet only)
              const rowProgress = Math.max(0, Math.min(1, (drawPct - idx * 0.16) / 0.36));
              const slideX = isMd ? (1 - rowProgress) * (isLeft ? -48 : 48) : 0;
              const parallaxY = isMd ? (0.5 - drawPct) * (isLeft ? 28 : -28) : 0;
              const lit = rowProgress > 0.45;

              return (
                <div
                  key={span.Document + idx}
                  className={`relative flex flex-col md:flex-row items-center ${
                    isLeft ? 'md:justify-start' : 'md:justify-end'
                  }`}
                >
                  {/* Diamond Waypoint Node */}
                  <div
                    className={`hidden md:flex absolute left-1/2 -translate-x-1/2 w-9 h-9 rotate-45 items-center justify-center z-10 transition-all duration-300 ${
                      lit
                        ? 'bg-[#080d14] border-2 border-[#f59e0b] shadow-[0_0_22px_rgba(245,158,11,0.55)] scale-110'
                        : 'bg-[#0f1722] border border-[#94a3b8]/30'
                    }`}
                  >
                    <span className="-rotate-45 font-mono-tech text-xs font-bold text-[#f1f5f9]">
                      0{idx + 1}
                    </span>
                  </div>

                  {/* Opposing Parallax CAD Document Card */}
                  <div
                    className="w-full md:w-[44%] transition-opacity duration-300"
                    style={{
                      opacity: 0.35 + rowProgress * 0.65,
                      transform: `translate3d(${slideX}px, ${parallaxY}px, 0)`,
                    }}
                  >
                    <div className="cad-panel p-6 hover:border-[#06b6d4]/50 transition-colors">
                      <div className="flex items-center justify-between gap-2 mb-3">
                        {span.Uncertain ? (
                          <span className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] font-bold px-2.5 py-1 rounded-md bg-[#f59e0b]/15 text-[#fbbf24] border border-[#f59e0b]/30">
                            <AlertTriangle className="w-3 h-3" />
                            BOUNDARY UNCERTAIN
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] font-bold px-2.5 py-1 rounded-md bg-[#10b981]/15 text-[#34d399] border border-[#10b981]/30">
                            <CheckCircle2 className="w-3 h-3" />
                            VERIFIED SPAN
                          </span>
                        )}
                        <span className="font-mono-tech text-[11px] text-[#94a3b8]">
                          {span.Detection_Method || 'Parser'}
                        </span>
                      </div>

                      <div className="flex items-start gap-2.5 mb-4">
                        <FileText className="w-4 h-4 text-[#06b6d4] shrink-0 mt-1" />
                        <h3 className="font-semibold text-base md:text-lg text-[#f1f5f9] break-words">
                          {span.Document}
                        </h3>
                      </div>

                      {/* Km Span Progress Bar */}
                      <div className="w-full h-6 rounded-lg bg-[#080d14] border border-[#94a3b8]/15 mb-4 relative overflow-hidden flex items-center">
                        <div
                          className={`h-full rounded-md flex items-center justify-center font-mono-tech text-[10px] font-bold px-2 ${
                            span.Uncertain
                              ? 'bg-gradient-to-r from-[#f59e0b]/85 to-[#d97706]/85 text-[#080d14]'
                              : 'bg-gradient-to-r from-[#06b6d4] to-[#10b981] text-[#080d14]'
                          }`}
                          style={{ marginLeft: `${leftPct}%`, width: `${widthPct}%` }}
                        >
                          Km {span.Start_Raw || span.Start_Km.toFixed(2)} → {span.End_Raw || span.End_Km.toFixed(2)}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[#94a3b8]/15 font-mono-tech text-xs">
                        <div>
                          <span className="text-[#94a3b8] block text-[10px]">PAGE SPAN</span>
                          <span className="text-[#f1f5f9]">
                            p.{span.Start_Page ?? 1} — p.{span.End_Page ?? 1}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#94a3b8] block text-[10px]">CORRIDOR LENGTH</span>
                          <span className="text-[#f1f5f9] font-semibold">
                            {(span.End_Km - span.Start_Km).toFixed(2)} Km
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
