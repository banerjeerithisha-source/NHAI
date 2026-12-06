import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Calculator, Compass, Cpu, FileCheck2 } from 'lucide-react';

const LAYERS = [
  {
    num: '01',
    title: 'Geometric & IRC Rules',
    subtitle: 'Curve Reports & Alignment',
    icon: Compass,
    clause: 'IRC:SP:84-2019 / IRC:38-1988',
    description:
      'Parses horizontal and vertical curve tables, super-elevation rates, and transition lengths to flag sub-standard radii or missing design speed checks.',
  },
  {
    num: '02',
    title: 'BOQ Cost Arithmetic',
    subtitle: 'Multi-Sheet Excel Audit',
    icon: Calculator,
    clause: 'MoRTH Standard Data Book',
    description:
      'Inspects all workbook sheets for duplicate line items, rate × quantity mismatches, broken Excel totals, and unlinked abstract summaries.',
  },
  {
    num: '03',
    title: 'Cross-Document Sync',
    subtitle: 'Schedule A / B / TCS',
    icon: FileCheck2,
    clause: 'NHAI Model EPC Agreement',
    description:
      'Reconciles design chainage spans, highway lengths, and mandatory PATSC annexures across Schedule A, TCS Schedule, and the Main DPR report.',
  },
  {
    num: '04',
    title: 'Gemini AI & Vision',
    subtitle: 'Multimodal Deep Audit',
    icon: Cpu,
    clause: 'Optional LLM + Drawing Pass',
    description:
      'Compares Schedule B prose against TCS typical cross-section drawings to catch lane width, paved shoulder, and median discrepancies.',
  },
];

