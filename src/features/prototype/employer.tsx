import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { FormSelect } from "@/components/ui/form-select";
import {
  categoryLabels,
  functionLabels,
  remoteLabels,
  seniorityLabels,
  contractLabels,
} from "@/features/jobs/presentation";
import {
  MAX_SCREENING_QUESTIONS,
  screeningQuestions,
  type ScreeningQuestionId,
} from "@/features/jobs/screening-questions";
import { currentPerson, jobSchema, screeningQuestionsLocked } from "./model";
import { usePrototype } from "./store";
import { Field } from "./workspace";
import { Empty, NotFound, PageTitle } from "./shell";

export function EmployerJobs() {
  const { state } = usePrototype();
  const person = currentPerson(state)!;
  const jobs = state.jobs.filter((x) => x.companyId === person.companyId);
  return (
    <>
      <PageTitle
        action={
          <Link to="/app/oferty/nowa" className={buttonVariants()}>
            Dodaj ofertę
          </Link>
        }
      >
        Moje oferty
      </PageTitle>
      <div className="space-y-4">
        {jobs.length ? (
          jobs.map((job) => (
            <article key={job.id} className="prototype-panel">
              <div className="flex flex-wrap justify-between gap-4">
                <div>
                  <Link
                    className="text-xl font-semibold text-[var(--gui-link)]"
                    to={`/app/oferty/${job.id}`}
                  >
                    {job.title}
                  </Link>
                  <p className="mt-3 text-muted-foreground">
                    {state.applications.filter((x) => x.jobId === job.id).length} aplikacji ·{" "}
                    {job.publicationStatus === "published" ? "Opublikowana" : "Szkic"}
                  </p>
                </div>
                <Link
                  to={`/oferty/${job.slug}`}
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  Zobacz ofertę
                </Link>
              </div>
            </article>
          ))
        ) : (
          <Empty>Nie masz jeszcze ofert. Dodaj pierwszą ofertę.</Empty>
        )}
      </div>
    </>
  );
}
export function EmployerJobEditor() {
  const { id } = useParams();
  const { state, run } = usePrototype();
  const person = currentPerson(state)!;
  const navigate = useNavigate();
  const existing = state.jobs.find((x) => x.id === id && x.companyId === person.companyId);
  const [title, setTitle] = useState(existing?.title ?? "");
  const [summary, setSummary] = useState(existing?.summary ?? "");
  const [description, setDescription] = useState(existing?.description ?? "");
  const [source, setSource] = useState(existing?.sourceBrief ?? "");
  const [generated, setGenerated] = useState(existing?.generatedDescription ?? "");
  const [selectedQuestions, setSelectedQuestions] = useState<ScreeningQuestionId[]>(
    existing?.screeningQuestionIds ?? [],
  );
  const [approved, setApproved] = useState(false);
  const [error, setError] = useState("");
  if (id !== "nowa" && !existing) return <NotFound />;
  const questionsLocked = existing ? screeningQuestionsLocked(state, existing.id) : false;
  const questionLimitReached = selectedQuestions.length >= MAX_SCREENING_QUESTIONS;
  function toggleQuestion(questionId: ScreeningQuestionId, checked: boolean) {
    setSelectedQuestions((current) =>
      checked
        ? current.includes(questionId) || current.length >= MAX_SCREENING_QUESTIONS
          ? current
          : [...current, questionId]
        : current.filter((x) => x !== questionId),
    );
    setApproved(false);
  }
  function publish(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    if (!approved) {
      setError("Zatwierdź opis przed publikacją.");
      return;
    }
    const data = new FormData(e.currentTarget);
    const newId = existing?.id ?? crypto.randomUUID();
    const parsed = jobSchema.safeParse({
      id: newId,
      slug: existing?.slug ?? `oferta-${newId}`,
      companyId: person.companyId,
      title,
      summary,
      description,
      sourceBrief: source,
      generatedDescription: generated,
      screeningQuestionIds: selectedQuestions,
      category: data.get("category"),
      function: data.get("function"),
      remoteStatus: data.get("remoteStatus"),
      locations: [String(data.get("location")).trim()],
      seniority: data.get("seniority"),
      contract: data.get("contract"),
      salaryMin: data.get("salaryMin") ? Number(data.get("salaryMin")) : undefined,
      salaryMax: data.get("salaryMax") ? Number(data.get("salaryMax")) : undefined,
      salaryCurrency: existing?.salaryCurrency ?? "PLN",
      salaryPeriod: existing?.salaryPeriod ?? "month",
      salaryKind: existing?.salaryKind ?? "gross",
      coordinates: (
        {
          warszawa: { latitude: 52.2297, longitude: 21.0122 },
          kraków: { latitude: 50.0647, longitude: 19.945 },
          wrocław: { latitude: 51.1079, longitude: 17.0385 },
          gdańsk: { latitude: 54.352, longitude: 18.6466 },
          poznań: { latitude: 52.4064, longitude: 16.9252 },
        } as Record<string, { latitude: number; longitude: number }>
      )[String(data.get("location")).trim().toLocaleLowerCase("pl")],
      publicationStatus: "published",
      publishedAt: existing?.publishedAt ?? new Date().toISOString(),
      expiryAt: existing?.expiryAt ?? "2099-12-31T23:59:59.000Z",
      verificationStatus: "employer_verified",
    });
    if (
      !parsed.success ||
      (parsed.data.salaryMin !== undefined &&
        parsed.data.salaryMax !== undefined &&
        parsed.data.salaryMin > parsed.data.salaryMax)
    ) {
      setError(
        "Sprawdź formularz: tytuł, lokalizacja, podsumowanie (min. 10 znaków), opis (min. 30 znaków) i widełki wynagrodzenia.",
      );
      return;
    }
    if (run({ type: "publish", job: parsed.data })) navigate("/app/oferty");
  }
  return (
    <>
      <PageTitle>{existing ? "Edytuj ofertę" : "Nowa oferta"}</PageTitle>
      <form className="prototype-form" onSubmit={publish}>
        <Field label="Nazwa stanowiska">
          <Input
            required
            maxLength={200}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setApproved(false);
            }}
          />
        </Field>
        <Field label="Brief — kogo szukasz i do jakiego zadania?">
          <Textarea
            maxLength={12000}
            value={source}
            onChange={(e) => {
              setSource(e.target.value);
              setGenerated("");
              setApproved(false);
            }}
          />
        </Field>
        <div>
          <Button
            type="button"
            variant="outline"
            disabled={source.trim().length < 20 || title.trim().length < 3}
            onClick={() => {
              setGenerated(
                `${title}\n\nO roli\n${source.trim().slice(0, 10000)}\n\nJak pracujemy\nŁączymy potrzeby użytkowników, odpowiedzialne wykorzystanie AI i mierzalne efekty.\n\nProces rekrutacji\nPrześlij aplikację i opowiedz o projekcie, w którym Twoje decyzje wpłynęły na wynik.`,
              );
              setApproved(false);
            }}
          >
            Przygotuj opis z AI
          </Button>
        </div>
        {generated && (
          <section className="prototype-panel">
            <h2 className="mb-4">Propozycja opisu</h2>
            <p className="whitespace-pre-wrap">{generated}</p>
            <Button
              type="button"
              variant="outline"
              className="mt-5"
              onClick={() => {
                setDescription(generated);
                if (!summary) setSummary(source.slice(0, 180));
                setApproved(false);
              }}
            >
              Użyj propozycji
            </Button>
          </section>
        )}
        <Field label="Krótkie podsumowanie">
          <Textarea
            required
            minLength={10}
            maxLength={12000}
            value={summary}
            onChange={(e) => {
              setSummary(e.target.value);
              setApproved(false);
            }}
          />
        </Field>
        <Field label="Opis oferty">
          <Textarea
            required
            minLength={30}
            maxLength={12000}
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              setApproved(false);
            }}
          />
        </Field>
        <fieldset className="screening-picker" aria-describedby="screening-picker-help">
          <legend>Dodatkowe pytania do kandydatów</legend>
          {questionsLocked ? (
            <>
              <p id="screening-picker-help" className="screening-picker-help">
                {selectedQuestions.length
                  ? "Na tę ofertę wpłynęły już aplikacje, więc pytań nie można zmienić. Dzięki temu wszyscy kandydaci odpowiadają na ten sam zestaw."
                  : "Na tę ofertę wpłynęły już aplikacje bez dodatkowych pytań, więc nie można ich teraz dodać. Dzięki temu wszyscy kandydaci odpowiadają na ten sam zestaw."}
              </p>
              {selectedQuestions.length > 0 && (
                <ul className="screening-picker-list screening-picker-locked">
                  {selectedQuestions.map((questionId) => {
                    const question = screeningQuestions.find((x) => x.id === questionId)!;
                    return (
                      <li key={questionId} className="screening-option-text">
                        <span className="screening-option-title">{question.title}</span>
                        <span className="screening-option-question">{question.question}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          ) : (
            <>
              <p id="screening-picker-help" className="screening-picker-help">
                Opcjonalnie wybierz do {MAX_SCREENING_QUESTIONS} pytań, które pomogą sprawdzić
                dopasowanie kandydata do tej oferty. Kandydat odpowie na nie przed wysłaniem
                aplikacji.
              </p>
              <ul className="screening-picker-list">
                {screeningQuestions.map((question) => {
                  const checked = selectedQuestions.includes(question.id);
                  const unavailable = !checked && questionLimitReached;
                  return (
                    <li key={question.id}>
                      <label className="screening-option" data-disabled={unavailable || undefined}>
                        <Checkbox
                          checked={checked}
                          disabled={unavailable}
                          onCheckedChange={(value) => toggleQuestion(question.id, value)}
                          aria-label={question.title}
                          aria-describedby={`screening-option-${question.id}`}
                        />
                        <span className="screening-option-text">
                          <span className="screening-option-title">{question.title}</span>
                          <span
                            id={`screening-option-${question.id}`}
                            className="screening-option-question"
                          >
                            {question.question}
                          </span>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
              <p className="screening-picker-count" aria-live="polite">
                Wybrano: {selectedQuestions.length} z {MAX_SCREENING_QUESTIONS}
                {questionLimitReached && ". Odznacz pytanie, aby wybrać inne."}
              </p>
            </>
          )}
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          {(
            [
              ["category", "Kategoria", categoryLabels, existing?.category ?? "build"],
              ["function", "Funkcja", functionLabels, existing?.function ?? "engineering"],
              ["remoteStatus", "Tryb pracy", remoteLabels, existing?.remoteStatus ?? "hybrid"],
              ["seniority", "Poziom", seniorityLabels, existing?.seniority ?? "mid"],
              ["contract", "Umowa", contractLabels, existing?.contract ?? "employment"],
            ] as const
          ).map(([name, label, values, value]) => (
            <Field key={name} label={label}>
              <FormSelect
                name={name}
                ariaLabel={label}
                defaultValue={value}
                options={Object.entries(values).map(([value, label]) => ({ value, label }))}
              />
            </Field>
          ))}
          <Field label="Lokalizacja">
            <Input
              name="location"
              required
              maxLength={200}
              defaultValue={existing?.locations.join(" / ") ?? "Warszawa"}
            />
          </Field>
          <Field label="Wynagrodzenie od (PLN brutto / mies.)">
            <Input name="salaryMin" type="number" min="0" defaultValue={existing?.salaryMin} />
          </Field>
          <Field label="Wynagrodzenie do (PLN brutto / mies.)">
            <Input name="salaryMax" type="number" min="0" defaultValue={existing?.salaryMax} />
          </Field>
        </div>
        <label className="flex items-start gap-3">
          <Checkbox
            checked={approved}
            onCheckedChange={setApproved}
            aria-label="Zatwierdzam treść oferty"
          />
          <span>Zatwierdzam treść oferty do publikacji.</span>
        </label>
        {error && (
          <p role="alert" className="error-message">
            {error}
          </p>
        )}
        <Button type="submit" disabled={!approved}>
          Opublikuj ofertę
        </Button>
      </form>
    </>
  );
}
export function CompanyEditor() {
  const { state, run } = usePrototype();
  const person = currentPerson(state)!;
  const company = state.companies.find((x) => x.id === person.companyId)!;
  const [message, setMessage] = useState("");
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    if (
      run({
        type: "company",
        name: String(data.get("name")),
        description: String(data.get("description")),
      })
    )
      setMessage("Dane firmy zostały zapisane.");
  }
  return (
    <>
      <PageTitle>Twoja organizacja</PageTitle>
      <form className="prototype-panel prototype-form" onSubmit={save}>
        <Field label="Nazwa firmy">
          <Input name="name" required maxLength={200} defaultValue={company.name} />
        </Field>
        <Field label="Opis firmy">
          <Textarea name="description" maxLength={12000} defaultValue={company.description} />
        </Field>
        <Button type="submit">Zapisz dane firmy</Button>
        {message && <p role="status">{message}</p>}
        <Link className="text-[var(--gui-link)]" to={`/firmy/${company.slug}`}>
          Zobacz profil firmy
        </Link>
      </form>
    </>
  );
}
