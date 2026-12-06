import { useCallback, useEffect, useMemo, useState } from 'react';
import BootPreloader from './components/BootPreloader';
import LiquidCursor from './components/LiquidCursor';
import Navbar from './components/Navbar';
import HeroSection from './components/HeroSection';
import OrbitalLayersSection from './components/OrbitalLayersSection';
import MarqueeBar from './components/MarqueeBar';
import ChainageTimeline from './components/ChainageTimeline';
import AuditWorkbench from './components/AuditWorkbench';
import ExportSection from './components/ExportSection';
import Footer from './components/Footer';

const API_BASE = 'https://nhai-rgig.onrender.com';

export default function App() {
  const [booted, setBooted] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem('nhai_dpr_theme') || 'dark');
  const [scrollPct, setScrollPct] = useState(0);
  const [activeSection, setActiveSection] = useState('hero');

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'light') {
      root.classList.add('light');
      root.classList.remove('dark');
    } else {
      root.classList.add('dark');
      root.classList.remove('light');
    }
    localStorage.setItem('nhai_dpr_theme', theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const [observations, setObservations] = useState([]);
  const [chainageSpans, setChainageSpans] = useState([]);
  const [dataDir, setDataDir] = useState('sample_data');
  const [useAi, setUseAi] = useState(false);
  const [useVision, setUseVision] = useState(false);
  const [geminiConfigured, setGeminiConfigured] = useState(false);
  const [isAuditing, setIsAuditing] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [auditBanner, setAuditBanner] = useState('');

  useEffect(() => {
    fetch(`${API_BASE}/api/health`)
      .then((r) => r.json())
      .then((d) => setGeminiConfigured(Boolean(d.gemini_configured)))
      .catch(() => {});

    fetch(`${API_BASE}/api/sample-report`)
      .then((r) => r.json())
      .then((d) => {
        if (d.observations) setObservations(d.observations);
        if (d.chainage_spans) setChainageSpans(d.chainage_spans);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const onScroll = () => {
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      setScrollPct(docHeight > 0 ? Math.min(100, (window.scrollY / docHeight) * 100) : 0);
      const sections = ['hero', 'layers', 'chainage', 'workbench', 'export'];
      for (const id of [...sections].reverse()) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= 180) {
          setActiveSection(id);
          break;
        }
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const stats = useMemo(() => {
    return {
      total: observations.length,
      critical: observations.filter((o) => o.severity === 'Critical').length,
      major: observations.filter((o) => o.severity === 'Major').length,
      minor: observations.filter((o) => o.severity === 'Minor').length,
      advisory: observations.filter((o) => o.severity === 'Advisory').length,
    };
  }, [observations]);

  const handleRunAudit = useCallback(async () => {
    setIsAuditing(true);
    setAuditBanner('');
    try {
      const res = await fetch(`${API_BASE}/api/audit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data_dir: dataDir, use_ai: useAi, use_vision: useVision }),
      });
      const data = await res.json();
      if (data.observations) setObservations(data.observations);
      if (data.chainage_spans) setChainageSpans(data.chainage_spans);
      if (data.note) setAuditBanner(data.note);
      document.getElementById('workbench')?.scrollIntoView({ behavior: 'smooth' });
    } catch (err) {
      setAuditBanner(`Audit request failed: ${err.message}`);
    } finally {
      setIsAuditing(false);
    }
  }, [dataDir, useAi, useVision]);

  const handleDecisionChange = useCallback((id, status) => {
    setObservations((prev) =>
      prev.map((o) => (o.id === id ? { ...o, review_status: status } : o))
    );
  }, []);

  const handleDownloadPdf = useCallback(async () => {
    setIsExportingPdf(true);
    try {
      const res = await fetch(`${API_BASE}/api/export/pdf`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          observations,
          project_name: 'NH-753B (Sagbara-Netrang)',
        }),
      });
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'NH753B_Official_Appraisal_Memo.pdf';
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setIsExportingPdf(false);
    }
  }, [observations]);

  return (
    <div className="min-h-screen bg-[#080d14] text-[#f1f5f9]">
      <LiquidCursor theme={theme} />
      {!booted && <BootPreloader onDone={() => setBooted(true)} />}
      {/* Right-Edge Vertical Cyan -> Amber Scroll Progress Rail */}
      <div className="fixed right-2.5 top-24 bottom-8 w-[3px] rounded-full bg-[#94a3b8]/15 z-30 pointer-events-none hidden sm:block">
        <div
          className="w-full rounded-full bg-gradient-to-b from-[#06b6d4] to-[#f59e0b] transition-all duration-75"
          style={{ height: `${scrollPct}%` }}
        />
      </div>
      <Navbar
        activeSection={activeSection}
        onRunAudit={handleRunAudit}
        isAuditing={isAuditing}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
      <main>
        <HeroSection
          onRunAudit={handleRunAudit}
          isAuditing={isAuditing}
          totalFindings={stats.total}
        />
        <MarqueeBar />
        <OrbitalLayersSection stats={stats} />
        <ChainageTimeline spans={chainageSpans} />
        <AuditWorkbench
          observations={observations}
          onDecisionChange={handleDecisionChange}
          dataDir={dataDir}
          setDataDir={setDataDir}
          useAi={useAi}
          setUseAi={setUseAi}
          useVision={useVision}
          setUseVision={setUseVision}
          geminiConfigured={geminiConfigured}
          onRunAudit={handleRunAudit}
          isAuditing={isAuditing}
          auditBanner={auditBanner}
        />
        <ExportSection
          observations={observations}
          onDownloadPdf={handleDownloadPdf}
          isExportingPdf={isExportingPdf}
        />
      </main>
      <Footer />
    </div>
  );
}
