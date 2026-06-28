import { AppShell } from "@/components/AppShell";
import { EmployeeKnowledgeCurrent } from "@/components/EmployeeKnowledgeCurrent";

export default function EmployeeKnowledgePage() {
  return (
    <AppShell active="/employee/knowledge" variant="employee">
      <section className="section-shell grid gap-5 py-10">
        <EmployeeKnowledgeCurrent />
      </section>
    </AppShell>
  );
}
