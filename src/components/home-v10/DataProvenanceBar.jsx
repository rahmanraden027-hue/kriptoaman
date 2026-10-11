import React from 'react';
import { DATA_STATE } from '@/lib/dataState';
import { formatFreshnessAge } from '@/lib/freshnessDisplay';

const POSITIVE = new Set([DATA_STATE.LIVE, DATA_STATE.VERIFIED, DATA_STATE.SYNCED, DATA_STATE.INDEXED]);

const toneFor = (state) => {
  if (POSITIVE.has(state)) return 'border-emerald-400/20 bg-emerald-400/[0.06] text-emerald-200';
  if (state === DATA_STATE.CALCULATED) return 'border-cyan-400/20 bg-cyan-400/[0.06] text-cyan-200';
  if (
    state === DATA_STATE.PARTIAL
    || state === DATA_STATE.SNAPSHOT
    || state === DATA_STATE.DELAYED
    || state === DATA_STATE.CHECKING
  ) {
    return 'border-amber-400/20 bg-amber-400/[0.06] text-amber-200';
  }
  return 'border-slate-300/15 bg-white/[0.03] text-slate-300';
};

const formatTimestamp = (value) => {
  if (!value) return 'time unavailable';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'time unavailable';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

/** @param {{state?: (typeof DATA_STATE)[keyof typeof DATA_STATE], source?: string, timestamp?: string | number | null, ageMs?: number | null, label?: string}} props */
export default function DataProvenanceBar({
  state = DATA_STATE.UNAVAILABLE,
  source = 'Source unavailable',
  timestamp = null,
  ageMs = null,
  label = 'DATA',
}) {
  // A probe-attempt timestamp is not proof that unavailable data was observed.
  const hasVerifiedSource = state !== DATA_STATE.UNAVAILABLE && state !== DATA_STATE.CHECKING && !/unavailable/i.test(source);
  const observedAt = hasVerifiedSource ? timestamp : null;
  const age = formatFreshnessAge(ageMs, observedAt);
  const machineAge = age === null ? NaN : Number(ageMs);

  return (
    <div
      className="flex min-h-10 flex-wrap items-center gap-x-2 gap-y-1 overflow-hidden rounded-xl border border-white/[0.06] bg-black/[0.12] px-3 py-2 text-[10px] font-black uppercase tracking-[0.055em] sm:min-h-9 sm:flex-nowrap sm:py-1.5 sm:text-[9px]"
      data-trust-signal="readable-v2"
      data-readability-polish="micro-v2"
      data-data-state={state}
      data-data-source={source}
      data-data-timestamp={observedAt || ''}
      data-data-age-ms={Number.isFinite(machineAge) && machineAge >= 0 ? Math.round(machineAge) : ''}
      aria-label={label + ' ' + state + ' from ' + source}
    >
      <span className="shrink-0 text-slate-200">{label}</span>
      <span className={'shrink-0 rounded-full border px-2 py-0.5 ' + toneFor(state)}>● {state}</span>
      <span className="order-3 w-full min-w-0 truncate normal-case tracking-normal text-[10px] font-semibold text-slate-100 sm:order-none sm:w-auto sm:text-[9px]">{source}</span>
      <span className="ml-auto shrink-0 text-slate-200">
        {formatTimestamp(observedAt)}{age ? ' · ' + age : ''}
      </span>
    </div>
  );
}
