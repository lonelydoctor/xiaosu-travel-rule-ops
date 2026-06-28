import type { AssessmentResult } from "@/lib/types";
import { Panel } from "./shared";

export function DisruptionEvidencePack({ result }: { result: AssessmentResult }) {
  const pack = result.expenseEvidencePack;
  return (
    <Panel title="航班异常证据包">
      <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
        <div className="rounded-lg border border-slate-200 bg-white/75 p-4">
          <h3 className="text-lg font-semibold">必需材料</h3>
          <ul className="mt-3 grid gap-2">
            {pack.required_documents.map((doc) => (
              <li key={doc} className="rounded-lg bg-slate-50 px-3 py-2 text-slate-700">{doc}</li>
            ))}
          </ul>
        </div>
        <div className="grid gap-4">
          <div className="rounded-lg border border-slate-200 bg-white/75 p-4">
            <h3 className="text-lg font-semibold">员工说明</h3>
            <p className="mt-2 leading-7 text-slate-650">{pack.employee_statement}</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white/75 p-4">
            <h3 className="text-lg font-semibold">客服话术</h3>
            <p className="mt-2 leading-7 text-slate-650">{pack.customer_service_script}</p>
          </div>
        </div>
      </div>
      <div className="mt-4 rounded-lg bg-rose-50 p-4 text-rose-800">
        升级条件：{pack.escalation_conditions.join(" / ")}
      </div>
    </Panel>
  );
}
