import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { csvCell } from './domain';

export function Icon({ name, size = 18 }: { name: string; size?: number }) {
  return <img className="icon" src={`/icons/${name}.svg`} width={size} height={size} alt="" aria-hidden="true" />;
}

export function Badge({ value }: { value: string }) {
  const tone = ['Stable', 'Approved', 'Available', 'StockIn'].includes(value) ? 'green'
    : ['Critical', 'OutOfStock', 'Rejected', 'StockOut'].includes(value) ? 'red'
    : ['Low', 'LowStock', 'Pending Approval', 'Pending', 'Full'].includes(value) ? 'amber' : 'neutral';
  const label: Record<string, string> = { LowStock: 'Low stock', OutOfStock: 'Out of stock', StockIn: 'Stock in', StockOut: 'Stock out' };
  return <span className={`badge ${tone}`}><span className="badge-dot" />{label[value] || value}</span>;
}

export function Panel({ title, subtitle, action, children, className = '' }: {
  title: string; subtitle?: string; action?: ReactNode; children: ReactNode; className?: string;
}) {
  return <section className={`panel ${className}`}><div className="panel-head"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{action}</div>{children}</section>;
}

export function Empty({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return <div className="empty"><div className="empty-icon"><Icon name="inventory" size={28} /></div><h3>{title}</h3><p>{description}</p>{action}</div>;
}

export function Modal({ title, description, onClose, children, busy = false }: {
  title: string; description?: string; onClose: () => void; children: ReactNode; busy?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  return <dialog ref={dialog} className="dialog" onCancel={event => { if (busy) event.preventDefault(); else onClose(); }}
    onClick={event => { if (!busy && event.target === event.currentTarget) {
      const rect = event.currentTarget.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose();
    } }}>
    <div className="dialog-head"><div><h2>{title}</h2>{description && <p>{description}</p>}</div><button className="icon-button" aria-label="Close dialog" disabled={busy} onClick={onClose}><Icon name="close" /></button></div>
    {children}
  </dialog>;
}

export function TrendChart({ history, forecast = [] }: {
  history: { label: string; value: number }[]; forecast?: { label: string; value: number }[];
}) {
  const all = [...history, ...forecast];
  if (!all.length) return <Empty title="No demand history" description="Record stock-out movements to populate this chart." />;
  const width = 900, height = 250, left = 48, right = 20, top = 20, bottom = 35;
  const max = Math.max(10, Math.ceil(Math.max(...all.map(point => point.value)) / 10) * 10);
  const x = (index: number) => left + index / Math.max(1, all.length - 1) * (width - left - right);
  const y = (value: number) => top + (1 - value / max) * (height - top - bottom);
  const observed = history.map((point, index) => `${x(index)},${y(point.value)}`).join(' ');
  const projected = [...history.slice(-1), ...forecast].map((point, index) => `${x(Math.max(0, history.length - 1) + index)},${y(point.value)}`).join(' ');
  const summary = all.map(point => `${point.label}: ${Math.round(point.value)} units`).join('; ');
  return <div className="chart"><svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Weekly demand. ${summary}`}>
    <defs><linearGradient id="demand-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#3589ff" stopOpacity="0.22" /><stop offset="100%" stopColor="#3589ff" stopOpacity="0" /></linearGradient></defs>
    {[0, 1, 2, 3, 4].map(step => <g key={step}><line x1={left} x2={width - right} y1={y(max * step / 4)} y2={y(max * step / 4)} stroke="#242630" strokeDasharray="3 5" /><text x={left - 12} y={y(max * step / 4) + 4} textAnchor="end">{Math.round(max * step / 4)}</text></g>)}
    {history.length > 0 && <><polygon points={`${x(0)},${y(0)} ${observed} ${x(history.length - 1)},${y(0)}`} fill="url(#demand-fill)" /><polyline points={observed} fill="none" stroke="#4c98ff" strokeWidth="3" strokeLinejoin="round" /></>}
    {forecast.length > 0 && <><line x1={x(history.length - 0.5)} x2={x(history.length - 0.5)} y1={top} y2={height - bottom} stroke="#62617e" strokeDasharray="4 5" /><polyline points={projected} fill="none" stroke="#a48aff" strokeWidth="3" strokeDasharray="6 5" /></>}
    {all.map((point, index) => <g key={`${point.label}-${index}`}><circle cx={x(index)} cy={y(point.value)} r="4" fill={index < history.length ? '#4c98ff' : '#a48aff'} stroke="#111217" strokeWidth="2"><title>{point.label}: {Math.round(point.value)} units</title></circle><text x={x(index)} y={height - 10} textAnchor="middle">{point.label}</text></g>)}
  </svg><div className="chart-legend"><span><i className="legend-dot blue" />Recorded demand</span>{forecast.length > 0 && <span><i className="legend-dot purple" />Forecast</span>}<span className="muted">Units per complete week · UTC</span></div></div>;
}

export function exportCsv(filename: string, rows: unknown[][]) {
  const blob = new Blob(['\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a'); link.href = url; link.download = filename; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
