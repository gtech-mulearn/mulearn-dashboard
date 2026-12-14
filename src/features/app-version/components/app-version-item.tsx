/**
 * Mobile App Versions Feature Item Component
 *
 * 📍 src/features/app-version/components/app-version-item.tsx
 *
 * Latest, minimum and store link per platform for the mobile app's update
 * prompts. Saving is Admin-only on the backend; the Features page renders
 * this item for Admins only.
 */

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CircleArrowUp, Loader2 } from "lucide-react";
import { useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { QueryErrorState } from "@/components/ui/query-error-state";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { useAppVersionSettings, useSaveAppVersionSettings } from "../hooks";
import {
  type AppPlatform,
  type AppPlatformVersion,
  type AppVersionSettings,
  appVersionSettingsSchema,
} from "../schemas";

type FormInput = z.input<typeof appVersionSettingsSchema>;
type FormValues = z.output<typeof appVersionSettingsSchema>;

const PLATFORMS: { key: AppPlatform; label: string }[] = [
  { key: "android", label: "Android" },
  { key: "ios", label: "iOS" },
];

const FIELDS: {
  key: keyof AppPlatformVersion;
  label: string;
  help: string;
  placeholder: string;
  wide?: boolean;
}[] = [
  {
    key: "latest_version",
    label: "Latest version",
    help: "People on an older version see a dismissible “Update available”.",
    placeholder: "Not set",
  },
  {
    key: "min_version",
    label: "Minimum version",
    help: "People on an older version can't use the app until they update. Raise it only when old versions break.",
    placeholder: "Not set",
  },
  {
    key: "store_url",
    label: "Store link",
    help: "Where the Update button takes people.",
    placeholder: "https://…",
    wide: true,
  },
];

const ROW_GRID = "sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_minmax(0,1fr)]";

export function AppVersionItem() {
  const { data, isLoading, isError, error, refetch } = useAppVersionSettings();

  return (
    <div className="space-y-5 p-5">
      <div className="flex items-start gap-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-blue/15 text-brand-blue">
          <CircleArrowUp className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <span className="text-sm font-semibold">Mobile app versions</span>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Ask people to update the Android and iOS apps, or stop versions that
            no longer work.
          </p>
        </div>
      </div>

      <div className="sm:pl-14">
        {isError && !data ? (
          <QueryErrorState
            title="Couldn't load the app versions."
            error={error}
            onRetry={() => refetch()}
          />
        ) : isLoading || !data ? (
          <div className="flex justify-center py-6">
            <Spinner className="h-5 w-5 text-muted-foreground" />
          </div>
        ) : (
          <AppVersionForm settings={data} />
        )}
      </div>
    </div>
  );
}

function AppVersionForm({ settings }: { settings: AppVersionSettings }) {
  const save = useSaveAppVersionSettings();
  const {
    register,
    handleSubmit,
    reset,
    getValues,
    setValue,
    formState: { errors, isDirty },
  } = useForm<FormInput, unknown, FormValues>({
    resolver: zodResolver(appVersionSettingsSchema),
    defaultValues: settings,
  });

  // The settings the form was last reset to.
  const baseline = useRef(settings);

  // Fresh settings (a refetch, or another admin's save) become the baseline.
  // Fields this admin hasn't edited take the fresh values, so saving doesn't
  // undo someone else's change; edited fields keep their unsaved values.
  useEffect(() => {
    if (baseline.current === settings) return;
    const previous = baseline.current;
    baseline.current = settings;
    const edits = PLATFORMS.flatMap((platform) =>
      FIELDS.map((field) => {
        const path = `${platform.key}.${field.key}` as const;
        const edited = getValues(path) !== previous[platform.key][field.key];
        return { path, value: getValues(path), edited };
      }),
    ).filter(({ edited }) => edited);
    reset(settings);
    for (const { path, value } of edits) {
      setValue(path, value, { shouldDirty: true });
    }
  }, [settings, getValues, reset, setValue]);

  const submit = handleSubmit((values) => {
    // What the backend stored becomes the new baseline.
    save.mutate(values, {
      onSuccess: (saved) => {
        baseline.current = saved;
        reset(saved);
      },
    });
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div
        aria-hidden="true"
        className={cn(
          "hidden gap-4 text-xs font-medium text-muted-foreground sm:grid",
          ROW_GRID,
        )}
      >
        <span />
        {PLATFORMS.map((platform) => (
          <span key={platform.key}>{platform.label}</span>
        ))}
      </div>

      {FIELDS.map((field) => {
        const helpId = `app-version-${field.key}-help`;
        return (
          <div
            key={field.key}
            className={cn(
              "grid gap-3 sm:gap-4",
              field.wide ? "grid-cols-1" : "grid-cols-2",
              ROW_GRID,
            )}
          >
            <div
              className={cn(
                "space-y-1 sm:col-span-1",
                !field.wide && "col-span-2",
              )}
            >
              <p className="text-sm font-medium">{field.label}</p>
              <p
                id={helpId}
                className="text-xs text-muted-foreground leading-relaxed"
              >
                {field.help}
              </p>
            </div>

            {PLATFORMS.map((platform) => {
              const id = `app-version-${platform.key}-${field.key}`;
              const errorId = `${id}-error`;
              const message = errors[platform.key]?.[field.key]?.message;
              return (
                <div key={platform.key} className="space-y-1.5">
                  <Label
                    htmlFor={id}
                    className="text-xs text-muted-foreground sm:sr-only"
                  >
                    {platform.label}
                    <span className="sr-only">
                      {" "}
                      {field.label.toLowerCase()}
                    </span>
                  </Label>
                  <Input
                    id={id}
                    placeholder={field.placeholder}
                    autoComplete="off"
                    spellCheck={false}
                    inputMode={field.wide ? "url" : "decimal"}
                    readOnly={save.isPending}
                    aria-invalid={message ? true : undefined}
                    aria-describedby={message ? `${helpId} ${errorId}` : helpId}
                    {...register(`${platform.key}.${field.key}` as const)}
                  />
                  {message && (
                    <p id={errorId} className="text-xs text-destructive">
                      {message}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        );
      })}

      <div className="flex items-center justify-end gap-2 pt-1">
        {isDirty && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={save.isPending}
            onClick={() => reset(settings)}
          >
            Discard
          </Button>
        )}
        <Button type="submit" size="sm" disabled={!isDirty || save.isPending}>
          {save.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          {save.isPending ? "Saving…" : "Save"}
        </Button>
      </div>
    </form>
  );
}
