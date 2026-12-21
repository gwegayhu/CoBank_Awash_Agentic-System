export function AltaLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2 select-none">
      <svg viewBox="0 0 36 28" className={compact ? 'w-6 h-5 shrink-0' : 'w-7 h-5 shrink-0'} fill="none" aria-hidden="true">
        <path d="M18 2L4 26H11.5L18 14L24.5 26H32L18 2Z" fill="#F69139" />
        <path d="M18 11.5L12.5 22H16.5L18 18.8L19.5 22H23.5L18 11.5Z" fill="#FDB069" />
      </svg>
      <div className="flex items-baseline gap-1.5 leading-none whitespace-nowrap">
        <span className="text-sm font-bold tracking-tight text-white">ALTA Computec</span>
        <span className="text-[#FDB069]/70">|</span>
        <span className="text-xs font-semibold text-[#FDB069]">ALTA AI</span>
      </div>
    </div>
  );
}

export function AwashAgenticBankMark({ light = true }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 select-none min-w-0">
      <div
        className={
          light
            ? 'w-9 h-9 rounded-full bg-white p-[2px] shrink-0 flex items-center justify-center shadow-[0_2px_10px_rgba(246,145,57,0.35)] ring-1 ring-[#F69139]/40'
            : 'w-9 h-9 rounded-full bg-white p-[1px] shrink-0 flex items-center justify-center ring-1 ring-[#010066]/15'
        }
      >
        <img
          src="/assets/aistudio/image_ba18fbb9.png"
          alt="Awash Bank logo"
          className="w-full h-full object-contain rounded-full"
        />
      </div>
      <div className="min-w-0 leading-tight">
        <div
          className={
            light
              ? 'text-[14.5px] font-bold tracking-tight text-white whitespace-nowrap truncate'
              : 'text-[14.5px] font-bold tracking-tight text-[#010066] whitespace-nowrap truncate'
          }
        >
          Awash Bank
        </div>
        <div
          className={
            light
              ? 'text-[10.5px] text-[#FDB069] tracking-wide whitespace-nowrap'
              : 'text-[10.5px] text-[#C86512] tracking-wide whitespace-nowrap'
          }
        >
          Agentic Banking
        </div>
      </div>
    </div>
  );
}

export function CbeAgenticBankMark({ light = true }: { light?: boolean }) {
  return <AwashAgenticBankMark light={light} />;
}

export function AgenticBankMark({ light = true }: { light?: boolean }) {
  return <AwashAgenticBankMark light={light} />;
}
