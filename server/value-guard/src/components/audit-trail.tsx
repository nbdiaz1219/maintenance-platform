import type { AuditStep } from "@/lib/sheet";

export function AuditTrail({ steps }: { steps: AuditStep[] }) {
  return (
    <ol className="space-y-6" data-testid="audit">
      {steps.map((step, index) => (
        <li key={step.title} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-3">
          <div className="pt-0.5 font-mono text-sm text-muted-foreground">{index + 1}</div>
          <div>
            <h3 className="text-base font-medium">{step.title}</h3>
            <div className="mt-2 space-y-2 text-sm leading-6">
              {step.blocks.map((block, blockIndex) => {
                if (block.type === "formula") {
                  return (
                    <pre
                      key={blockIndex}
                      className="overflow-x-auto rounded-lg bg-secondary px-3 py-2 font-mono text-[13px] leading-6 whitespace-pre-wrap"
                    >
                      {block.lines.join("\n")}
                    </pre>
                  );
                }
                if (block.type === "list") {
                  return (
                    <ul key={blockIndex} className="list-disc space-y-1 pl-5">
                      {block.items.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  );
                }
                if (block.type === "ok") {
                  return (
                    <p key={blockIndex} className="text-ok">
                      {block.text}
                    </p>
                  );
                }
                if (block.type === "warn") {
                  return (
                    <p key={blockIndex} className="text-warn" role="alert">
                      {block.text}
                    </p>
                  );
                }
                return <p key={blockIndex}>{block.text}</p>;
              })}
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}
