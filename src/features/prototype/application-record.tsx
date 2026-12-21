import type { ReactNode, Ref } from "react";
import { BackLink } from "@/components/back-link";
import { ProcessTimeline } from "@/components/process-timeline";
import { RecordSheet } from "@/components/record-sheet";
import { isScreeningQuestionId, screeningQuestionTitle } from "@/features/jobs/screening-questions";
import { CvAttachment } from "./cv-attachment";
import { FitQuestionsBlock } from "./fit-questions";
import { MatchScore } from "./match-score";
import { stageLabels, type Application, type Stage } from "./model";

type RecordEvent = { stage: Stage; at: string; note?: string };
/** Catalog questions get their short title; older snapshots show the stored text only. */
const catalogTitle = (questionId: string) =>
  isScreeningQuestionId(questionId) ? screeningQuestionTitle(questionId) : null;
const dateFormat = new Intl.DateTimeFormat("pl-PL", {
  dateStyle: "medium",
  timeStyle: "short",
});

/** Role controllers authorize the record and project the history before rendering. */
export function ApplicationRecord({
  application,
  companyName,
  audience,
  history,
  statusRef,
  children,
  footer,
}: {
  application: Pick<
    Application,
    | "candidateId"
    | "candidateName"
    | "jobTitle"
    | "stage"
    | "answer"
    | "questionAnswers"
    | "cv"
    | "score"
    | "summary"
  >;
  companyName: string;
  audience: "candidate" | "employer";
  history: RecordEvent[];
  statusRef?: Ref<HTMLSpanElement>;
  children?: ReactNode;
  footer?: ReactNode;
}) {
  const candidate = audience === "candidate";
  const title = candidate ? application.jobTitle : application.candidateName;
  const context = candidate ? application.candidateName : application.jobTitle;
  const submitted = history[0];
  return (
    <article className="recruiting-record">
      <header className="recruiting-header">
        <nav aria-label="Ścieżka nawigacji" className="record-breadcrumb">
          <BackLink to={candidate ? "/app/aplikacje" : "/app/kandydaci"}>
            {candidate ? "Moje aplikacje" : "Kandydaci"}
          </BackLink>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{title}</span>
        </nav>
        <h1>{title}</h1>
        <div className="record-meta">
          <span>
            {context} · {companyName}
          </span>
          <span className="record-stage" tabIndex={-1} ref={statusRef}>
            {stageLabels[application.stage]}
          </span>
          <MatchScore score={application.score} />
          {submitted && (
            <span>
              Złożona:{" "}
              <time dateTime={submitted.at}>{dateFormat.format(new Date(submitted.at))}</time>
            </span>
          )}
        </div>
      </header>
      <div className="recruiting-layout">
        <RecordSheet
          label={candidate ? "Twoja wysłana aplikacja" : "Materiały kandydata"}
          sections={[
            {
              value: "answer",
              label: "Odpowiedź",
              content: (
                <>
                  <h3>Przesłana aplikacja</h3>
                  <p>{application.answer}</p>
                  {application.questionAnswers.length > 0 &&
                    (candidate ? (
                      <section
                        className="record-section record-fit-section"
                        aria-labelledby="record-questions-heading"
                      >
                        <FitQuestionsBlock
                          headingId="record-questions-heading"
                          caption={`${application.questionAnswers.length} ${application.questionAnswers.length === 1 ? "pytanie" : "pytania"} od ${companyName} dopasowane do tej oferty.`}
                          badge={`Wysłano ${application.questionAnswers.length} z ${application.questionAnswers.length}`}
                          rows={application.questionAnswers.map((item) => {
                            const title = catalogTitle(item.questionId);
                            return {
                              key: item.questionId,
                              title: title ?? item.question,
                              question: title ? item.question : undefined,
                              ready: true,
                              field: <p className="fit-question-answer">{item.answer}</p>,
                            };
                          })}
                        />
                      </section>
                    ) : (
                      <section
                        className="record-section record-qa-section"
                        aria-labelledby="record-questions-heading"
                      >
                        <h3 id="record-questions-heading">Dodatkowe pytania</h3>
                        <div className="record-qa-list">
                          {application.questionAnswers.map((item, index) => {
                            const title = catalogTitle(item.questionId);
                            const titleId = `record-qa-${item.questionId}`;
                            return (
                              <article
                                key={item.questionId}
                                className="record-qa"
                                aria-labelledby={titleId}
                              >
                                <div className="record-qa-head">
                                  <span className="record-qa-number" aria-hidden="true">
                                    {String(index + 1).padStart(2, "0")}
                                  </span>
                                  <h4 id={titleId} className="record-qa-title">
                                    {title ?? item.question}
                                  </h4>
                                </div>
                                {title && <p className="record-qa-question">{item.question}</p>}
                                <p className="record-qa-answer">{item.answer}</p>
                              </article>
                            );
                          })}
                        </div>
                      </section>
                    ))}
                </>
              ),
            },
            {
              value: "cv",
              label: "CV",
              content: (
                <>
                  <h3>CV z momentu aplikowania</h3>
                  <CvAttachment
                    candidateId={application.candidateId}
                    fallbackText={application.cv}
                    layout="row"
                    preview
                  />
                </>
              ),
            },
          ]}
          footer={footer}
        >
          {children}
        </RecordSheet>
        <aside className="recruiting-margin" aria-label="Historia i podsumowanie">
          <section aria-labelledby="process-heading">
            <h2 id="process-heading">Historia procesu</h2>
            <ProcessTimeline
              items={history.map((event, index) => ({
                id: `${index}-${event.at}`,
                title: stageLabels[event.stage],
                dateTime: event.at,
                content: event.note || undefined,
              }))}
            />
          </section>
          <section className="record-summary" aria-labelledby="summary-heading">
            <h2 id="summary-heading">Podsumowanie</h2>
            <p>{application.summary}</p>
          </section>
        </aside>
      </div>
    </article>
  );
}
