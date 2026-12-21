import { describe, expect, it } from "vitest";
import {
  screeningQuestionText,
  type ScreeningQuestionId,
} from "@/features/jobs/screening-questions";
import {
  initialState,
  jobSchema,
  screeningQuestionsLocked,
  transition,
  stateSchema,
  type State,
} from "./model";
const time = "2026-11-03T10:00:00.000Z";
function as(state: State, id: string) {
  return transition(state, { type: "select_person", id });
}
function submitted() {
  const s = as(initialState(), "candidate-anna");
  return transition(
    s,
    {
      type: "submit",
      jobId: s.jobs[0].id,
      notes: "Original notes",
      generated: "Generated copy",
      answer: "Approved application with sufficient context.",
      consent: true,
    },
    time,
    "application-anna",
  );
}
describe("coherent browser scenario", () => {
  it("requires approval and prevents duplicate applications", () => {
    const s = as(initialState(), "candidate-anna");
    const input = {
      type: "submit" as const,
      jobId: s.jobs[0].id,
      notes: "",
      generated: "",
      answer: "Approved application with sufficient context.",
      consent: false,
    };
    expect(() => transition(s, input, time)).toThrow("Zatwierdź");
    expect(() => transition(submitted(), { ...input, consent: true }, time)).toThrow("już wysłana");
    expect(s.applications).toHaveLength(1);
  });
  it("preserves approved sources while profile and notes evolve", () => {
    const s = submitted();
    const app = s.applications.at(-1)!;
    const changed = transition(s, {
      type: "profile",
      value: {
        name: "Updated Name",
        headline: "Updated Headline",
        bio: "Changed",
        location: "Wrocław",
      },
    });
    expect(changed.applications.at(-1)).toEqual(app);
    expect(app.candidateName).toBe("Anna Kowalska");
    expect(app.sourceNotes).toBe("Original notes");
    expect(app.generatedAnswer).toBe("Generated copy");
  });
  it("supports employer review through conversation and continuation without skipping stages", () => {
    let s = as(submitted(), "employer-brightlabs");
    expect(() =>
      transition(
        s,
        { type: "stage", applicationId: "application-anna", stage: "continued", note: "" },
        time,
      ),
    ).toThrow();
    for (const stage of [
      "reviewed",
      "interview_invited",
      "first_conversation_held",
      "continued",
      "hired",
    ] as const)
      s = transition(
        s,
        { type: "stage", applicationId: "application-anna", stage, note: "Employer note" },
        time,
      );
    expect(s.applications.at(-1)?.stage).toBe("hired");
    expect(s.applications.at(-1)?.events).toHaveLength(6);
  });
  it("rejects another employer’s stage writes and another candidate’s withdrawal", () => {
    expect(() =>
      transition(
        as(submitted(), "employer-northstar"),
        { type: "stage", applicationId: "application-anna", stage: "reviewed", note: "" },
        time,
      ),
    ).toThrow();
    expect(() =>
      transition(
        as(submitted(), "candidate-marek"),
        { type: "withdraw", applicationId: "application-anna" },
        time,
      ),
    ).toThrow();
  });
  it("makes withdrawal terminal and keeps drafts and saved jobs person-specific", () => {
    let s = submitted();
    s = transition(s, { type: "withdraw", applicationId: "application-anna" }, time);
    expect(() =>
      transition(
        as(s, "employer-brightlabs"),
        { type: "stage", applicationId: "application-anna", stage: "reviewed", note: "" },
        time,
      ),
    ).toThrow();
    s = transition(s, {
      type: "draft",
      jobId: s.jobs[1].id,
      notes: "Notes",
      generated: "Output",
      answer: "Edited",
    });
    s = transition(s, { type: "toggle_saved", jobId: s.jobs[1].id });
    expect(s.drafts[0].candidateId).toBe("candidate-anna");
    expect(s.saved[0].candidateId).toBe("candidate-anna");
  });
  it("validates broken references, duplicate submissions and invalid histories on import", () => {
    const s = submitted();
    s.applications.push({ ...s.applications.at(-1)!, id: "another-id" });
    expect(stateSchema.safeParse(s).success).toBe(false);
    const broken = submitted();
    broken.applications.at(-1)!.events.push({ stage: "hired", at: time, note: "" });
    broken.applications.at(-1)!.stage = "hired";
    expect(stateSchema.safeParse(broken).success).toBe(false);
    const unknown = initialState();
    unknown.jobs[0].companyId = "missing";
    expect(stateSchema.safeParse(unknown).success).toBe(false);
  });
  it("only publishes own-company jobs and keeps submitted job snapshots unchanged", () => {
    const state = as(submitted(), "employer-brightlabs");
    const updated = { ...state.jobs[0], title: "Updated public role" };
    const result = transition(state, { type: "publish", job: updated });
    expect(result.jobs[0].title).toBe("Updated public role");
    expect(result.applications.at(-1)?.jobTitle).toBe("AI Product Manager");
    expect(() =>
      transition(as(state, "employer-northstar"), { type: "publish", job: updated }),
    ).toThrow();
    expect(() =>
      transition(state, { type: "publish", job: { ...updated, salaryMin: 500, salaryMax: 1 } }),
    ).toThrow();
  });
});
describe("screening questions", () => {
  const answer = "Approved application with sufficient context.";
  const toolsAnswer = "Figma, Miro i SQL na co dzień od trzech lat.";
  const ownAnswer = "  Samodzielnie poprowadziłam badania i wdrożenie automatyzacji.  ";
  // BrightLabs job without applications in the initial scenario (jobs[0] already has Marek's).
  const openJob = (s: State) => s.jobs.find((x) => x.slug === "ai-operations-specialist")!;
  function withQuestions(ids: ScreeningQuestionId[]) {
    const s = as(initialState(), "employer-brightlabs");
    const job = { ...openJob(s), screeningQuestionIds: ids };
    return as(transition(s, { type: "publish", job }), "candidate-anna");
  }
  it("limits the catalog selection to three unique questions and drops unknown ids", () => {
    const job = initialState().jobs[0];
    expect(job.screeningQuestionIds).toEqual([]);
    expect(
      jobSchema.safeParse({
        ...job,
        screeningQuestionIds: [
          "independent-work",
          "supporting-others",
          "tools-methods",
          "lesson-learned",
        ],
      }).success,
    ).toBe(false);
    expect(
      jobSchema.safeParse({ ...job, screeningQuestionIds: ["tools-methods", "tools-methods"] })
        .success,
    ).toBe(false);
    const earlierCatalog = jobSchema.parse({
      ...job,
      screeningQuestionIds: ["start-date", "tools-methods", "portfolio"],
    });
    expect(earlierCatalog.screeningQuestionIds).toEqual(["tools-methods"]);
  });
  it("requires a 20-character answer to every question before submission", () => {
    const s = withQuestions(["independent-work", "tools-methods"]);
    const base = { type: "submit" as const, jobId: openJob(s).id, notes: "", generated: "" };
    expect(() => transition(s, { ...base, answer, consent: true }, time)).toThrow(
      "Odpowiedz na wszystkie pytania",
    );
    expect(() =>
      transition(
        s,
        {
          ...base,
          answer,
          consent: true,
          questionAnswers: [
            { questionId: "independent-work", answer: ownAnswer },
            { questionId: "tools-methods", answer: "  Figma i SQL      " },
          ],
        },
        time,
      ),
    ).toThrow("min. 20 znaków");
    expect(() =>
      transition(
        s,
        {
          ...base,
          answer,
          consent: true,
          questionAnswers: [
            { questionId: "independent-work", answer: ownAnswer },
            { questionId: "tools-methods", answer: toolsAnswer },
            { questionId: "lesson-learned", answer: toolsAnswer },
          ],
        },
        time,
      ),
    ).toThrow("spoza tej oferty");
  });
  it("snapshots answers and freezes the question set once the job has an application", () => {
    let s = withQuestions(["tools-methods", "independent-work"]);
    expect(screeningQuestionsLocked(s, openJob(s).id)).toBe(false);
    s = transition(
      s,
      {
        type: "submit",
        jobId: openJob(s).id,
        notes: "",
        generated: "",
        answer,
        consent: true,
        questionAnswers: [
          { questionId: "independent-work", answer: ownAnswer },
          { questionId: "tools-methods", answer: toolsAnswer },
        ],
      },
      time,
      "application-anna",
    );
    const app = s.applications.at(-1)!;
    expect(app.questionAnswers).toEqual([
      {
        questionId: "tools-methods",
        question: screeningQuestionText("tools-methods"),
        answer: toolsAnswer,
      },
      {
        questionId: "independent-work",
        question: screeningQuestionText("independent-work"),
        answer: ownAnswer.trim(),
      },
    ]);
    const employer = as(s, "employer-brightlabs");
    const job = openJob(employer);
    expect(screeningQuestionsLocked(employer, job.id)).toBe(true);
    expect(() =>
      transition(employer, { type: "publish", job: { ...job, screeningQuestionIds: [] } }),
    ).toThrow("po wpłynięciu pierwszej aplikacji");
    expect(() =>
      transition(employer, {
        type: "publish",
        job: { ...job, screeningQuestionIds: ["independent-work", "tools-methods"] },
      }),
    ).toThrow("po wpłynięciu pierwszej aplikacji");
    const edited = transition(employer, {
      type: "publish",
      job: { ...job, title: "AI Operations Specialist (zaktualizowana)" },
    });
    expect(openJob(edited).screeningQuestionIds).toEqual(["tools-methods", "independent-work"]);
    expect(edited.applications.at(-1)?.questionAnswers).toEqual(app.questionAnswers);
  });
  it("keeps draft answers and parses saved state from earlier versions", () => {
    const s = transition(withQuestions(["key-requirement"]), {
      type: "draft",
      jobId: openJob(initialState()).id,
      notes: "",
      generated: "",
      answer: "Draft",
      questionAnswers: [{ questionId: "key-requirement", answer: "Szkic" }],
    });
    expect(s.drafts[0].questionAnswers).toEqual([
      { questionId: "key-requirement", answer: "Szkic" },
    ]);
    const legacy = JSON.parse(JSON.stringify(initialState()));
    delete legacy.jobs[0].screeningQuestionIds;
    delete legacy.applications[0].questionAnswers;
    legacy.drafts.push({
      candidateId: "candidate-anna",
      jobId: legacy.jobs[0].id,
      notes: "",
      generated: "",
      answer: "",
    });
    const parsed = stateSchema.parse(legacy);
    expect(parsed.jobs[0].screeningQuestionIds).toEqual([]);
    expect(parsed.applications[0].questionAnswers).toEqual([]);
    expect(parsed.drafts[0].questionAnswers).toEqual([]);
    // Saves from the first, short-answer catalog keep loading.
    const firstCatalog = JSON.parse(JSON.stringify(initialState()));
    firstCatalog.jobs[1].screeningQuestionIds = ["start-date", "portfolio"];
    firstCatalog.applications[0].questionAnswers = [
      { questionId: "start-date", question: "Kiedy możesz rozpocząć pracę?", answer: "Od zaraz" },
    ];
    firstCatalog.drafts.push({
      candidateId: "candidate-anna",
      jobId: firstCatalog.jobs[1].id,
      notes: "",
      generated: "",
      answer: "",
      questionAnswers: [
        { questionId: "portfolio", answer: "https://example.com" },
        { questionId: "tools-methods", answer: "Figma" },
      ],
    });
    const migrated = stateSchema.parse(firstCatalog);
    expect(migrated.jobs[1].screeningQuestionIds).toEqual([]);
    expect(migrated.applications[0].questionAnswers[0].answer).toBe("Od zaraz");
    expect(migrated.drafts[0].questionAnswers).toEqual([
      { questionId: "tools-methods", answer: "Figma" },
    ]);
  });
});
