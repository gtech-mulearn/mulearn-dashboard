/**
 * A native `<select>` stand-in for OptionSelect in tests: jsdom can't open
 * the Radix select, and the tests are about the forms, not the select.
 *
 * 📍 src/features/access-control/testing/native-option-select.tsx
 *
 * Use with `vi.mock("./option-select", () => import("../testing/native-option-select"))`.
 */

import type { ChipOption } from "../components/access-ui";

export function OptionSelect({
  label,
  value,
  onChange,
  options,
  disabled,
  id,
}: {
  label: string;
  value: string | undefined;
  onChange: (value: string) => void;
  options: readonly ChipOption[];
  disabled?: boolean;
  id?: string;
}) {
  return (
    <select
      id={id}
      aria-label={label}
      value={value ?? ""}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="" disabled>
        —
      </option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
