import { AppShell } from "@/components/AppShell";
import { EmployeeExpensePackCurrent } from "@/components/EmployeeExpensePackCurrent";

export default function EmployeeExpensePackPage() {
  return (
    <AppShell active="/employee/expense-pack" variant="employee">
      <section className="section-shell grid gap-5 py-10">
        <EmployeeExpensePackCurrent />
      </section>
    </AppShell>
  );
}
