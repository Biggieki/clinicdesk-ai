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
    expect(screen.getByText("29 appointments")).toBeInTheDocument();

    const form = await bookViaForm(user, /Sahra Osman/, /Layla Ismail/, "10:15");
    expect(within(form).getByText(/already has an appointment during this time\. The existing booking runs from 10:00 AM to 10:30 AM/)).toBeInTheDocument();

    fireEvent.change(within(form).getByLabelText(/^Time/), { target: { value: "10:30" } });
    await user.click(within(form).getByRole("button", { name: "Book appointment" }));
    expect(screen.getByText("30 appointments")).toBeInTheDocument();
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

    await bookViaForm(user, /Sahra Osman/, /Layla Ismail/, "10:15");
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

  // Phase 1: "Delete" became "Archive". Before, this test checked that deleting Sahra removed her
  // 2 appointments; now archiving must keep every appointment and only stop NEW bookings.
  it("U5. archiving Sahra Osman keeps her 3 appointments, hides her, and removes her from booking", async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(screen.getByText("28 appointments")).toBeInTheDocument();
    await user.click(screen.getByText("go-patients"));
    expect(screen.queryByRole("button", { name: "Delete Sahra Osman" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Archive Sahra Osman" }));
    const dialog = screen.getByRole("dialog", { name: "Archive this patient?" });
    expect(dialog).toHaveTextContent("Nothing is deleted: the record and its 3 appointments are kept");
    expect(dialog).toHaveTextContent("1 upcoming appointment stays booked.");
    await user.click(within(dialog).getByRole("button", { name: "Archive patient" }));
    expect(screen.getByText(/Sahra Osman \(CD-1004\) was archived\./)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "View Sahra Osman" })).not.toBeInTheDocument();
    expect(screen.getByText("9 patients")).toBeInTheDocument();

    // Still there when asked for, marked Archived, and can be restored.
    await user.click(screen.getByRole("checkbox", { name: /Show archived \(1\)/ }));
    expect(screen.getByText("10 patients")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Restore Sahra Osman" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit Sahra Osman" })).not.toBeInTheDocument();

    await user.click(screen.getByText("go-appointments"));
    expect(screen.getByText("28 appointments")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /Edit Sahra Osman's appointment/ })).toHaveLength(3);
    expect(screen.queryByText("Unknown patient")).not.toBeInTheDocument();
    await user.click(screen.getAllByRole("button", { name: /New Appointment/ })[0]);
    const form = screen.getByRole("region", { name: "New appointment" });
    const patientOptions = Array.from((within(form).getByLabelText(/^Patient/) as HTMLSelectElement).options).map((o) => o.text);
    expect(patientOptions.some((t) => t.includes("Sahra Osman"))).toBe(false);
  });
});
