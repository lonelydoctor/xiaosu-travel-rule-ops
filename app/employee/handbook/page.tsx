import { AppShell } from "@/components/AppShell";
import handbookData from "@/data/knowledge/employee_travel_handbook.json";
import type { EmployeeTravelHandbook } from "@/lib/types";
import { BookOpenCheck, Building2, CalendarDays, ClipboardCheck, PlaneTakeoff } from "lucide-react";

const handbook = handbookData as EmployeeTravelHandbook;

export default function EmployeeHandbookPage() {
  const travelSections = handbook.sections.filter((section) =>
    ["handbook-purpose-scope", "handbook-platform-booking", "handbook-flight", "handbook-hotel", "handbook-disruption", "handbook-international-expense", "handbook-compliance"].includes(section.id)
  );

  return (
    <AppShell active="/employee/handbook" variant="employee">
      <section className="section-shell grid gap-5 py-10">
        <section className="surface-card rounded-2xl p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-sky-50 text-sky-700">
                <BookOpenCheck size={24} />
              </span>
              <div>
                <p className="text-sm font-bold text-sky-700">员工手册</p>
                <h1 className="mt-1 text-3xl font-bold text-ink">{handbook.title}</h1>
                <p className="mt-3 max-w-4xl leading-7 text-slate-600">
                  查看公司差旅相关制度，包括出差申请、平台预订、机票舱位、酒店差标、航班异常、国际差旅和票据合规要求。
                </p>
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white/82 px-4 py-3 text-sm font-bold text-slate-700">
              {handbook.version} · {handbook.effectiveDate} 生效
            </div>
          </div>
        </section>

        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="grid gap-5">
            <section className="surface-card rounded-2xl p-5">
              <div className="flex items-center gap-3">
                <PlaneTakeoff className="text-sky-700" size={22} />
                <h2 className="text-2xl font-bold text-ink">职级与出行标准</h2>
              </div>
              <div className="mt-4 grid gap-3 lg:grid-cols-3">
                {handbook.gradePolicy.map((item) => (
                  <article key={item.employeeLevel} className="rounded-xl border border-slate-200 bg-white/82 p-4">
                    <p className="text-sm font-bold text-slate-500">员工级别</p>
                    <h3 className="mt-1 text-xl font-bold text-ink">{item.employeeLevel}</h3>
                    <div className="mt-3 grid gap-2 text-sm leading-6 text-slate-650">
                      <p><span className="font-bold text-ink">机票：</span>{item.domesticFlightCabin}</p>
                      <p><span className="font-bold text-ink">酒店：</span>{item.hotelTierMax}</p>
                      <p><span className="font-bold text-ink">升级：</span>{item.approvalRequiredForUpgrade}</p>
                    </div>
                  </article>
                ))}
              </div>
            </section>

            <section className="grid gap-4">
              {travelSections.map((section) => (
                <article key={section.id} className="surface-card rounded-2xl p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-xl font-bold text-ink">{section.title}</h2>
                      <p className="mt-3 leading-7 text-slate-650">{section.policyText}</p>
                    </div>
                    <span className="rounded-full bg-sky-50 px-3 py-1 text-sm font-bold text-sky-700">
                      {section.requiredDocuments.length} 类材料
                    </span>
                  </div>
                  <div className="mt-4 grid gap-4 lg:grid-cols-3">
                    <div className="rounded-xl border border-slate-200 bg-white/82 p-4">
                      <p className="font-bold text-ink">员工需要做</p>
                      <ul className="mt-3 grid gap-2 text-sm leading-6 text-slate-600">
                        {section.employeeResponsibilities.map((item) => <li key={item}>· {item}</li>)}
                      </ul>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white/82 p-4">
                      <p className="font-bold text-ink">所需材料</p>
                      <ul className="mt-3 grid gap-2 text-sm leading-6 text-slate-600">
                        {section.requiredDocuments.map((item) => <li key={item}>· {item}</li>)}
                      </ul>
                    </div>
                    <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-4">
                      <p className="font-bold text-amber-950">例外情况</p>
                      <ul className="mt-3 grid gap-2 text-sm leading-6 text-amber-900">
                        {section.exceptions.map((item) => <li key={item}>· {item}</li>)}
                      </ul>
                    </div>
                  </div>
                </article>
              ))}
            </section>
          </div>

          <aside className="grid gap-5 self-start">
            <section className="surface-card rounded-2xl p-5">
              <div className="flex items-center gap-3">
                <Building2 className="text-sky-700" size={22} />
                <h2 className="text-xl font-bold text-ink">城市住宿差标</h2>
              </div>
              <div className="mt-4 grid gap-2">
                {Object.entries(handbook.cityHotelCaps).map(([city, cap]) => (
                  <div key={city} className="flex items-center justify-between rounded-xl border border-slate-200 bg-white/82 px-4 py-3">
                    <span className="font-bold text-slate-700">{city}</span>
                    <span className="font-bold text-ink">人民币 {cap}/晚</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="surface-card rounded-2xl p-5">
              <div className="flex items-center gap-3">
                <CalendarDays className="text-emerald-700" size={22} />
                <h2 className="text-xl font-bold text-ink">制度信息</h2>
              </div>
              <div className="mt-4 grid gap-3 text-sm leading-6 text-slate-650">
                <p><span className="font-bold text-ink">公司：</span>{handbook.companyName}</p>
                <p><span className="font-bold text-ink">负责人：</span>{handbook.ownerRole}</p>
                <p><span className="font-bold text-ink">确认角色：</span>{handbook.approvalRoles.join("、")}</p>
              </div>
            </section>

            <section className="surface-card rounded-2xl p-5">
              <div className="flex items-center gap-3">
                <ClipboardCheck className="text-amber-700" size={22} />
                <h2 className="text-xl font-bold text-ink">使用建议</h2>
              </div>
              <p className="mt-3 text-sm leading-6 text-slate-600">
                员工可以先查看本页制度，再回到差旅自助填写行程并询问规则助手。系统会把本手册、航司酒店规则和上传材料一起用于核验。
              </p>
            </section>
          </aside>
        </div>
      </section>
    </AppShell>
  );
}
