import type { ReactNode } from "react";
import { CheckCircle2 } from "lucide-react";

export type FitQuestionRow = {
  key: string;
  title: string;
  /** Full question text shown under the title; omitted for stored questions outside the catalog. */
  question?: string;
  ready: boolean;
  /** Id of the form control the title labels; read-only rows render plain text instead. */
  labelFor?: string;
  field: ReactNode;
  help?: ReactNode;
};

/** Highlighted "Opowiedz o sobie więcej" block shared by the apply form and the candidate's record. */
export function FitQuestionsBlock({
  headingId,
  caption,
  badge,
  rows,
}: {
  headingId: string;
  caption: ReactNode;
  badge: string;
  rows: FitQuestionRow[];
}) {
  return (
    <div className="fit-questions">
      <header className="fit-questions-header">
        <div>
          <h3 id={headingId}>Opowiedz o sobie więcej</h3>
          <p>{caption}</p>
        </div>
        <span className="fit-questions-progress" aria-live="polite">
          {badge}
        </span>
      </header>
      {rows.map((row, index) => {
        const heading = (
          <>
            <span className="fit-question-title">
              {row.title}
              {row.ready && (
                <>
                  <CheckCircle2 aria-hidden="true" />
                  <span className="sr-only"> (gotowe)</span>
                </>
              )}
            </span>
            {row.question && <span className="fit-question-text">{row.question}</span>}
          </>
        );
        return (
          <div key={row.key} className="fit-question">
            <span className="fit-question-number" aria-hidden="true">
              {String(index + 1).padStart(2, "0")}
            </span>
            <div className="fit-question-body">
              {row.labelFor ? (
                <label htmlFor={row.labelFor} className="fit-question-label">
                  {heading}
                </label>
              ) : (
                <div className="fit-question-label">{heading}</div>
              )}
              {row.field}
              {row.help}
            </div>
          </div>
        );
      })}
    </div>
  );
}
