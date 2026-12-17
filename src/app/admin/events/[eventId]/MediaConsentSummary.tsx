import { Card } from "@/components/ui/Field";
import { CheckCircle2, XCircle, Clock } from "lucide-react";

interface ChildRow {
  id: string;
  full_name: string;
  class_name: string | null;
}

/**
 * Per-child status for a photo publication consent: who approved, who did not,
 * and who has not answered yet (every active child without a submission).
 */
export function MediaConsentSummary({
  mediaOutlets,
  roster,
  answers,
}: {
  mediaOutlets: string | null;
  roster: ChildRow[];
  /** child_id -> true (approved) / false (not approved) */
  answers: Map<string, boolean>;
}) {
  const approved = roster.filter((c) => answers.get(c.id) === true);
  const declined = roster.filter((c) => answers.get(c.id) === false);
  const pending = roster.filter((c) => !answers.has(c.id));

  const groups = [
    { title: "מאשרים פרסום", rows: approved, Icon: CheckCircle2, tone: "text-pine", box: "border-pine/40 bg-sage-light/60" },
    { title: "לא מאשרים פרסום", rows: declined, Icon: XCircle, tone: "text-clay", box: "border-clay/40 bg-clay/5" },
    { title: "עוד לא ענו", rows: pending, Icon: Clock, tone: "text-amber-dark", box: "border-amber/40 bg-amber/5" },
  ];

  return (
    <Card className="p-5 flex flex-col gap-4">
      <div>
        <h3 className="font-medium text-pine">מי מאשר פרסום תמונות</h3>
        {mediaOutlets?.trim() && (
          <p className="text-sm text-pine-dark/70 mt-1 whitespace-pre-line">
            <span className="font-medium">מדיה: </span>
            {mediaOutlets}
          </p>
        )}
      </div>

      <div className="grid grid-cols-3 gap-3 text-center">
        {groups.map(({ title, rows, Icon, tone, box }) => (
          <div key={title} className={`rounded-xl border p-3 ${box}`}>
            <Icon className={`h-5 w-5 mx-auto ${tone}`} />
            <div className={`text-2xl font-medium mt-1 ${tone}`}>{rows.length}</div>
            <div className="text-xs text-pine-dark/70">{title}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {groups.map(({ title, rows, Icon, tone }) => (
          <div key={title}>
            <h4 className={`flex items-center gap-1.5 text-sm font-medium mb-2 ${tone}`}>
              <Icon className="h-4 w-4" />
              {title} ({rows.length})
            </h4>
            {rows.length === 0 ? (
              <p className="text-sm text-pine-dark/40">אין</p>
            ) : (
              <ul className="text-sm text-pine-dark/85 flex flex-col gap-1">
                {rows.map((c) => (
                  <li key={c.id}>
                    {c.full_name}
                    {c.class_name && <span className="text-pine-dark/50"> · {c.class_name}</span>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
    </Card>
  );
}
