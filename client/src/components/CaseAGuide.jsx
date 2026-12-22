import { CASE_A_STEPS, caseACheckLabel } from "../lib/caseASteps.js";

export default function CaseAGuide({ items = [], onToggle, disabled = false }) {
  const byLabel = new Map(items.map((item) => [item.label, item]));

  return (
    <ol className="list-none space-y-4 p-0">
      {CASE_A_STEPS.map((step) => (
        <li key={step.n} className="overflow-hidden rounded-md border border-stone-200 bg-white">
          <div className="grid lg:grid-cols-[minmax(280px,460px)_minmax(0,1fr)]">
            <img src={step.image} alt={step.alt} className="w-full bg-stone-100 object-contain" />
            <div className="p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">Step {step.n}</p>
              <ul className="mt-2 space-y-2">
                {step.checks.map((check) => {
                  const label = caseACheckLabel(step, check);
                  const item = byLabel.get(label);
                  const done = Boolean(item?.completedAt);
                  return (
                    <li key={label}>
                      <label className="flex items-start gap-3 text-sm leading-relaxed text-stone-800">
                        <input
                          type="checkbox"
                          className="mt-1 h-4 w-4 rounded border-stone-300"
                          checked={done}
                          disabled={disabled || !item || !onToggle}
                          aria-label={label}
                          onChange={(event) => onToggle?.(item, event.target.checked)}
                        />
                        <span className={done ? "text-stone-500 line-through" : ""}>
                          <span className="font-semibold">{check.kind}.</span> {check.text}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}
