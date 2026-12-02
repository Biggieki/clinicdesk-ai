// Milestone 4 UI tests: the real DoctorsManager, StaffManager, AppointmentsManager and dashboard
// pieces under ONE provider, with a tiny switcher standing in for sidebar navigation.
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { DemoDataProvider } from "@/lib/demo-store/demo-data-provider";
import { AppointmentsManager } from "@/features/appointments/components/appointments-manager";
import { DoctorsManager } from "@/features/doctors/components/doctors-manager";
import { StaffManager } from "@/features/staff/components/staff-manager";
import { DashboardTeamPanel } from "@/features/team/components/dashboard-team";
import { DashboardStats } from "@/features/dashboard/components/dashboard-overview";
import { NavList } from "@/components/app-shell/sidebar-nav";
import { DEMO_CLINIC } from "@/lib/tenant/current-clinic";

type Page = "doctors" | "appointments" | "staff" | "dashboard";

function App({ start = "doctors" }: { start?: Page }) {
  const [page, setPage] = useState<Page>(start);
  return (
    <DemoDataProvider>
      {(["doctors", "appointments", "staff", "dashboard"] as const).map((p) => (
        <button key={p} onClick={() => setPage(p)}>go-{p}</button>
      ))}
      {page === "doctors" && <DoctorsManager clinic={DEMO_CLINIC} />}
      {page === "appointments" && <AppointmentsManager clinic={DEMO_CLINIC} />}
      {page === "staff" && <StaffManager clinic={DEMO_CLINIC} />}
      {page === "dashboard" && (
        <>
          <DashboardStats clinic={DEMO_CLINIC} />
          <DashboardTeamPanel />
        </>
      )}
    </DemoDataProvider>
  );
}

/** Value of the dashboard's "Available Doctors" card (it used to be a separate <AvailableDoctorsCount />). */
const availableDoctors = () => screen.getByText("Available Doctors").closest("article")!.querySelector(".stat-value")!;
const field = (scope: HTMLElement, label: RegExp) => within(scope).getByLabelText(label) as HTMLInputElement;
const type = (scope: HTMLElement, label: RegExp, value: string) => fireEvent.change(field(scope, label), { target: { value } });
const options = (select: HTMLSelectElement) => Array.from(select.options);

async function addDoctor(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getAllByRole("button", { name: /Add Doctor/ })[0]);
  const form = screen.getByRole("region", { name: "Add doctor" });
  type(form, /^Full name/, "Dr. Sahra Ali");
  type(form, /^Specialisation/, "Neurology");
  type(form, /^Licence number/, "MED-77001");
  type(form, /^Email/, "sahra.ali@example.com");
  type(form, /^Phone number/, "+000 555 0999");
  // Default days are Sat–Wed; she works Tue and Wed only.
  for (const day of ["Sat", "Sun", "Mon"]) await user.click(within(form).getByRole("checkbox", { name: day }));
  type(form, /^Working day starts/, "09:00");
  type(form, /^Working day ends/, "12:00");
  await user.click(within(form).getByRole("button", { name: "Add doctor" }));
  return form;
}

async function openBooking(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getAllByRole("button", { name: /New Appointment/ })[0]);
  return screen.getByRole("region", { name: "New appointment" });
}
function pick(form: HTMLElement, label: RegExp, option: RegExp) {
  const select = field(form, label) as unknown as HTMLSelectElement;
  fireEvent.change(select, { target: { value: options(select).find((o) => option.test(o.text))!.value } });
}

