// UI tests: the real AppointmentsManager / PatientsManager under ONE provider,
// with a tiny switcher standing in for sidebar navigation.
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { DemoDataProvider } from "@/lib/demo-store/demo-data-provider";
import { AppointmentsManager } from "@/features/appointments/components/appointments-manager";
import { PatientsManager } from "@/features/patients/components/patients-manager";
import { DEMO_CLINIC } from "@/lib/tenant/current-clinic";

function App() {
  const [page, setPage] = useState<"appointments" | "patients">("appointments");
  return (
    <DemoDataProvider>
      <button onClick={() => setPage("appointments")}>go-appointments</button>
      <button onClick={() => setPage("patients")}>go-patients</button>
      {page === "appointments" ? <AppointmentsManager clinic={DEMO_CLINIC} /> : <PatientsManager clinic={DEMO_CLINIC} />}
    </DemoDataProvider>
  );
}

async function bookViaForm(user: ReturnType<typeof userEvent.setup>, patient: RegExp, doctor: RegExp, time: string) {
  await user.click(screen.getAllByRole("button", { name: /New Appointment/ })[0]);
  const form = screen.getByRole("region", { name: "New appointment" });
  const pick = (label: RegExp, option: RegExp) => {
    const select = within(form).getByLabelText(label) as HTMLSelectElement;
    const opt = Array.from(select.options).find((o) => option.test(o.text))!;
    fireEvent.change(select, { target: { value: opt.value } });
  };
  pick(/^Patient/, patient);
  pick(/^Doctor/, doctor);
  fireEvent.change(within(form).getByLabelText(/^Date/), { target: { value: "2030-03-12" } });
  fireEvent.change(within(form).getByLabelText(/^Time/), { target: { value: time } });
  await user.click(within(form).getByRole("button", { name: "Book appointment" }));
  return form;
}

describe("Appointments UI", () => {
  it("U1. submitting an empty form shows 4 errors", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getAllByRole("button", { name: /New Appointment/ })[0]);
    await user.click(screen.getByRole("button", { name: "Book appointment" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Please correct the 4 highlighted fields");
  });

  it("U2. books an appointment, then rejects a clash, allows back-to-back", async () => {
    const user = userEvent.setup();
    render(<App />);
    await bookViaForm(user, /Omar Yusuf/, /Layla Ismail/, "10:00");
    expect(screen.getByText(/Appointment booked: Omar Yusuf with Dr. Layla Ismail/)).toBeInTheDocument();
    expect(screen.getByText("14 appointments")).toBeInTheDocument();

    const form = await bookViaForm(user, /Ismail Duale/, /Layla Ismail/, "10:15");
    expect(within(form).getByText(/already has an appointment during this time\. The existing booking runs from 10:00 AM to 10:30 AM/)).toBeInTheDocument();

    fireEvent.change(within(form).getByLabelText(/^Time/), { target: { value: "10:30" } });
    await user.click(within(form).getByRole("button", { name: "Book appointment" }));
    expect(screen.getByText("15 appointments")).toBeInTheDocument();
  });

  it("U3. cancel asks first, then marks the row Cancelled; un-cancelling into a taken slot shows an error", async () => {
    const user = userEvent.setup();
    render(<App />);
    await bookViaForm(user, /Omar Yusuf/, /Layla Ismail/, "10:00");
    await user.click(screen.getByRole("button", { name: /Cancel Omar Yusuf's appointment/ }));
    const dialog = screen.getByRole("dialog", { name: "Cancel this appointment?" });
    await user.click(within(dialog).getByRole("button", { name: "Cancel appointment" }));
    const status = screen.getByRole("combobox", { name: /Status of Omar Yusuf's appointment/ }) as HTMLSelectElement;
    expect(status.value).toBe("cancelled");

    await bookViaForm(user, /Ismail Duale/, /Layla Ismail/, "10:15");
    fireEvent.change(screen.getByRole("combobox", { name: /Status of Omar Yusuf's appointment/ }), { target: { value: "scheduled" } });
    expect(screen.getByText(/already has an appointment during this time\. The existing booking runs from 10:15 AM/)).toBeInTheDocument();
    expect((screen.getByRole("combobox", { name: /Status of Omar Yusuf's appointment/ }) as HTMLSelectElement).value).toBe("cancelled");
  });

  it("U4. edit saves a new time", async () => {
    const user = userEvent.setup();
    render(<App />);
    await bookViaForm(user, /Omar Yusuf/, /Layla Ismail/, "10:00");
    await user.click(screen.getByRole("button", { name: /Edit Omar Yusuf's appointment/ }));
    const form = screen.getByRole("region", { name: "Edit appointment" });
    expect((within(form).getByLabelText(/^Time/) as HTMLInputElement).value).toBe("10:00");
    fireEvent.change(within(form).getByLabelText(/^Time/), { target: { value: "11:00" } });
    await user.click(within(form).getByRole("button", { name: "Save changes" }));
    expect(screen.getByText(/Appointment updated: .* at 11:00 AM/)).toBeInTheDocument();
  });

  it("U5. deleting Sahra Osman warns about 2 appointments and removes them", async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(screen.getByText("13 appointments")).toBeInTheDocument();
    await user.click(screen.getByText("go-patients"));
    await user.click(screen.getByRole("button", { name: "Delete Sahra Osman" }));
    const dialog = screen.getByRole("dialog", { name: "Delete this patient?" });
    expect(dialog).toHaveTextContent("This will also delete 2 appointments booked for this patient.");
    await user.click(within(dialog).getByRole("button", { name: "Delete patient" }));
    await user.click(screen.getByText("go-appointments"));
    expect(screen.getByText("11 appointments")).toBeInTheDocument();
    expect(screen.queryByText("Unknown patient")).not.toBeInTheDocument();
  });
});
