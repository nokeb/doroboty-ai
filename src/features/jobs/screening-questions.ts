/**
 * Predefined catalog of fit questions an employer can attach to a job offer.
 * They complement the general "Dlaczego pasujesz do tej roli?" answer with
 * evidence about the candidate's experience in the context of this offer.
 * `title` is shown to the recruiter in the picker; `question` is asked to the candidate.
 */
export const screeningQuestions = [
  {
    id: "independent-work",
    title: "Samodzielne zadania i efekty",
    question:
      "Opisz konkretne zadania związane z tą ofertą, które wykonywałeś/aś samodzielnie. Jakie efekty osiągnąłeś/aś?",
  },
  {
    id: "supporting-others",
    title: "Wspieranie innych",
    question:
      "Opisz zadania związane z tą ofertą, w których wspierałeś/aś innych. Jaki był zakres Twojego wsparcia, a co było już poza nim?",
  },
  {
    id: "tools-methods",
    title: "Narzędzia i metody",
    question:
      "Z jakich narzędzi, technologii lub metod korzystałeś/aś przy zadaniach podobnych do tych z oferty? Jak długo i w jakim zakresie?",
  },
  {
    id: "hardest-problem",
    title: "Najtrudniejszy problem",
    question:
      "Opisz najtrudniejszy problem z obszaru tej roli, przy którego rozwiązaniu pracowałeś/aś. Które decyzje należały do Ciebie i czym się kierowałeś/aś?",
  },
  {
    id: "key-requirement",
    title: "Kluczowe wymaganie",
    question:
      "Wybierz jedno kluczowe wymaganie z oferty i pokaż na konkretnym przykładzie, jak je spełniasz.",
  },
  {
    id: "requirement-gaps",
    title: "Braki wobec wymagań",
    question: "Których wymagań z oferty jeszcze nie spełniasz w pełni? Jak planujesz je uzupełnić?",
  },
  {
    id: "lesson-learned",
    title: "Lekcja z niepowodzenia",
    question:
      "Opisz sytuację przy podobnych zadaniach, która nie poszła zgodnie z planem. Co zrobiłeś/aś i czego się nauczyłeś/aś?",
  },
] as const;

export type ScreeningQuestionId = (typeof screeningQuestions)[number]["id"];
export const screeningQuestionIds = screeningQuestions.map((q) => q.id) as [
  ScreeningQuestionId,
  ...ScreeningQuestionId[],
];
export const MAX_SCREENING_QUESTIONS = 3;
export const MIN_SCREENING_ANSWER_LENGTH = 20;
export const MAX_SCREENING_ANSWER_LENGTH = 1000;

export function isScreeningQuestionId(value: unknown): value is ScreeningQuestionId {
  return screeningQuestionIds.includes(value as ScreeningQuestionId);
}
function entry(id: ScreeningQuestionId) {
  return screeningQuestions.find((q) => q.id === id)!;
}
export function screeningQuestionTitle(id: ScreeningQuestionId): string {
  return entry(id).title;
}
export function screeningQuestionText(id: ScreeningQuestionId): string {
  return entry(id).question;
}
