import { describe, expect, it } from "vitest";
import {
  screeningQuestionLabel,
  type ScreeningQuestionId,
} from "@/features/jobs/screening-questions";
import { initialState, jobSchema, transition, stateSchema, type State } from "./model";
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
  function withQuestions(ids: ScreeningQuestionId[]) {
    const s = as(initialState(), "employer-brightlabs");
    const job = { ...s.jobs[0], screeningQuestionIds: ids };
    return as(transition(s, { type: "publish", job }), "candidate-anna");
  }
  it("limits the catalog selection to three unique questions", () => {
    const job = initialState().jobs[0];
    expect(job.screeningQuestionIds).toEqual([]);
    expect(
      jobSchema.safeParse({
        ...job,
        screeningQuestionIds: ["start-date", "portfolio", "notice-period", "english-level"],
      }).success,
    ).toBe(false);
    expect(
      jobSchema.safeParse({ ...job, screeningQuestionIds: ["start-date", "start-date"] }).success,
    ).toBe(false);
    expect(jobSchema.safeParse({ ...job, screeningQuestionIds: ["unknown"] }).success).toBe(false);
  });
  it("requires an answer to every question before submission", () => {
    const s = withQuestions(["start-date", "portfolio"]);
    const base = { type: "submit" as const, jobId: s.jobs[0].id, notes: "", generated: "" };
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
            { questionId: "start-date", answer: "Od zaraz" },
            { questionId: "portfolio", answer: "   " },
          ],
        },
        time,
      ),
    ).toThrow("Odpowiedz na wszystkie pytania");
    expect(() =>
      transition(
        s,
        {
          ...base,
          answer,
          consent: true,
          questionAnswers: [
            { questionId: "start-date", answer: "Od zaraz" },
            { questionId: "portfolio", answer: "https://example.com" },
            { questionId: "notice-period", answer: "1 miesiąc" },
          ],
        },
        time,
      ),
    ).toThrow("spoza tej oferty");
  });
  it("stores a snapshot of questions and answers that survives later job edits", () => {
    let s = withQuestions(["portfolio", "start-date"]);
    s = transition(
      s,
      {
        type: "submit",
        jobId: s.jobs[0].id,
        notes: "",
        generated: "",
        answer,
        consent: true,
        questionAnswers: [
          { questionId: "start-date", answer: "  Od 1 lutego  " },
          { questionId: "portfolio", answer: "https://example.com/anna" },
        ],
      },
      time,
      "application-anna",
    );
    const app = s.applications.at(-1)!;
    expect(app.questionAnswers).toEqual([
      {
        questionId: "portfolio",
        question: screeningQuestionLabel("portfolio"),
        answer: "https://example.com/anna",
      },
      {
        questionId: "start-date",
        question: screeningQuestionLabel("start-date"),
        answer: "Od 1 lutego",
      },
    ]);
    const employer = as(s, "employer-brightlabs");
    const edited = transition(employer, {
      type: "publish",
      job: { ...employer.jobs[0], screeningQuestionIds: [] },
    });
    expect(edited.applications.at(-1)?.questionAnswers).toEqual(app.questionAnswers);
  });
  it("keeps draft answers and parses older saved state without the new fields", () => {
    const s = transition(withQuestions(["start-date"]), {
      type: "draft",
      jobId: initialState().jobs[0].id,
      notes: "",
      generated: "",
      answer: "Draft",
      questionAnswers: [{ questionId: "start-date", answer: "Za miesiąc" }],
    });
    expect(s.drafts[0].questionAnswers).toEqual([
      { questionId: "start-date", answer: "Za miesiąc" },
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
  });
});
