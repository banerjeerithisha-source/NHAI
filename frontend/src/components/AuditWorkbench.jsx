import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Cpu, Eye, FolderOpen, Play, Search } from 'lucide-react';

const SEVERITIES = ['Critical', 'Major', 'Minor', 'Advisory'];
const DECISIONS = ['Pending Officer Review', 'Approved', 'Flagged', 'Dismissed'];

const SEV_STYLES = {
  Critical: 'bg-[#f43f5e]/15 text-[#fb7185] border border-[#f43f5e]/40',
  Major: 'bg-[#f59e0b]/15 text-[#fbbf24] border border-[#f59e0b]/40',
  Minor: 'bg-[#06b6d4]/15 text-[#67e8f9] border border-[#06b6d4]/40',
  Advisory: 'bg-[#94a3b8]/15 text-[#cbd5e1] border border-[#94a3b8]/30',
};

export default function AuditWorkbench({
  observations,
  onDecisionChange,
  dataDir,
  setDataDir,
  useAi,
  setUseAi,
  useVision,
  setUseVision,
  geminiConfigured,
  onRunAudit,
  isAuditing,
  auditBanner,
}) {
  const [selectedSev, setSelectedSev] = useState(new Set(SEVERITIES));
  const [selectedCat, setSelectedCat] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedIds, setExpandedIds] = useState(() => new Set());

  const categories = useMemo(
    () => ['ALL', ...Array.from(new Set(observations.map((o) => o.category))).sort()],
    [observations]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return observations.filter((o) => {
      if (!selectedSev.has(o.severity)) return false;
      if (selectedCat !== 'ALL' && o.category !== selectedCat) return false;
      if (q) {
        const hay = `${o.id} ${o.title} ${o.description} ${o.code_clause || ''} ${o.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [observations, selectedSev, selectedCat, searchQuery]);

  const toggleSev = (sev) => {
    setSelectedSev((prev) => {
      const next = new Set(prev);
      if (next.has(sev)) {
        if (next.size > 1) next.delete(sev);
      } else {
        next.add(sev);
      }
      return next;
    });
  };

  const toggleExpand = (id) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <section
      id="workbench"
      className="py-20 px-6 md:px-12 bg-[#080d14] border-t border-[#94a3b8]/10"
    >
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <span className="font-mono-tech text-xs uppercase tracking-[0.18em] text-[#06b6d4] block mb-2">
              OFFICER APPRAISAL WORKBENCH
            </span>
            <h2 className="font-display text-3xl sm:text-5xl font-bold text-[#f1f5f9]">
              Audit Controls &amp; Findings
            </h2>
          </div>
          <p className="text-sm text-[#94a3b8] max-w-md">
            Run deterministic or Gemini AI passes, filter evidence-linked observations, and record
            NHAI Appraisal Officer decisions.
          </p>
        </div>

        {/* Control Deck */}
        <div className="cad-panel p-6 md:p-8 mb-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
            {/* Folder Input */}
            <div className="lg:col-span-4">
              <label className="block font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[#94a3b8] mb-2">
                DPR Data Folder
              </label>
              <div className="flex items-center gap-2.5 bg-[#080d14] border border-[#94a3b8]/25 rounded-lg px-3.5 py-2.5">
                <FolderOpen className="w-4 h-4 text-[#f59e0b] shrink-0" />
                <input
                  type="text"
                  value={dataDir}
                  onChange={(e) => setDataDir(e.target.value)}
                  placeholder="sample_data"
                  className="w-full bg-transparent font-mono-tech text-sm text-[#f1f5f9] focus:outline-none"
                />
              </div>
            </div>

            {/* AI Toggles */}
            <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setUseAi(!useAi)}
                className={`p-3 rounded-lg border text-left transition-all cursor-pointer ${
                  useAi
                    ? 'border-[#06b6d4] bg-[#06b6d4]/10'
                    : 'border-[#94a3b8]/20 bg-[#080d14]/60 hover:border-[#94a3b8]/40'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <Cpu className="w-4 h-4 text-[#06b6d4]" />
                  <span className="font-mono-tech text-[10px] font-bold text-[#f1f5f9]">
                    {useAi ? 'ON' : 'OFF'}
                  </span>
                </div>
                <div className="font-mono-tech text-xs font-semibold text-[#f1f5f9]">
                  Gemini Deep Audit
                </div>
              </button>

              <button
                type="button"
                onClick={() => setUseVision(!useVision)}
                className={`p-3 rounded-lg border text-left transition-all cursor-pointer ${
                  useVision
                    ? 'border-[#06b6d4] bg-[#06b6d4]/10'
                    : 'border-[#94a3b8]/20 bg-[#080d14]/60 hover:border-[#94a3b8]/40'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <Eye className="w-4 h-4 text-[#06b6d4]" />
                  <span className="font-mono-tech text-[10px] font-bold text-[#f1f5f9]">
                    {useVision ? 'ON' : 'OFF'}
                  </span>
                </div>
                <div className="font-mono-tech text-xs font-semibold text-[#f1f5f9]">
                  Gemini Vision TCS
                </div>
              </button>
            </div>

            {/* Run Button */}
            <div className="lg:col-span-3">
              <button
                onClick={onRunAudit}
                disabled={isAuditing}
                className="btn-amber w-full justify-center py-3.5"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{isAuditing ? 'Auditing...' : 'Run Full Audit'}</span>
              </button>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-[#94a3b8]/15 flex flex-wrap items-center justify-between gap-3 font-mono-tech text-xs">
            <span className="text-[#94a3b8]">
              GEMINI_API_KEY:{' '}
              <span className={geminiConfigured ? 'text-[#10b981] font-semibold' : 'text-[#f59e0b]'}>
                {geminiConfigured ? 'Configured' : 'Not set in .env (Deterministic mode active)'}
              </span>
            </span>
            {auditBanner && <span className="text-[#fbbf24]">{auditBanner}</span>}
          </div>
        </div>

        {/* Filter Bar */}
        <div className="bg-[#0f1722] border border-[#94a3b8]/15 rounded-xl p-4 mb-6 flex flex-col lg:flex-row gap-4 lg:items-center justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[#94a3b8] mr-1">
              Severity:
            </span>
            {SEVERITIES.map((sev) => {
              const active = selectedSev.has(sev);
              return (
                <button
                  key={sev}
                  onClick={() => toggleSev(sev)}
                  className={`font-mono-tech text-xs px-3 py-1.5 rounded-lg cursor-pointer transition-all ${
                    active
                      ? SEV_STYLES[sev] + ' font-semibold'
                      : 'bg-[#080d14] text-[#94a3b8]/60 border border-[#94a3b8]/15 hover:text-[#f1f5f9]'
                  }`}
                >
                  {sev}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-3 w-full lg:w-auto">
            <select
              value={selectedCat}
              onChange={(e) => setSelectedCat(e.target.value)}
              className="w-full sm:w-auto bg-[#080d14] border border-[#94a3b8]/25 px-3 py-2 font-mono-tech text-xs text-[#f1f5f9] rounded-lg focus:outline-none focus:border-[#06b6d4]"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === 'ALL' ? 'All Categories' : cat}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-2 bg-[#080d14] border border-[#94a3b8]/25 px-3 py-2 rounded-lg w-full sm:w-52">
              <Search className="w-3.5 h-3.5 text-[#94a3b8] shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ID, clause, title..."
                className="bg-transparent font-mono-tech text-xs text-[#f1f5f9] focus:outline-none w-full"
              />
            </div>
          </div>
        </div>

        <div className="font-mono-tech text-xs text-[#94a3b8] mb-4">
          Showing <span className="text-[#f1f5f9] font-bold">{filtered.length}</span> of{' '}
          {observations.length} observations
        </div>

        {/* Observation Cards */}
        <div className="space-y-3.5">
          {filtered.map((obs) => {
            const isOpen = expandedIds.has(obs.id) || obs.severity === 'Critical';
            return (
              <div
                key={obs.id}
                className="bg-[#0f1722] border border-[#94a3b8]/15 hover:border-[#06b6d4]/50 rounded-xl transition-colors overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => toggleExpand(obs.id)}
                  className="w-full p-5 text-left flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span
                        className={`font-mono-tech text-[11px] font-semibold px-2.5 py-0.5 rounded-md ${
                          SEV_STYLES[obs.severity]
                        }`}
                      >
                        {obs.severity}
                      </span>
                      <span className="font-mono-tech text-xs font-bold text-[#f59e0b]">
                        {obs.id}
                      </span>
                      <span className="font-mono-tech text-xs text-[#94a3b8]">
                        · {obs.category}
                      </span>
                    </div>
                    <h3 className="text-base md:text-lg font-semibold text-[#f1f5f9]">
                      {obs.title}
                    </h3>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono-tech text-[11px] px-3 py-1 rounded-lg bg-[#080d14] border border-[#94a3b8]/20 text-[#cbd5e1]">
                      {obs.review_status}
                    </span>
                    {isOpen ? (
                      <ChevronUp className="w-5 h-5 text-[#f59e0b]" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-[#94a3b8]" />
                    )}
                  </div>
                </button>

                {isOpen && (
                  <div className="px-5 pb-6 pt-3 border-t border-[#94a3b8]/15 space-y-5 bg-[#080d14]/40">
                    <div className="flex flex-wrap items-center gap-2.5 font-mono-tech text-xs">
                      <span className="text-[#94a3b8]">Code Clause:</span>
                      <code className="bg-[#0f1722] text-[#67e8f9] px-2.5 py-1 rounded border border-[#06b6d4]/25">
                        {obs.code_clause || 'N/A'}
                      </code>
                    </div>

                    <p className="text-sm md:text-base text-[#cbd5e1] leading-relaxed">
                      {obs.description}
                    </p>

                    <div>
                      <p className="font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[#f1f5f9] font-semibold mb-2">
                        Supporting Evidence
                      </p>
                      <div className="space-y-2">
                        {obs.evidences.map((ev, idx) => (
                          <div
                            key={idx}
                            className="bg-[#080d14] border border-[#94a3b8]/15 rounded-lg p-3.5 font-mono-tech text-xs space-y-1"
                          >
                            <div className="text-[#06b6d4] font-semibold">
                              {ev.document_name}{' '}
                              <span className="text-[#94a3b8] font-normal">
                                | {ev.section_or_sheet || 'General'} | {ev.page_or_row}
                              </span>
                            </div>
                            <div className="text-[#f1f5f9] break-words">
                              Value: {ev.extracted_value}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="bg-[#f59e0b]/10 border border-[#f59e0b]/25 rounded-lg p-4">
                      <span className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#fbbf24] font-bold block mb-1">
                        Suggested Compliance Action
                      </span>
                      <p className="text-sm text-[#f1f5f9]">{obs.suggested_action}</p>
                    </div>

                    <div className="pt-3 border-t border-[#94a3b8]/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <span className="font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[#94a3b8]">
                        Officer Decision:
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {DECISIONS.map((dec) => {
                          const selected = obs.review_status === dec;
                          return (
                            <button
                              key={dec}
                              type="button"
                              onClick={() => onDecisionChange(obs.id, dec)}
                              className={`font-mono-tech text-xs px-3 py-1.5 rounded-lg border transition-colors cursor-pointer ${
                                selected
                                  ? 'bg-[#f59e0b] border-[#f59e0b] text-[#080d14] font-bold'
                                  : 'bg-[#080d14] border-[#94a3b8]/20 text-[#94a3b8] hover:border-[#f1f5f9]/50'
                              }`}
                            >
                              {dec}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
