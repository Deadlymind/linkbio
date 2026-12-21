import { cn } from "@/lib/utils";
import { DemoFrame } from "./demo-frame";
import { demoHtml } from "./demo-html";

export function PhoneDemo({ example, className, label }: { example: string; className?: string; label: string }) {
  const initial = demoHtml(example);
  if (!initial) return null;
  return (
    <div className={cn("w-[250px] shrink-0 rounded-[2.2rem] bg-neutral-900 p-2 shadow-2xl ring-1 ring-black/10", className)} inert>
      <div dir="ltr" className="h-[500px] overflow-hidden rounded-[1.7rem] bg-white">
        <DemoFrame label={label} example={example} initial={initial} />
      </div>
    </div>
  );
}
