import {
  eventStateMeta,
  eventStateTone,
  eventTimelineKindMeta,
  eventVerificationMeta,
  eventVerificationTone,
} from '@/lib/events/verification';
import type {
  EventState,
  EventTimelineKind,
  EventVerification,
} from '@/lib/events/types';

export function EventVerificationBadge({
  status,
  withTooltip = true,
  className = '',
}: {
  status: EventVerification;
  withTooltip?: boolean;
  className?: string;
}) {
  const meta = eventVerificationMeta[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.14em] ${eventVerificationTone[status]} ${className}`.trim()}
      title={withTooltip ? meta.description : undefined}
    >
      <span className="h-1 w-1 rounded-full bg-current" aria-hidden="true" />
      {meta.label}
    </span>
  );
}

export function EventStateBadge({
  state,
  className = '',
}: {
  state: EventState;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.14em] ${eventStateTone[state]} ${className}`.trim()}
      title={eventStateMeta[state].description}
    >
      <span
        className={`h-1 w-1 rounded-full bg-current ${state === 'ongoing' ? 'animate-blink' : ''}`}
        aria-hidden="true"
      />
      {eventStateMeta[state].label}
    </span>
  );
}

const kindTone: Record<EventTimelineKind, string> = {
  original: 'border-line-strong text-paper',
  follow_up: 'border-signal/40 text-signal',
  correction: 'border-down/40 text-down',
  update: 'border-line text-muted',
};

export function TimelineKindBadge({
  kind,
  className = '',
}: {
  kind: EventTimelineKind;
  className?: string;
}) {
  const meta = eventTimelineKindMeta[kind];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.14em] ${kindTone[kind]} ${className}`.trim()}
      title={meta.description}
    >
      {meta.label}
    </span>
  );
}
