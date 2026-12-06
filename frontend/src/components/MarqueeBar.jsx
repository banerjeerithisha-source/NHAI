const STANDARDS = [
  'IRC:SP:84-2019 COMPLIANCE',
  'BOQ ARITHMETIC VERIFICATION',
  'SCHEDULE A / B / TCS RECONCILIATION',
  'PATSC ANNEXURE COMPLETENESS',
  'GEMINI MULTIMODAL DEEP AUDIT',
  'NH-753B SAGBARA–NETRANG',
];

export default function MarqueeBar() {
  const items = [...STANDARDS, ...STANDARDS, ...STANDARDS];
  return (
    <div className="w-full bg-[#0f1722] border-y border-[#94a3b8]/15 py-3 overflow-hidden select-none">
      <div className="animate-ticker items-center">
        {items.map((text, idx) => (
          <div key={idx} className="flex items-center">
            <span className="font-mono-tech text-xs tracking-[0.18em] text-[#94a3b8] px-5">
              {text}
            </span>
            <span className="w-1.5 h-1.5 rounded-full bg-[#f59e0b]" />
          </div>
        ))}
      </div>
    </div>
  );
}
