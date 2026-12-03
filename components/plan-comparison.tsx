import { Fragment } from "react";
import { FiCheck, FiMinus } from "react-icons/fi";

import type { PlanTier } from "@/lib/billing";
import {
  FEATURE_GROUPS,
  planComparison,
  type Availability,
} from "@/lib/plan-features";

const columns: { tier: PlanTier; name: string }[] = [
  { tier: "free", name: "Free" },
  { tier: "pro", name: "Pro" },
  { tier: "growth", name: "Growth" },
];

function Cell({ value }: { value: Availability }) {
  if (value === true) {
    return (
      <FiCheck
        aria-label="Included"
        className="mx-auto text-brand-accent-text"
      />
    );
  }

  if (value === false) {
    return (
      <FiMinus
        aria-label="Not included"
        className="mx-auto text-brand-ink/25"
      />
    );
  }

  return (
    <span className="text-xs font-medium sm:text-sm">
      {value === "Unlimited" ? "No limit" : value}
    </span>
  );
}

// Free, Pro and Growth side by side. `highlight` tints one column; `current`
// marks the business's own plan.
export function PlanComparison({
  highlight = "pro",
  current,
}: {
  highlight?: PlanTier;
  current?: PlanTier;
}) {
  return (
    <table className="w-full text-left">
      <thead>
        <tr className="border-b border-brand-ink/10 text-sm">
          <th className="px-3 py-4 text-sm font-medium text-brand-ink/70 sm:px-5">
            Feature
          </th>
          {columns.map(({ tier, name }) => (
            <th
              key={tier}
              className={`w-16 px-1 py-4 text-center align-bottom font-semibold sm:w-24 sm:px-5 ${tier === highlight ? "text-brand-accent-text" : ""}`}
            >
              {current === tier && (
                <span className="mb-1 block text-[10px] font-medium uppercase tracking-wide text-brand-ink/65 sm:text-xs">
                  Your plan
                </span>
              )}
              {name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {/* Under headings rather than in one run of twenty.
                    The rows have not changed; finding the one you
                    came for has. */}
        {FEATURE_GROUPS.map((group) => (
          <Fragment key={group.id}>
            <tr>
              <th
                scope="colgroup"
                colSpan={columns.length + 1}
                className="px-3 pb-2 pt-7 text-left text-xs font-semibold uppercase tracking-[1px] text-brand-ink/50 sm:px-5"
              >
                {group.title}
              </th>
            </tr>

            {planComparison
              .filter((row) => row.group === group.id)
              .map((row) => (
                <tr
                  key={row.feature}
                  className="border-b border-brand-ink/5 last:border-0"
                >
                  <td className="px-3 py-3 text-sm sm:px-5">{row.feature}</td>
                  {columns.map(({ tier }) => (
                    <td
                      key={tier}
                      className={`px-1 py-3 text-center sm:px-5 ${tier === highlight ? "bg-brand-accent/[0.04]" : ""}`}
                    >
                      <Cell value={row[tier]} />
                    </td>
                  ))}
                </tr>
              ))}
          </Fragment>
        ))}
      </tbody>
    </table>
  );
}
