"use client";

import { Label } from "@/components/ui/label";
import { QueryErrorState } from "@/components/ui/query-error-state";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useTaskQuestionnaire } from "../hooks/use-manage-interns";
import type {
  TComplexityAnswers,
  TQuestionnaire,
  TTaskComplexity,
} from "../types";
import {
  getAllowedComplexities,
  isQuestionnaireComplete,
  suggestComplexity,
} from "../utils/task-karma";

const OVERRIDE_REASON_MAX = 500;

export type TComplexityValue = {
  answers: TComplexityAnswers;
  /** Null: use the suggested level. */
  override: TTaskComplexity | null;
  overrideReason: string;
};

export const EMPTY_COMPLEXITY: TComplexityValue = {
  answers: {},
  override: null,
  overrideReason: "",
};

/** Null when valid. The questionnaire is undefined until it has loaded. */
export function getComplexityError(
  questionnaire: TQuestionnaire | undefined,
  value: TComplexityValue,
): string | null {
  if (!questionnaire) return "The complexity questions haven't loaded yet.";
  if (!isQuestionnaireComplete(questionnaire, value.answers)) {
    return "Answer all the complexity questions.";
  }
  if (value.override && !value.overrideReason.trim()) {
    return "Give a reason for changing the suggested complexity.";
  }
  return null;
}

/** The questions, the live suggestion, and the Lead's change to it. */
export function ComplexityQuestionnaire({
  value,
  onChange,
  disabled,
}: {
  value: TComplexityValue;
  onChange: (value: TComplexityValue) => void;
  disabled?: boolean;
}) {
  const {
    data: questionnaire,
    isError,
    error,
    refetch,
  } = useTaskQuestionnaire();

  if (isError && !questionnaire) {
    return (
      <QueryErrorState
        title="Could not load the complexity questions."
        error={error}
        onRetry={() => refetch()}
      />
    );
  }
  if (!questionnaire) {
    return (
      <div className="flex justify-center py-8">
        <Spinner className="w-6 h-6 text-primary" />
      </div>
    );
  }

  const suggestion = suggestComplexity(questionnaire, value.answers);
  const allowed = getAllowedComplexities(questionnaire, value.answers);

  const handleAnswer = (key: string, points: number) => {
    const answers = { ...value.answers, [key]: points };
    const next = suggestComplexity(questionnaire, answers);
    // Drop a choice the new answers no longer allow, or now suggest themselves.
    const keepsOverride =
      value.override !== null &&
      value.override !== next?.complexity &&
      getAllowedComplexities(questionnaire, answers).includes(value.override);
    onChange({
      answers,
      override: keepsOverride ? value.override : null,
      overrideReason: keepsOverride ? value.overrideReason : "",
    });
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {questionnaire.questions.map((question) => (
          <div key={question.key} className="space-y-1.5 min-w-0">
            <Label
              htmlFor={`complexity-${question.key}`}
              className="text-xs font-medium text-muted-foreground"
            >
              {question.question}
            </Label>
            <Select
              value={value.answers[question.key]?.toString() ?? ""}
              onValueChange={(v) => handleAnswer(question.key, Number(v))}
              disabled={disabled}
            >
              <SelectTrigger
                id={`complexity-${question.key}`}
                className="w-full min-w-0 h-10 bg-background/50 border-border/50 font-medium text-xs rounded-xl"
              >
                <SelectValue placeholder="Choose an answer" />
              </SelectTrigger>
              <SelectContent position="popper" className="rounded-xl">
                {question.options.map((option) => (
                  <SelectItem
                    key={option.points}
                    value={String(option.points)}
                    className="text-xs"
                  >
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ))}
      </div>

      {suggestion ? (
        <div className="space-y-3 rounded-xl border border-brand-blue/20 bg-brand-blue/5 p-4">
          <p className="text-sm font-semibold text-foreground">
            Suggested: {suggestion.complexity}{" "}
            <span className="text-xs font-medium text-muted-foreground">
              (score {suggestion.score} of {questionnaire.max_score})
            </span>
          </p>
          <div className="space-y-1.5">
            <Label
              htmlFor="complexity-level"
              className="text-xs font-medium text-muted-foreground"
            >
              Complexity
            </Label>
            <Select
              value={value.override ?? suggestion.complexity}
              onValueChange={(v) => {
                // Radix sends "" when the current level leaves the list.
                if (!v) return;
                const level = v as TTaskComplexity;
                const isSuggested = level === suggestion.complexity;
                onChange({
                  ...value,
                  override: isSuggested ? null : level,
                  overrideReason: isSuggested ? "" : value.overrideReason,
                });
              }}
              disabled={disabled}
            >
              <SelectTrigger
                id="complexity-level"
                className="w-full h-10 bg-background/50 border-border/50 font-bold text-xs rounded-xl"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper" className="rounded-xl">
                {allowed.map((level) => (
                  <SelectItem key={level} value={level} className="text-xs">
                    {level}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {value.override && (
            <div className="space-y-1.5">
              <Label
                htmlFor="complexity-reason"
                className="text-xs font-medium text-muted-foreground"
              >
                Why not {suggestion.complexity}?{" "}
                <span className="text-destructive">*</span>
              </Label>
              <Textarea
                id="complexity-reason"
                value={value.overrideReason}
                maxLength={OVERRIDE_REASON_MAX}
                onChange={(e) =>
                  onChange({ ...value, overrideReason: e.target.value })
                }
                disabled={disabled}
                className="min-h-[70px] text-sm resize-none"
              />
            </div>
          )}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          Answer every question to see the suggested complexity.
        </p>
      )}
    </div>
  );
}

/** Read-only answers, for the Appraiser. */
export function ComplexityAnswers({
  answers,
}: {
  answers: TComplexityAnswers;
}) {
  const { data: questionnaire } = useTaskQuestionnaire();
  if (!questionnaire) return null;
  return (
    <dl className="space-y-2 text-xs">
      {questionnaire.questions.map(({ key, question, options }) => (
        <div key={key}>
          <dt className="text-muted-foreground">{question}</dt>
          <dd className="font-semibold text-foreground">
            {options.find((o) => o.points === answers[key])?.label ?? "—"}
          </dd>
        </div>
      ))}
    </dl>
  );
}
