import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { TextField } from "@/components/ui/text-field";

function ControlledField() {
  const [value, setValue] = useState("");

  return (
    <TextField
      label="Email"
      value={value}
      onChange={(event) => setValue(event.target.value)}
    />
  );
}

describe("TextField", () => {
  it("memperbarui nilai input saat pengguna mengetik", async () => {
    const user = userEvent.setup();
    render(<ControlledField />);

    const input = screen.getByLabelText("Email");
    await user.type(input, "member@agsatu.net");

    expect(input).toHaveValue("member@agsatu.net");
  });
});