describe("Doctors page", () => {
  it("U1. shows the sample doctors with statistics, and an empty submit lists every missing field", async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(screen.getByText("7 doctors")).toBeInTheDocument();
    await user.click(screen.getAllByRole("button", { name: /Add Doctor/ })[0]);
    const form = screen.getByRole("region", { name: "Add doctor" });
    await user.click(within(form).getByRole("button", { name: "Add doctor" }));
    expect(within(form).getByRole("alert")).toHaveTextContent("Please correct the 5 highlighted fields below.");
    expect(field(form, /^Full name/)).toHaveAccessibleDescription(expect.stringContaining("Enter the doctor's full name."));
  });

  it("U2. adds a doctor, who then appears in the list and in the booking form with their schedule", async () => {
    const user = userEvent.setup();
    render(<App />);
    await addDoctor(user);
    expect(screen.getByText("Dr. Sahra Ali was added and can now be booked.")).toBeInTheDocument();
    expect(screen.getByText("8 doctors")).toBeInTheDocument();

    await user.click(screen.getByText("go-appointments"));
    const form = await openBooking(user);
    pick(form, /^Doctor/, /Sahra Ali/);
    expect(field(form, /^Doctor/)).toHaveAccessibleDescription("Works Tue, Wed · 9:00 AM – 12:00 PM.");
    pick(form, /^Patient/, /Omar Yusuf/);
    type(form, /^Date/, "2030-03-12");
    type(form, /^Time/, "10:00");
    await user.click(within(form).getByRole("button", { name: "Book appointment" }));
    expect(screen.getByText(/Appointment booked: Omar Yusuf with Dr. Sahra Ali/)).toBeInTheDocument();
  });

  it("U3. refuses a duplicate licence number on screen", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getAllByRole("button", { name: /Add Doctor/ })[0]);
    const form = screen.getByRole("region", { name: "Add doctor" });
    type(form, /^Licence number/, "med 20431");
    fireEvent.blur(field(form, /^Licence number/));
    expect(field(form, /^Licence number/)).toHaveAccessibleDescription(expect.stringContaining("Another doctor already has this licence number."));
  });

  it("U4. edits a doctor's working hours", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: "Edit Dr. Layla Ismail" }));
    const form = screen.getByRole("region", { name: "Edit doctor" });
    expect(field(form, /^Working day starts/).value).toBe("08:00");
    type(form, /^Working day ends/, "07:00");
    await user.click(within(form).getByRole("button", { name: "Save changes" }));
    expect(field(form, /^Working day ends/)).toHaveAccessibleDescription(expect.stringContaining("later than the start time"));
    type(form, /^Working day ends/, "18:00");
    await user.click(within(form).getByRole("button", { name: "Save changes" }));
    expect(screen.getByText("Dr. Layla Ismail's profile was updated.")).toBeInTheDocument();
    const row = screen.getByRole("rowheader", { name: /Dr. Layla Ismail/ }).closest("tr")!;
    expect(row).toHaveTextContent("8:00 AM – 6:00 PM");
  });

  it("U5. search and filters narrow the list, and an empty result offers to clear them", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByRole("searchbox", { name: /Search doctors/ }), "cardio");
    expect(screen.getByText("1 of 7 doctors")).toBeInTheDocument();
    expect(screen.getByRole("rowheader", { name: /Dr. Amina Yusuf/ })).toBeInTheDocument();
    await user.clear(screen.getByRole("searchbox", { name: /Search doctors/ }));
    await user.selectOptions(screen.getByLabelText("Filter by record status"), "inactive");
    expect(screen.getByText("1 of 7 doctors")).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Filter by availability"), "on_leave");
    expect(screen.getByText("No matching doctors")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Show all doctors" }));
    expect(screen.getByText("7 doctors")).toBeInTheDocument();
  });

  it("U6. deactivating warns about upcoming bookings, keeps them, and removes the doctor from new bookings", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: "Deactivate Dr. Amina Yusuf" }));
    const dialog = screen.getByRole("dialog", { name: "Deactivate this doctor?" });
    expect(dialog).toHaveTextContent("4 upcoming appointments stay booked with this doctor.");
    await user.click(within(dialog).getByRole("button", { name: "Deactivate doctor" }));
    expect(screen.getByText("Dr. Amina Yusuf was deactivated. Past appointments are kept.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reactivate Dr. Amina Yusuf" })).toBeInTheDocument();

    await user.click(screen.getByText("go-appointments"));
    expect(screen.getByText("28 appointments")).toBeInTheDocument();
    expect(screen.getAllByText(/Inactive doctor/).length).toBe(8); // her 8 sample appointments, still listed
    const form = await openBooking(user);
    const doctorOptions = options(field(form, /^Doctor/) as unknown as HTMLSelectElement).map((o) => o.text);
    expect(doctorOptions.some((t) => t.includes("Amina Yusuf"))).toBe(false);
    expect(doctorOptions.some((t) => t.includes("Ifrah Jama"))).toBe(false);
    const faisal = options(field(form, /^Doctor/) as unknown as HTMLSelectElement).find((o) => o.text.includes("Faisal Noor"))!;
    expect(faisal.text).toContain("(On leave)");
    expect(faisal.disabled).toBe(true);
  });

  it("U7. Delete is only offered for a doctor with no appointments", async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(screen.queryByRole("button", { name: "Delete Dr. Amina Yusuf" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Delete Dr. Ifrah Jama" }));
    await user.click(within(screen.getByRole("dialog", { name: "Delete this doctor?" })).getByRole("button", { name: "Delete doctor" }));
    expect(screen.getByText("6 doctors")).toBeInTheDocument();
  });

  it("U8. the profile shows the appointment summary and links to that doctor's appointments", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: "View Dr. Amina Yusuf" }));
    const dialog = screen.getByRole("dialog", { name: "Dr. Amina Yusuf" });
    expect(dialog).toHaveTextContent("4 upcoming · 3 completed · 1 no-show · 0 cancelled");
    expect(within(dialog).getByRole("link", { name: "View appointments" })).toHaveAttribute(
      "href", "/appointments?doctor=f8762a82-c422-5fdc-9b44-95281ace1d45",
    );
  });
});

