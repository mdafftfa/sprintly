import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { BoardPreview } from "@/components/landing/board-preview";

describe("BoardPreview", () => {
  it("menampilkan empat kolom status tetap", () => {
    render(<BoardPreview />);

    expect(
      screen.getByRole("img", { name: /empat kolom status/i }),
    ).toBeInTheDocument();

    for (const label of ["To Do", "In Progress", "Review / Testing", "Done"]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
  });

  it("menampilkan commit Gitea pada kartu In Progress", () => {
    render(<BoardPreview />);

    expect(screen.getByText(/4821c7/)).toBeInTheDocument();
    expect(screen.getByText("Gitea tersambung")).toBeInTheDocument();
  });
});
