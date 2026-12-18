/** Predefined catalog of extra questions an employer can attach to a job offer. */
export const screeningQuestions = [
  { id: "start-date", label: "Kiedy możesz rozpocząć pracę?" },
  { id: "portfolio", label: "Podaj link do portfolio, GitHuba lub próbek pracy." },
  { id: "salary-expectations", label: "Jakie są Twoje oczekiwania finansowe?" },
  { id: "ai-project", label: "Opisz projekt z AI, z którego jesteś najbardziej dumny/a." },
  { id: "work-permit", label: "Czy masz prawo do pracy w Polsce?" },
  { id: "work-mode", label: "Jaki tryb pracy (zdalny, hybrydowy, stacjonarny) Ci odpowiada?" },
  { id: "english-level", label: "Jak oceniasz swój poziom języka angielskiego?" },
  { id: "notice-period", label: "Jaki masz okres wypowiedzenia?" },
] as const;

export type ScreeningQuestionId = (typeof screeningQuestions)[number]["id"];
export const screeningQuestionIds = screeningQuestions.map((q) => q.id) as [
  ScreeningQuestionId,
  ...ScreeningQuestionId[],
];
export const MAX_SCREENING_QUESTIONS = 3;
export const MAX_SCREENING_ANSWER_LENGTH = 1000;

export function screeningQuestionLabel(id: ScreeningQuestionId): string {
  return screeningQuestions.find((q) => q.id === id)!.label;
}
