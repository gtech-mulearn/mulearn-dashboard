"use client";

import { format } from "date-fns";
import type { FieldPath } from "react-hook-form";
import { useFormContext } from "react-hook-form";
import { Combobox } from "@/components/ui/combobox";
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { MultiSelect } from "@/components/ui/multi-select";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useInterestGroupsList } from "@/features/interest-groups";
import { fieldLabel, type Option } from "../lib/labels";
import type { SubmissionFormValues } from "../schemas";
import { DatePicker } from "./date-picker";

type Path = FieldPath<SubmissionFormValues>;

interface FieldProps {
  name: Path;
  description?: string;
  className?: string;
}

export function TextField({
  name,
  description,
  className,
  type = "text",
  rows,
  placeholder,
}: FieldProps & {
  type?: "text" | "number" | "url";
  /** Renders a textarea with this many rows. */
  rows?: number;
  placeholder?: string;
}) {
  const { control } = useFormContext<SubmissionFormValues>();
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => {
        const props = { ...field, value: String(field.value), placeholder };
        return (
          <FormItem className={className}>
            <FormLabel>{fieldLabel(name)}</FormLabel>
            <FormControl>
              {rows ? (
                <Textarea rows={rows} {...props} />
              ) : (
                <Input
                  type={type}
                  min={type === "number" ? 0 : undefined}
                  {...props}
                />
              )}
            </FormControl>
            {description && <FormDescription>{description}</FormDescription>}
            <FormMessage />
          </FormItem>
        );
      }}
    />
  );
}

/** Start and end of work that is already done, so neither can be in the future. */
export function PastDatesFields({ endHint }: { endHint?: string }) {
  const { control, watch } = useFormContext<SubmissionFormValues>();
  const start = watch("details.start_date");
  const today = format(new Date(), "yyyy-MM-dd");
  return (["details.start_date", "details.end_date"] as const).map((name) => {
    const isEnd = name === "details.end_date";
    return (
      <FormField
        key={name}
        control={control}
        name={name}
        render={({ field }) => (
          <FormItem>
            <FormLabel>{fieldLabel(name)}</FormLabel>
            <FormControl>
              <DatePicker
                label={fieldLabel(name)}
                value={field.value}
                onChange={field.onChange}
                min={isEnd ? start : undefined}
                max={today}
              />
            </FormControl>
            {isEnd && endHint && <FormDescription>{endHint}</FormDescription>}
            <FormMessage />
          </FormItem>
        )}
      />
    );
  });
}

export function SelectField({
  name,
  description,
  className,
  options,
}: FieldProps & { options: Option[] }) {
  const { control } = useFormContext<SubmissionFormValues>();
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className={className}>
          <FormLabel>{fieldLabel(name)}</FormLabel>
          <Select value={String(field.value)} onValueChange={field.onChange}>
            <FormControl>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select" />
              </SelectTrigger>
            </FormControl>
            <SelectContent>
              {options.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {description && <FormDescription>{description}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

export function MultiSelectField({
  name,
  description,
  className,
  options,
}: FieldProps & { options: Option[] }) {
  const { control } = useFormContext<SubmissionFormValues>();
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className={className}>
          <FormLabel>{fieldLabel(name)}</FormLabel>
          <MultiSelect
            aria-label={fieldLabel(name)}
            options={options}
            value={field.value as string[]}
            onChange={field.onChange}
          />
          {description && <FormDescription>{description}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

/** A searchable list of records; `onSearch` makes the search server-side. */
export function RecordField({
  name,
  description,
  className,
  options,
  linked,
  loading,
  placeholder,
  emptyText,
  onSearch,
  onPick,
}: FieldProps & {
  options: Option[];
  /** The saved record, named even when a search leaves it out of `options`. */
  linked?: { id: string; title: string } | null;
  loading?: boolean;
  placeholder?: string;
  emptyText?: string;
  onSearch?: (value: string) => void;
  onPick?: (id: string) => void;
}) {
  const { control } = useFormContext<SubmissionFormValues>();
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className={className}>
          <FormLabel>{fieldLabel(name)}</FormLabel>
          <FormControl>
            <Combobox
              options={options.map((o) => ({ id: o.value, title: o.label }))}
              value={String(field.value)}
              onValueChange={(id) => {
                field.onChange(id);
                if (id) onPick?.(id);
              }}
              onSearchChange={onSearch}
              selectedLabel={
                linked?.id === field.value ? linked?.title : undefined
              }
              loading={loading}
              placeholder={placeholder}
              emptyText={emptyText}
            />
          </FormControl>
          {description && <FormDescription>{description}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

export function useIgOptions(): Option[] {
  const { data } = useInterestGroupsList();
  return (data?.response.interestGroup ?? []).map((ig) => ({
    value: ig.id,
    label: ig.name,
  }));
}
