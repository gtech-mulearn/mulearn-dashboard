"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { type FieldPath, useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Form } from "@/components/ui/form";
import { useNavigationGuard } from "@/hooks/use-navigation-guard";
import {
  useCreateSubmission,
  useSubmitSubmission,
  useUpdateSubmission,
} from "../hooks";
import { getFieldErrors } from "../lib/field-errors";
import { FIELD_LABELS } from "../lib/labels";
import { toFormValues, toPayload } from "../lib/submission-form";
import {
  type Submission,
  type SubmissionFormValues,
  type SubmissionType,
  submissionFormSchema,
} from "../schemas";
import { TextField } from "./form-fields";
import { MembersField } from "./members-field";
import { LEAD_BASE } from "./submissions-view";
import { CvpFields, IpFields, LcFields, MumentFields } from "./type-fields";

interface SubmissionFormProps {
  type: SubmissionType;
  /** Set when editing; a new submission has none until its first save. */
  submission?: Submission;
}

export function SubmissionForm({ type, submission }: SubmissionFormProps) {
  const router = useRouter();
  const create = useCreateSubmission();
  const update = useUpdateSubmission(submission?.id ?? "");
  const submit = useSubmitSubmission(submission?.id ?? "");
  const isPending = create.isPending || update.isPending || submit.isPending;

  const form = useForm<SubmissionFormValues>({
    resolver: zodResolver(submissionFormSchema(type)),
    defaultValues: toFormValues(submission),
  });
  useNavigationGuard(form.formState.isDirty && !isPending);

  // The hooks toast the failure; this marks the fields it names.
  const markFields = (error: unknown) => {
    for (const { path, message } of getFieldErrors(error)) {
      form.setError(path as FieldPath<SubmissionFormValues>, {
        type: "server",
        message,
      });
    }
  };

  const saveDraft = form.handleSubmit(async (values) => {
    const payload = toPayload(type, values);
    try {
      if (submission) {
        form.reset(toFormValues(await update.mutateAsync({ payload })));
      } else {
        const created = await create.mutateAsync({ type, payload });
        router.replace(`${LEAD_BASE}/${created.id}/edit`);
      }
    } catch (error) {
      markFields(error);
    }
  });

  const saveAndSubmit = form.handleSubmit(async (values) => {
    if (!submission) return;
    try {
      const payload = toPayload(type, values);
      const saved = await update.mutateAsync({ payload, silent: true });
      form.reset(toFormValues(saved));
      await submit.mutateAsync();
      router.replace(`${LEAD_BASE}/${submission.id}`);
    } catch (error) {
      markFields(error);
    }
  });

  const linked = submission?.linked_record ?? null;

  return (
    <Form {...form}>
      <form onSubmit={saveDraft} className="space-y-4" noValidate>
        {/* Locked while saving: the reset afterwards would drop newer text. */}
        <fieldset disabled={isPending} className="min-w-0 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent className="grid items-start gap-4 sm:grid-cols-2">
              {type === "LC" && <LcFields linked={linked} />}
              {type === "CVP" && <CvpFields linked={linked} />}
              <TextField name="title" className="sm:col-span-2" />
              <TextField
                name="description"
                rows={3}
                className="sm:col-span-2"
                description={
                  type === "IP"
                    ? "Optional, up to 500 characters."
                    : "Up to 500 characters."
                }
              />
              {type === "MUMENT" && <MumentFields />}
              {type === "IP" && <IpFields />}
              <TextField
                name="drive_url"
                type="url"
                className="sm:col-span-2"
                placeholder="https://drive.google.com/…"
                description={
                  type === "LC"
                    ? "A folder with your proof and the participant list. Make sure reviewers can open it."
                    : "A folder with your proof. Make sure reviewers can open it."
                }
              />
            </CardContent>
          </Card>

          {type !== "LC" && (
            <Card>
              <CardHeader>
                <CardTitle>{FIELD_LABELS.members}</CardTitle>
              </CardHeader>
              <CardContent>
                <MembersField type={type} />
              </CardContent>
            </Card>
          )}
        </fieldset>

        <div className="flex flex-wrap items-center justify-end gap-3">
          {!submission && (
            <p className="text-sm text-muted-foreground">
              Save a draft first. You can finish it later and then submit.
            </p>
          )}
          <Button
            type="submit"
            variant={submission ? "outline" : "default"}
            // After a create, stays off until the edit page has loaded.
            disabled={isPending || create.isSuccess}
          >
            {submission ? "Save" : "Save draft"}
          </Button>
          {submission?.allowed_actions.submit && (
            <Button type="button" onClick={saveAndSubmit} disabled={isPending}>
              {isPending ? "Working…" : "Submit for review"}
            </Button>
          )}
        </div>
      </form>
    </Form>
  );
}