export default function OrbitalLayersSection({ stats }) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [manualLock, setManualLock] = useState(false);
  const scrollWrapRef = useRef(null);

  useEffect(() => {
    const onScroll = () => {
      if (manualLock || !scrollWrapRef.current) return;
      const rect = scrollWrapRef.current.getBoundingClientRect();
      const scrollable = rect.height - window.innerHeight;
      if (scrollable <= 0) return;
      const progress = Math.max(0, Math.min(0.999, -rect.top / scrollable));
      const idx = Math.min(LAYERS.length - 1, Math.floor(progress * LAYERS.length));
      setActiveIdx(idx);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [manualLock]);

  const handleSelect = (idx) => {
    setManualLock(true);
    setActiveIdx(idx);
    setTimeout(() => setManualLock(false), 1800);
  };

  const active = LAYERS[activeIdx];
  const ActiveIcon = active.icon;

  const metrics = [
    { value: stats.total, label: 'Total Findings', sub: 'Evidence-linked items', accent: 'border-t-[#06b6d4]', spot: 'rgba(6,182,212,0.16)' },
    { value: stats.critical, label: 'Critical', sub: 'PATSC blockers', accent: 'border-t-[#f43f5e]', spot: 'rgba(244,63,94,0.16)' },
    { value: stats.major, label: 'Major', sub: 'Schedule / cost variance', accent: 'border-t-[#f59e0b]', spot: 'rgba(245,158,11,0.16)' },
    { value: stats.minor + stats.advisory, label: 'Minor / Advisory', sub: 'Officer review items', accent: 'border-t-[#10b981]', spot: 'rgba(16,185,129,0.16)' },
  ];

  return (
    <section id="layers" className="bg-[#080d14] px-6 md:px-12 pt-20 pb-10">
      <div className="max-w-7xl mx-auto">
        {/* 4-Column KPI Bento Bar */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 mb-16">
          {metrics.map((m) => (
            <div
              key={m.label}
              className={`bg-[#0f1722] border border-[#94a3b8]/15 border-t-[3px] ${m.accent} rounded-xl p-5 md:p-6`}
            >
              <div className="font-display text-4xl md:text-5xl font-extrabold text-[#f1f5f9] mb-1">
                {m.value}
              </div>
              <div className="font-mono-tech text-xs uppercase tracking-[0.14em] text-[#f1f5f9] font-semibold">
                {m.label}
              </div>
              <div className="text-xs text-[#94a3b8] mt-1">{m.sub}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Scroll-Scrubbed Sticky 4-Pillar Matrix */}
      <div ref={scrollWrapRef} className="max-w-7xl mx-auto lg:min-h-[135vh]">
        <div className="lg:sticky lg:top-16 lg:min-h-[calc(100vh-4rem)] flex flex-col justify-center py-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <span className="font-mono-tech text-xs uppercase tracking-[0.18em] text-[#06b6d4] block mb-2">
                SCROLL-LINKED VALIDATION ARCHITECTURE
              </span>
              <h2 className="font-display text-3xl sm:text-5xl font-bold text-[#f1f5f9]">
                Four-Layer Appraisal Pipeline
              </h2>
            </div>
            <div className="font-mono-tech text-xs text-[#94a3b8]">
              ACTIVE LAYER: <span className="text-[#f59e0b] font-bold">{active.num} / 04</span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Left 5 Cols: Selectable Pillar Tabs */}
            <div className="lg:col-span-5 space-y-3">
              {LAYERS.map((layer, idx) => {
                const Icon = layer.icon;
                const isActive = idx === activeIdx;
                return (
                  <button
                    key={layer.num}
                    type="button"
                    onClick={() => handleSelect(idx)}
                    className={`w-full text-left p-4 rounded-xl border transition-all duration-300 flex items-center gap-4 ${
                      isActive
                        ? 'bg-[#162130] border-[#f59e0b]/70 translate-x-1.5 shadow-[0_0_28px_rgba(245,158,11,0.14)]'
                        : 'bg-[#0f1722] border-[#94a3b8]/15 hover:border-[#94a3b8]/40 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                        isActive
                          ? 'bg-[#f59e0b] text-[#080d14]'
                          : 'bg-[#080d14] text-[#94a3b8] border border-[#94a3b8]/20'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-mono-tech text-[11px] text-[#06b6d4]">
                        LAYER {layer.num} · {layer.subtitle}
                      </div>
                      <div className="font-semibold text-[#f1f5f9] truncate">{layer.title}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Right 7 Cols: Active Pillar Specification Panel */}
            <div className="lg:col-span-7 cad-panel p-8 md:p-10 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-4 mb-6">
                  <span className="font-mono-tech text-xs px-3 py-1 rounded-full bg-[#f59e0b]/15 text-[#fbbf24] border border-[#f59e0b]/30">
                    MODULE {active.num}
                  </span>
                  <span className="font-mono-tech text-xs text-[#94a3b8]">{active.clause}</span>
                </div>

                <div className="flex items-center gap-4 mb-4">
                  <div className="w-12 h-12 rounded-xl bg-[#06b6d4]/15 border border-[#06b6d4]/30 flex items-center justify-center text-[#06b6d4]">
                    <ActiveIcon className="w-6 h-6" />
                  </div>
                  <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#f1f5f9]">
                    {active.title}
                  </h3>
                </div>

                <p className="text-[#94a3b8] text-base md:text-lg leading-relaxed mb-8 min-h-[84px]">
                  {active.description}
                </p>

                {/* 4-segment progress indicator */}
                <div className="grid grid-cols-4 gap-2 mb-6">
                  {LAYERS.map((l, idx) => (
                    <button
                      key={l.num}
                      type="button"
                      onClick={() => handleSelect(idx)}
                      className={`h-1.5 rounded-full transition-all ${
                        idx <= activeIdx
                          ? 'bg-gradient-to-r from-[#06b6d4] to-[#f59e0b]'
                          : 'bg-[#162130]'
                      }`}
                      aria-label={`Layer ${l.num}`}
                    />
                  ))}
                </div>
              </div>

              <div className="pt-6 border-t border-[#94a3b8]/15 flex flex-wrap items-center justify-between gap-4">
                <div className="font-mono-tech text-xs text-[#94a3b8]">
                  STATUS: <span className="text-[#10b981] font-semibold">INTEGRATED IN ENGINE</span>
                </div>
                <a href="#workbench" className="btn-cyan-outline text-xs py-2.5 px-4">
                  <span>View Related Findings</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>

          {/* Compact Rulebook Footer inside Sticky Viewport to eliminate bottom void */}
          <div className="mt-8 pt-6 border-t border-[#94a3b8]/10 grid grid-cols-2 md:grid-cols-4 gap-4 font-mono-tech text-xs">
            <div className="bg-[#0f1722]/70 border border-[#94a3b8]/15 rounded-lg px-4 py-3 flex items-center justify-between">
              <span className="text-[#94a3b8]">GEOMETRY</span>
              <span className="text-[#06b6d4] font-semibold">IRC:SP:84</span>
            </div>
            <div className="bg-[#0f1722]/70 border border-[#94a3b8]/15 rounded-lg px-4 py-3 flex items-center justify-between">
              <span className="text-[#94a3b8]">COSTING</span>
              <span className="text-[#f59e0b] font-semibold">MoRTH SDB</span>
            </div>
            <div className="bg-[#0f1722]/70 border border-[#94a3b8]/15 rounded-lg px-4 py-3 flex items-center justify-between">
              <span className="text-[#94a3b8]">SCHEDULES</span>
              <span className="text-[#10b981] font-semibold">EPC A / B</span>
            </div>
            <div className="bg-[#0f1722]/70 border border-[#94a3b8]/15 rounded-lg px-4 py-3 flex items-center justify-between">
              <span className="text-[#94a3b8]">DRAWINGS</span>
              <span className="text-[#f1f5f9] font-semibold">TCS VISION</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
