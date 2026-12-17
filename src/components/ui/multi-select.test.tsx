import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MultiSelect } from "./multi-select";

const options = [{ value: "a", label: "Alpha" }];

describe("MultiSelect with a selected value missing from options", () => {
  it("shows it as a removable chip when unknownLabel is set", () => {
    const onChange = vi.fn();
    render(
      <MultiSelect
        options={options}
        value={["a", "gone"]}
        onChange={onChange}
        unknownLabel={() => "Unavailable IG"}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Remove Unavailable IG" }),
    );
    expect(onChange).toHaveBeenCalledWith(["a"]);
  });

  it("stays hidden without unknownLabel", () => {
    render(
      <MultiSelect options={options} value={["gone"]} onChange={vi.fn()} />,
    );
    expect(screen.queryByRole("button", { name: /Remove/ })).toBeNull();
  });
});
