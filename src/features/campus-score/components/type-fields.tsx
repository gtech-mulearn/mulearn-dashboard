"use client";

import { useRef, useState } from "react";
import { useFormContext } from "react-hook-form";
import { useDebounce } from "@/hooks/use-debounce";
import {
  useLinkableEvents,
  useLinkableMeetings,
  useOpenCvpTasks,
} from "../hooks";
import { formatDate } from "../lib/format";
import {
  MODES,
  type Option,
  PROGRAM_TYPES,
  PROJECT_TYPES,
  PROOF_TYPES,
} from "../lib/labels";
import { applyPrefill, type Prefill } from "../lib/submission-form";
import type {
  LinkableEvent,
  LinkableMeeting,
  LinkedRecord,
  SubmissionFormValues,
} from "../schemas";
import {
  MultiSelectField,
  PastDatesFields,
  RecordField,
  SelectField,
  TextField,
  useIgOptions,
} from "./form-fields";

interface LinkedProps {
  /** The record saved on this submission. The pickers leave out used records. */
  linked: LinkedRecord | null;
}

/** Puts the saved record first, because the API no longer offers it. */
function withLinked(
  options: Option[],
  linked: LinkedRecord | null,
  type: LinkedRecord["type"],
): Option[] {
  if (linked?.type !== type) return options;
  return [
    { value: linked.id, label: linked.title },
    ...options.filter((o) => o.value !== linked.id),
  ];
}

type LinkableRecord = LinkableMeeting | LinkableEvent;

function usePrefill(linked: LinkedRecord | null) {
  const { getValues, setValue } = useFormContext<SubmissionFormValues>();
  // shortcut: after a reload only the title of the saved pick is known, not its
  // description or details; needs the API to return the record's prefill.
  const last = useRef<Prefill | null>(
    linked && { title: linked.title, description: null, details: {} },
  );
  return (record: LinkableRecord) => {
    const next = { title: record.title, ...record.prefill };
    const values = applyPrefill(getValues(), next, last.current);
    last.current = next;
    setValue("title", values.title, { shouldDirty: true });
    setValue("description", values.description, { shouldDirty: true });
    setValue("details", values.details, { shouldDirty: true });
  };
}

interface PickerProps extends LinkedProps {
  prefill: (record: LinkableRecord) => void;
}

function MeetingField({ linked, prefill }: PickerProps) {
  const [search, setSearch] = useState("");
  const { data = [], isFetching } = useLinkableMeetings(
    useDebounce(search.trim(), 300),
  );
  const options = data.map((m) => ({
    value: m.id,
    label: `${m.title} (${m.circle.title}, ${formatDate(m.meet_time)})`,
  }));
  return (
    <RecordField
      name="details.circle_meeting_id"
      className="sm:col-span-2"
      description="Past meetings with a submitted report that no other submission uses. Picking one fills in the form."
      placeholder="Search meetings"
      emptyText="No meetings to link"
      options={search ? options : withLinked(options, linked, "CIRCLE_MEETING")}
      linked={linked?.type === "CIRCLE_MEETING" ? linked : null}
      loading={isFetching}
      onSearch={setSearch}
      onPick={(id) => {
        const meeting = data.find((m) => m.id === id);
        if (meeting) prefill(meeting);
      }}
    />
  );
}

function EventField({ linked, prefill }: PickerProps) {
  const [search, setSearch] = useState("");
  const { data = [], isFetching } = useLinkableEvents(
    useDebounce(search.trim(), 300),
  );
  const options = data.map((e) => ({
    value: e.id,
    label: `${e.title} (${formatDate(e.start_datetime)})`,
  }));
  return (
    <RecordField
      name="details.event_id"
      className="sm:col-span-2"
      description="Finished events by or for your campus that no other submission uses. Picking one fills in the form."
      placeholder="Search events"
      emptyText="No events to link"
      options={search ? options : withLinked(options, linked, "EVENT")}
      linked={linked?.type === "EVENT" ? linked : null}
      loading={isFetching}
      onSearch={setSearch}
      onPick={(id) => {
        const event = data.find((e) => e.id === id);
        if (event) prefill(event);
      }}
    />
  );
}

export function LcFields({ linked }: LinkedProps) {
  const { watch } = useFormContext<SubmissionFormValues>();
  const programType = watch("details.program_type");
  // Kept here so it survives a switch between a session and a workshop.
  const prefill = usePrefill(linked);
  const igs = useIgOptions();
  return (
    <>
      <SelectField
        name="details.program_type"
        options={PROGRAM_TYPES}
        className="sm:col-span-2"
      />
      {programType === "LC_SESSION" && (
        <MeetingField linked={linked} prefill={prefill} />
      )}
      {programType === "WORKSHOP" && (
        <EventField linked={linked} prefill={prefill} />
      )}
      <TextField name="details.topic" />
      <RecordField
        name="details.ig_id"
        options={igs}
        placeholder="Search interest groups"
      />
      <PastDatesFields />
      <SelectField name="details.mode" options={MODES} />
      <TextField name="details.participant_count" type="number" />
      <MultiSelectField
        name="details.proof_types"
        options={PROOF_TYPES}
        description="What your Drive folder contains."
      />
      <TextField name="details.batch_department" description="Optional" />
    </>
  );
}

export function MumentFields() {
  const igs = useIgOptions();
  return (
    <>
      <TextField name="details.theme" />
      <TextField name="details.project_count" type="number" />
      <PastDatesFields endHint="At least 30 days after the start." />
      <MultiSelectField
        name="details.ig_ids"
        options={igs}
        className="sm:col-span-2"
      />
      <TextField
        name="details.college_recognition"
        rows={3}
        className="sm:col-span-2"
        placeholder="e.g. Certificates from the principal"
      />
    </>
  );
}

export function IpFields() {
  const igs = useIgOptions();
  return (
    <>
      <RecordField
        name="details.ig_id"
        options={igs}
        placeholder="Search interest groups"
      />
      <SelectField name="details.project_type" options={PROJECT_TYPES} />
      <TextField
        name="details.problem_statement"
        rows={3}
        className="sm:col-span-2"
      />
      <TextField
        name="details.work_summary"
        rows={3}
        className="sm:col-span-2"
      />
      <TextField
        name="details.beneficiaries"
        placeholder="e.g. Hostel students"
      />
      <TextField name="details.beneficiary_count" type="number" />
      <TextField
        name="details.reach"
        placeholder="e.g. Local"
        description="Optional"
      />
    </>
  );
}

export function CvpFields({ linked }: LinkedProps) {
  const { watch } = useFormContext<SubmissionFormValues>();
  const { data: tasks = [], isLoading } = useOpenCvpTasks();
  const selected = tasks.find((t) => t.id === watch("details.cvp_task_id"));
  const options = tasks.map((t) => ({
    value: t.id,
    label: `${t.title} (${formatDate(t.start_date)} to ${formatDate(t.end_date)})`,
  }));
  return (
    <>
      <RecordField
        name="details.cvp_task_id"
        className="sm:col-span-2"
        description="You can submit only between the task's start and end dates."
        placeholder="Search volunteer tasks"
        emptyText="No open volunteer tasks"
        options={withLinked(options, linked, "CVP_TASK")}
        loading={isLoading}
      />
      {selected && (
        <div className="space-y-2 rounded-lg border border-border bg-muted/40 p-3 text-sm sm:col-span-2">
          <p className="whitespace-pre-wrap">{selected.description}</p>
          <p className="whitespace-pre-wrap text-muted-foreground">
            Hand in: {selected.deliverables}
          </p>
        </div>
      )}
    </>
  );
}
