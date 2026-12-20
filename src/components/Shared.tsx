import React from 'react';

export const formatEuro = (val: number): string =>
  `${Math.round(val).toLocaleString('de-DE')} €`;

export const ClubBadge: React.FC<{
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  size?: 'sm' | 'md' | 'lg';
}> = ({ shortName, primaryColor, secondaryColor, size = 'md' }) => {
  const cls =
    size === 'sm'
      ? 'w-7 h-7 text-[10px]'
      : size === 'lg'
        ? 'w-14 h-14 text-base'
        : 'w-9 h-9 text-xs';
  return (
    <div
      className={`${cls} rounded-lg font-extrabold flex items-center justify-center shrink-0 shadow-md border border-white/15 tracking-tight`}
      style={{ backgroundColor: primaryColor, color: secondaryColor === primaryColor ? '#fff' : secondaryColor }}
    >
      {shortName.slice(0, 4)}
    </div>
  );
};

export const ToastBanner: React.FC<{
  toast: { message: string; type: 'success' | 'error' | 'info' } | null;
}> = ({ toast }) => {
  if (!toast) return null;
  const styles =
    toast.type === 'success'
      ? 'bg-emerald-950/95 border-emerald-500/60 text-emerald-200'
      : toast.type === 'error'
        ? 'bg-rose-950/95 border-rose-500/60 text-rose-200'
        : 'bg-slate-900/95 border-sky-500/60 text-sky-200';
  return (
    <div className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl border shadow-2xl text-sm font-medium ${styles}`}>
      {toast.message}
    </div>
  );
};
