import { CASE_A_STEPS } from "../lib/caseASteps.js";

export default function CaseAGuide() {
  return (
    <ol className="space-y-4">
      {CASE_A_STEPS.map((step) => (
        <li key={step.n} className="overflow-hidden rounded-md border border-stone-200 bg-white">
          <div className="grid md:grid-cols-[220px_minmax(0,1fr)]">
            <img src={step.image} alt={step.alt} className="h-52 w-full object-cover bg-stone-100 md:h-full" />
            <div className="p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">Step {step.n}</p>
              <ul className="mt-2 space-y-2">
                {step.checks.map((check) => (
                  <li key={check.text} className="text-sm leading-relaxed text-stone-800">
                    <span className="font-semibold">{check.kind}.</span> {check.text}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}
