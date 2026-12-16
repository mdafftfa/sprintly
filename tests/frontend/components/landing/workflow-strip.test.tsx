import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { WorkflowStrip } from "@/components/landing/workflow-strip";

describe("WorkflowStrip", () => {
  it("menampilkan alur ide sampai tahap gate", () => {
    render(<WorkflowStrip />);

    expect(
      screen.getByRole("heading", {
        name: "Satu alur, dari ide sampai Done.",
      }),
    ).toBeInTheDocument();

    for (const title of ["Ide", "Kartu", "Commit", "Gate"]) {
      expect(screen.getByText(title)).toBeInTheDocument();
    }

    expect(
      screen.getByText(
        /Review \/ Testing selesai setelah gate CI atau persetujuan assignee\./,
      ),
    ).toBeInTheDocument();
  });
});
