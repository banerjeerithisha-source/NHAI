import { ArrowUp, ShieldCheck } from 'lucide-react';

export default function Footer() {
  const scrollToTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });

  return (
    <footer className="bg-[#060a10] border-t border-[#94a3b8]/15 pt-14 pb-10 px-6 md:px-12">
      <div className="max-w-7xl mx-auto">
        <div className="highway-dash mb-12 opacity-60" />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-10 pb-10 border-b border-[#94a3b8]/15">
          <div>
            <div className="flex items-center gap-2.5 mb-3">
              <ShieldCheck className="w-5 h-5 text-[#f59e0b]" />
              <span className="font-display text-lg font-bold text-[#f1f5f9]">
                NHAI DPR ENGINE
              </span>
            </div>
            <p className="text-xs text-[#94a3b8] leading-relaxed max-w-sm">
              Automated technical schedule validation, BOQ arithmetic verification, and
              cross-document consistency checking for National Highway DPRs.
            </p>
          </div>

          <div>
            <h4 className="font-mono-tech text-xs font-bold uppercase tracking-[0.16em] text-[#06b6d4] mb-3">
              Quick Navigation
            </h4>
            <ul className="space-y-2 font-mono-tech text-xs text-[#94a3b8]">
              <li><a href="#hero" className="hover:text-[#f59e0b]">Overview</a></li>
              <li><a href="#layers" className="hover:text-[#f59e0b]">Validation Architecture</a></li>
              <li><a href="#chainage" className="hover:text-[#f59e0b]">Corridor Chainage Span</a></li>
              <li><a href="#workbench" className="hover:text-[#f59e0b]">Officer Workbench</a></li>
              <li><a href="#export" className="hover:text-[#f59e0b]">Export Appraisal Memo</a></li>
            </ul>
          </div>

          <div className="flex flex-col justify-between items-start md:items-end">
            <div className="md:text-right mb-6">
              <h4 className="font-mono-tech text-xs font-bold uppercase tracking-[0.16em] text-[#06b6d4] mb-2">
                Active Corridor
              </h4>
              <p className="font-mono-tech text-xs text-[#94a3b8]">
                NH-753B (Sagbara–Netrang) <br />
                Km 116+670 to Km 172+900
              </p>
            </div>
            <button onClick={scrollToTop} className="btn-cyan-outline text-xs py-2 px-4">
              <span>Back to Top</span>
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 font-mono-tech text-[11px] text-[#94a3b8]">
          <span>NHAI Innovation Hackathon 8.0 · Evidence-Linked DPR Appraisal</span>
          <span className="text-[#f59e0b] font-semibold">VERIFIABLE · CLAUSE-CITED · AUDIT-READY</span>
        </div>
      </div>
    </footer>
  );
}
