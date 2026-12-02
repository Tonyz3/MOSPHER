'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Check } from 'lucide-react';
import { plans } from '@/lib/content/plans';
import type { Plan } from '@/lib/types';

export function PricingTable({ compact = false }: { compact?: boolean }) {
  const [annual, setAnnual] = useState(true);

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 rounded-full border border-line p-1" role="group" aria-label="Billing period">
          {[
            { label: 'Monthly', value: false },
            { label: 'Annual', value: true },
          ].map((option) => (
            <button
              key={option.label}
              type="button"
              onClick={() => setAnnual(option.value)}
              aria-pressed={annual === option.value}
              className={`rounded-full px-4 py-1.5 text-[11px] font-medium transition-colors ${
                annual === option.value ? 'bg-paper text-ink' : 'text-muted hover:text-paper'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
        <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
          {annual ? 'Two months free on annual' : 'Cancel any time'}
        </p>
      </div>

      <div className={`grid gap-4 ${compact ? 'lg:grid-cols-3' : 'md:grid-cols-3'}`}>
        {plans.map((plan) => (
          <PlanCard key={plan.id} plan={plan} annual={annual} />
        ))}
      </div>
    </div>
  );
}

function PlanCard({ plan, annual }: { plan: Plan; annual: boolean }) {
  const price = annual ? plan.annual : plan.monthly;
  const monthlyEquivalent = annual && plan.annual ? Math.round(plan.annual / 12) : plan.monthly;

  return (
    <article
      id={plan.id}
      className={`relative flex flex-col border p-6 transition-colors ${
        plan.featured
          ? 'border-signal/50 bg-[linear-gradient(160deg,rgba(29,63,191,0.06),transparent_55%)]'
          : 'border-line bg-panel/40 hover:border-line-strong'
      }`}
    >
      {plan.featured && (
        <span className="absolute -top-3 left-6 bg-signal px-2 py-1 font-mono text-[8px] uppercase tracking-[0.16em] text-ink">
          Most popular
        </span>
      )}
      <div className="flex items-baseline justify-between">
        <h3 className="font-display text-2xl text-paper">{plan.name}</h3>
        {plan.id === 'newsroom' && (
          <span className="font-mono text-[8px] uppercase tracking-[0.14em] text-faint">Teams</span>
        )}
      </div>
      <p className="mt-2 min-h-[3.25rem] text-[12px] leading-relaxed text-muted">{plan.summary}</p>

      <div className="mt-5 flex items-end gap-1.5 border-t border-line pt-5">
        <span className="tnum font-display text-[2.6rem] leading-none text-paper">
          ${monthlyEquivalent ?? 0}
        </span>
        <span className="pb-1 font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
          {plan.monthly === 0 ? 'forever' : '/ month'}
        </span>
        {annual && plan.annual ? (
          <span className="ml-auto pb-1 font-mono text-[9px] text-faint">${price} billed yearly</span>
        ) : null}
      </div>

      <Link
        href={plan.href}
        className={`btn mt-5 w-full ${plan.featured ? 'btn-signal' : 'btn-outline'}`}
      >
        {plan.cta}
      </Link>

      <ul className="mt-6 space-y-2.5">
        {plan.features.map((feature) => (
          <li key={feature} className="flex gap-2.5 text-[11.5px] leading-snug text-muted">
            <Check size={12} className={`mt-0.5 shrink-0 ${plan.featured ? 'text-signal' : 'text-faint'}`} />
            {feature}
          </li>
        ))}
      </ul>
    </article>
  );
}
