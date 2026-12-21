import type { ReactNode } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';

export type StatusTone = 'critical' | 'warning' | 'recommendation' | 'measured' | 'success' | 'info' | 'neutral';

const STATUS_STYLES: Record<StatusTone, { cls: string; Icon: typeof Info }> = {
  critical: {
    cls: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
    Icon: ShieldAlert,
  },
  warning: {
    cls: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
    Icon: AlertTriangle,
  },
  recommendation: {
    cls: 'bg-[#FFF4EA] text-[#B5580D] border-[#FBD5B0]',
    Icon: Sparkles,
  },
  measured: {
    cls: 'bg-[#F1F5F9] text-[#334155] border-[#CBD5E1]',
    Icon: Clock,
  },
  success: {
    cls: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
    Icon: CheckCircle2,
  },
  info: {
    cls: 'bg-[#F0F9FF] text-[#0369A1] border-[#BAE6FD]',
    Icon: Info,
  },
  neutral: {
    cls: 'bg-slate-50 text-slate-600 border-slate-200',
    Icon: Info,
  },
};

export function StatusBadge({
  tone = 'neutral',
  label,
  showIcon = true,
  className = '',
}: {
  tone?: StatusTone;
  label: ReactNode;
  showIcon?: boolean;
  className?: string;
}) {
  const s = STATUS_STYLES[tone] ?? STATUS_STYLES.neutral;
  const Icon = s.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10.5px] font-semibold leading-tight whitespace-nowrap ${s.cls} ${className}`}
    >
      {showIcon && <Icon className="w-3 h-3 shrink-0" />}
      <span>{label}</span>
    </span>
  );
}

interface PageHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  eyebrow?: ReactNode;
  variant?: 'hero' | 'compact';
  actions?: ReactNode;
  rightSlot?: ReactNode;
  bannerImageSrc?: string;
}

export function PageHeader({
  title,
  subtitle,
  eyebrow,
  variant = 'compact',
  actions,
  rightSlot,
  bannerImageSrc = '/src/assets/images/hero_agentic_banner_1797792766017.jpg',
}: PageHeaderProps) {
  if (variant === 'hero') {
    return (
      <div className="relative rounded-xl overflow-hidden min-h-[148px] px-6 sm:px-7 py-5 flex flex-col md:flex-row md:items-center justify-between gap-5 text-white border border-[#1E2478]/70 awash-hero-surface shadow-xs">
        <img
          src={bannerImageSrc}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-24 mix-blend-luminosity"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(105deg, rgba(4,6,51,0.96) 0%, rgba(9,12,94,0.88) 54%, rgba(21,33,138,0.72) 100%)',
          }}
        />
        <div
          aria-hidden="true"
          className="absolute -right-12 -top-16 w-72 h-72 rounded-full bg-[#F69139]/25 blur-3xl pointer-events-none"
        />

        <div className="relative z-10 max-w-2xl min-w-0">
          {eyebrow && (
            <div className="text-[11px] font-semibold tracking-wider uppercase text-[#FDB069] mb-1.5">
              {eyebrow}
            </div>
          )}
          <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-white leading-tight [text-wrap:balance]">
            {title}
          </h1>
          {subtitle && (
            <p className="text-sm text-slate-200/90 mt-1.5 leading-relaxed">
              {subtitle}
            </p>
          )}
          {actions && <div className="mt-4 flex flex-wrap items-center gap-2.5">{actions}</div>}
        </div>

        {rightSlot && <div className="relative z-10 shrink-0">{rightSlot}</div>}
      </div>
    );
  }

  return (
    <div className="awash-card px-4 py-3 flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        {eyebrow && (
          <div className="text-[10.5px] font-semibold tracking-wider uppercase text-[#C86512] mb-0.5">
            {eyebrow}
          </div>
        )}
        <h1 className="text-lg sm:text-[19px] font-bold text-[#010066] tracking-tight leading-snug truncate">
          {title}
        </h1>
        {subtitle && (
          <p className="text-xs text-[#535A75] mt-0.5 leading-snug">{subtitle}</p>
        )}
      </div>
      {(actions || rightSlot) && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {actions}
          {rightSlot}
        </div>
      )}
    </div>
  );
}

export interface DataTableColumn<T> {
  key: string;
  header: ReactNode;
  align?: 'left' | 'right' | 'center';
  widthClass?: string;
  render: (row: T, index: number) => ReactNode;
}

export function DataTable<T>({
  title,
  headerAction,
  columns,
  rows,
  rowKey,
  emptyText = 'No records found.',
  onRowClick,
  maxHeightClass,
}: {
  title?: ReactNode;
  headerAction?: ReactNode;
  columns: DataTableColumn<T>[];
  rows: T[];
  rowKey: (row: T, index: number) => string;
  emptyText?: string;
  onRowClick?: (row: T) => void;
  maxHeightClass?: string;
}) {
  return (
    <div className="awash-card overflow-hidden">
      {(title || headerAction) && (
        <div className="px-4 py-3 border-b border-[#E4E7F0] flex items-center justify-between gap-3">
          <div className="text-sm font-bold text-[#010066]">{title}</div>
          {headerAction && <div className="shrink-0">{headerAction}</div>}
        </div>
      )}
      <div className={`overflow-x-auto ${maxHeightClass ?? ''}`}>
        <table className="w-full text-xs border-collapse">
          <thead className="bg-[#F7F9FC] text-[#475467] sticky top-0 z-10 border-b border-[#E4E7F0]">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`px-4 py-2.5 font-semibold text-[11px] uppercase tracking-wide whitespace-nowrap ${
                    col.align === 'right'
                      ? 'text-right'
                      : col.align === 'center'
                      ? 'text-center'
                      : 'text-left'
                  } ${col.widthClass ?? ''}`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EAECF0]">
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-4 py-8 text-center text-xs text-slate-400"
                >
                  {emptyText}
                </td>
              </tr>
            ) : (
              rows.map((row, idx) => (
                <tr
                  key={rowKey(row, idx)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={`bg-white transition-colors ${
                    onRowClick ? 'hover:bg-[#FFF4EA]/55 cursor-pointer' : 'hover:bg-[#F7F9FC]'
                  }`}
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={`px-4 py-3 align-middle ${
                        col.align === 'right'
                          ? 'text-right'
                          : col.align === 'center'
                          ? 'text-center'
                          : 'text-left'
                      }`}
                    >
                      {col.render(row, idx)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