describe("Booking respects doctor schedules on screen", () => {
  it("U9. a day off and a time outside working hours are explained under the right field", async () => {
    const user = userEvent.setup();
    render(<App start="appointments" />);
    const form = await openBooking(user);
    pick(form, /^Patient/, /Omar Yusuf/);
    pick(form, /^Doctor/, /Hassan Warsame/); // Sat, Mon, Wed, Thu · 9:00–13:00
    type(form, /^Date/, "2030-03-12"); // Tuesday
    type(form, /^Time/, "10:00");
    await user.click(within(form).getByRole("button", { name: "Book appointment" }));
    expect(within(form).getByRole("alert")).toHaveTextContent("The selected doctor can't take this booking.");
    expect(field(form, /^Date/)).toHaveAccessibleDescription(expect.stringContaining("This doctor doesn't work on Tuesdays."));

    type(form, /^Date/, "2030-03-13"); // Wednesday: the date error clears
    type(form, /^Time/, "12:45"); // 12:45–13:15 runs past 13:00
    await user.click(within(form).getByRole("button", { name: "Book appointment" }));
    expect(field(form, /^Date/)).not.toHaveAttribute("aria-invalid");
    expect(field(form, /^Time/)).toHaveAccessibleDescription(expect.stringContaining("outside the doctor's working hours (9:00 AM to 1:00 PM)"));

    type(form, /^Time/, "12:30");
    await user.click(within(form).getByRole("button", { name: "Book appointment" }));
    expect(screen.getByText(/Appointment booked: Omar Yusuf with Dr. Hassan Warsame/)).toBeInTheDocument();
  });

  it("U10. an existing booking of a now-inactive doctor can still be edited (reason) without picking a new doctor", async () => {
    const user = userEvent.setup();
    render(<App start="appointments" />);
    const form = await openBooking(user);
    pick(form, /^Patient/, /Omar Yusuf/);
    pick(form, /^Doctor/, /Layla Ismail/);
    type(form, /^Date/, "2030-03-12");
    type(form, /^Time/, "10:00");
    await user.click(within(form).getByRole("button", { name: "Book appointment" }));

    await user.click(screen.getByText("go-doctors"));
    await user.click(screen.getByRole("button", { name: "Deactivate Dr. Layla Ismail" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Deactivate doctor" }));
    await user.click(screen.getByText("go-appointments"));

    await user.click(screen.getByRole("button", { name: /Edit Omar Yusuf's appointment/ }));
    const edit = screen.getByRole("region", { name: "Edit appointment" });
    const doctorSelect = field(edit, /^Doctor/) as unknown as HTMLSelectElement;
    expect(doctorSelect.selectedOptions[0].text).toContain("Layla Ismail");
    expect(doctorSelect.selectedOptions[0].text).toContain("(Inactive)");
    type(edit, /^Reason for visit/, "Follow-up notes");
    await user.click(within(edit).getByRole("button", { name: "Save changes" }));
    expect(screen.getByText(/Appointment updated: Omar Yusuf with Dr. Layla Ismail/)).toBeInTheDocument();

    // Moving it to another time is refused until another doctor is chosen.
    await user.click(screen.getByRole("button", { name: /Edit Omar Yusuf's appointment/ }));
    const again = screen.getByRole("region", { name: "Edit appointment" });
    type(again, /^Time/, "11:00");
    await user.click(within(again).getByRole("button", { name: "Save changes" }));
    expect(field(again, /^Doctor/)).toHaveAccessibleDescription(expect.stringContaining("This doctor is inactive"));
    pick(again, /^Doctor/, /Amina Yusuf/);
    await user.click(within(again).getByRole("button", { name: "Save changes" }));
    expect(screen.getByText(/Appointment updated: Omar Yusuf with Dr. Amina Yusuf .* at 11:00 AM/)).toBeInTheDocument();
  });
});

describe("Staff page", () => {
  it("U11. adds, edits, searches, deactivates and deletes a staff member", async () => {
    const user = userEvent.setup();
    render(<App start="staff" />);
    expect(screen.getByText("7 staff members")).toBeInTheDocument();

    await user.click(screen.getAllByRole("button", { name: /Add Staff/ })[0]);
    let form = screen.getByRole("region", { name: "Add staff member" });
    await user.click(within(form).getByRole("button", { name: "Add staff member" }));
    expect(within(form).getByRole("alert")).toHaveTextContent("Please correct the 5 highlighted fields below.");
    type(form, /^Full name/, "Asha Nur");
    type(form, /^Job title/, "Receptionist");
    type(form, /^Department/, "Front Desk");
    type(form, /^Email/, "asha.nur@example.com");
    type(form, /^Phone number/, "+000 555 0399");
    await user.click(within(form).getByRole("button", { name: "Add staff member" }));
    expect(screen.getByText("Asha Nur was added to the staff list.")).toBeInTheDocument();
    expect(screen.getByText("8 staff members")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Edit Asha Nur" }));
    form = screen.getByRole("region", { name: "Edit staff member" });
    type(form, /^Job title/, "Front Desk Lead");
    await user.click(within(form).getByRole("button", { name: "Save changes" }));
    expect(screen.getByRole("rowheader", { name: /Asha Nur/ })).toHaveTextContent("Front Desk Lead");

    await user.type(screen.getByRole("searchbox", { name: /Search staff/ }), "lead");
    expect(screen.getByText("1 of 8 staff members")).toBeInTheDocument();
    await user.clear(screen.getByRole("searchbox", { name: /Search staff/ }));

    await user.click(screen.getByRole("button", { name: "Deactivate Asha Nur" }));
    await user.click(within(screen.getByRole("dialog", { name: "Deactivate this staff member?" })).getByRole("button", { name: "Deactivate" }));
    await user.selectOptions(screen.getByLabelText("Filter by employment status"), "inactive");
    expect(screen.getByText("2 of 8 staff members")).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Filter by employment status"), "all");

    await user.click(screen.getByRole("button", { name: "Delete Asha Nur" }));
    await user.click(within(screen.getByRole("dialog", { name: "Delete this staff member?" })).getByRole("button", { name: "Delete staff member" }));
    expect(screen.getByText("7 staff members")).toBeInTheDocument();
  });

  it("U12. a duplicate staff email is explained under Email", async () => {
    const user = userEvent.setup();
    render(<App start="staff" />);
    await user.click(screen.getByRole("button", { name: "Edit Hibo Aden" }));
    const form = screen.getByRole("region", { name: "Edit staff member" });
    type(form, /^Email/, "nimco.farah@example.com");
    await user.click(within(form).getByRole("button", { name: "Save changes" }));
    expect(field(form, /^Email/)).toHaveAccessibleDescription(expect.stringContaining("Another staff member already uses this email address."));
  });
});

describe("Dashboard and navigation", () => {
  it("U13. the dashboard's doctor count and care-team panel follow the shared store", async () => {
    const user = userEvent.setup();
    render(<App start="dashboard" />);
    expect(availableDoctors()).toHaveTextContent("5");
    expect(screen.getByRole("link", { name: "All doctors ↗" })).toHaveAttribute("href", "/doctors");
    expect(screen.getByRole("link", { name: "All staff ↗" })).toHaveAttribute("href", "/staff");
    expect(screen.getByText("5 active of 7 profiles")).toBeInTheDocument();

    await user.click(screen.getByText("go-doctors"));
    await user.click(screen.getByRole("button", { name: "Deactivate Dr. Zeynep Kaya" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Deactivate doctor" }));
    await user.click(screen.getByText("go-dashboard"));
    expect(availableDoctors()).toHaveTextContent("4");
    expect(screen.queryByText("Dr. Zeynep Kaya")).not.toBeInTheDocument();
  });

  it("U14. the sidebar links to Doctors and Staff and highlights the current page", () => {
    render(<NavList pathname="/doctors" />);
    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(within(nav).getByRole("link", { name: /Doctors/ })).toHaveAttribute("href", "/doctors");
    expect(within(nav).getByRole("link", { name: /Doctors/ })).toHaveAttribute("aria-current", "page");
    expect(within(nav).getByRole("link", { name: /Staff/ })).toHaveAttribute("href", "/staff");
    expect(within(nav).getByRole("link", { name: /Patients/ })).toHaveAttribute("href", "/patients");
    expect(within(nav).getByRole("link", { name: /Appointments/ })).toHaveAttribute("href", "/appointments");
  });
});
