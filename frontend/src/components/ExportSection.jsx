import { Download, FileSpreadsheet, FileText } from 'lucide-react';

export default function ExportSection({ observations, onDownloadPdf, isExportingPdf }) {
  const downloadJson = () => {
    const blob = new Blob([JSON.stringify(observations, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'NH753B_Audit_Report.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadCsv = () => {
    const headers = [
      'ID',
      'Severity',
      'Category',
      'Title',
      'Code Clause',
      'Evidence',
      'Suggested Action',
      'Officer Status',
    ];
    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = observations.map((o) =>
      [
        o.id,
        o.severity,
        o.category,
        o.title,
        o.code_clause || '',
        (o.evidences || []).map((e) => `${e.document_name} (${e.page_or_row})`).join('; '),
        o.suggested_action,
        o.review_status,
      ]
        .map(escapeCsv)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'NH753B_Audit_Report.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section
      id="export"
      className="py-20 px-6 md:px-12 bg-[#080d14] border-t border-[#94a3b8]/10 survey-grid"
    >
      <div className="max-w-7xl mx-auto cad-panel p-8 md:p-12 bg-gradient-to-br from-[#0f1722] via-[#0f1722] to-[#162130]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-4">
            <span className="font-mono-tech text-xs uppercase tracking-[0.18em] text-[#f59e0b]">
              PATSC &amp; OFFICER SUBMISSION
            </span>
            <h2 className="font-display text-3xl sm:text-5xl font-bold text-[#f1f5f9]">
              Export Appraisal Reports
            </h2>
            <p className="text-[#94a3b8] text-sm md:text-base leading-relaxed">
              Generate structured JSON, tabular CSV, or an Official Appraisal Memo PDF powered by{' '}
              <code className="font-mono-tech text-[#67e8f9]">fpdf2</code>. All officer decisions
              recorded above are included automatically.
            </p>
            <div className="pt-2 flex flex-wrap gap-4 font-mono-tech text-xs text-[#cbd5e1]">
              <span className="px-3 py-1.5 rounded-lg bg-[#080d14] border border-[#94a3b8]/20">
                Project: NH-753B
              </span>
              <span className="px-3 py-1.5 rounded-lg bg-[#080d14] border border-[#94a3b8]/20">
                Observations: {observations.length}
              </span>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-3.5">
            <button onClick={downloadJson} className="btn-cyan-outline w-full justify-between">
              <span className="flex items-center gap-3">
                <Download className="w-4 h-4" />
                Download Audit Report (JSON)
              </span>
              <span className="font-mono-tech text-xs opacity-75">.JSON</span>
            </button>

            <button onClick={downloadCsv} className="btn-cyan-outline w-full justify-between">
              <span className="flex items-center gap-3">
                <FileSpreadsheet className="w-4 h-4" />
                Download Audit Report (CSV)
              </span>
              <span className="font-mono-tech text-xs opacity-75">.CSV</span>
            </button>

            <button
              onClick={onDownloadPdf}
              disabled={isExportingPdf}
              className="btn-amber w-full justify-between"
            >
              <span className="flex items-center gap-3">
                <FileText className="w-4 h-4" />
                {isExportingPdf ? 'Generating PDF Memo...' : 'Download Official PDF Memo'}
              </span>
              <span className="font-mono-tech text-xs">.PDF</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
