import { useEffect, useState } from "react";
import FormField from "../components/FormField.jsx";
import { JOB_CHECKLIST, normalizeJobChecklist } from "../lib/jobChecklist.js";

const STORAGE_KEY = "emat.opsLead.jobChecklist";

function loadState() {
  try {
    return normalizeJobChecklist(JSON.parse(localStorage.getItem(STORAGE_KEY) || "null"));
  } catch {
    return normalizeJobChecklist(null);
  }
}

export default function JobChecklistPanel() {
  const [state, setState] = useState(loadState);
  const phases = [];
  for (const item of JOB_CHECKLIST) {
    const last = phases[phases.length - 1];
    if (!last || last.name !== item.phase) phases.push({ name: item.phase, items: [item] });
    else last.items.push(item);
  }
  const open = JOB_CHECKLIST.filter((item) => !state.items[item.id]?.done).length;

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  function setDone(id, done) {
    setState((current) => ({
      ...current,
      items: { ...current.items, [id]: { ...current.items[id], done } },
    }));
  }

  function setComment(id, comment) {
    setState((current) => ({
      ...current,
      items: { ...current.items, [id]: { ...current.items[id], comment } },
    }));
  }

  function setPhaseComment(phase, comment) {
    setState((current) => ({
      ...current,
      phases: { ...current.phases, [phase]: comment },
    }));
  }

  return (
    <div className="grid gap-4">
      <p className="text-sm text-stone-600">
        Gov Ops Lead Checklist. Check an item when it is addressed. Leave a comment on any row, and on each phase. {open} still open.
      </p>
      {phases.map((phase) => (
        <section key={phase.name} className="rounded border border-stone-200 bg-white p-5 shadow-[0_2px_2px_0_rgba(0,0,0,0.1)]">
          <h3 className="text-lg font-semibold">{phase.name}</h3>
          <ul className="mt-4 divide-y divide-stone-200">
            {phase.items.map((item) => {
              const entry = state.items[item.id] || { done: false, comment: "" };
              return (
                <li key={item.id} className="grid gap-2 py-3">
                  <label className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={entry.done}
                      onChange={(event) => setDone(item.id, event.target.checked)}
                      className="mt-1 h-4 w-4 accent-[#0176d3]"
                    />
                    <span className="font-medium">{item.label}</span>
                    {item.avenue ? (
                      <span className="rounded bg-[#d8e6fe] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#0b5cab]">
                        Prejob Questionnaire
                      </span>
                    ) : entry.done ? (
                      <span className="rounded bg-[#cdefc4] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#194e31]">
                        Done
                      </span>
                    ) : (
                      <span className="rounded bg-[#f9e3b6] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#8c4b02]">
                        Open
                      </span>
                    )}
                  </label>
                  {item.avenue ? (
                    <p className="pl-7 text-sm text-stone-500">Also answered on Prejob Questionnaire: {item.avenue}</p>
                  ) : null}
                  <div className="pl-7">
                    <FormField
                      label="Comment"
                      name={`${item.id}-comment`}
                      as="textarea"
                      value={entry.comment}
                      onChange={(event) => setComment(item.id, event.target.value)}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="mt-4 border-t border-stone-200 pt-4">
            <FormField
              label={`Comments on ${phase.name}`}
              name={`${phase.name}-phase-comment`}
              as="textarea"
              value={state.phases[phase.name] || ""}
              onChange={(event) => setPhaseComment(phase.name, event.target.value)}
            />
          </div>
        </section>
      ))}
    </div>
  );
}
