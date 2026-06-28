"use client";

import { BriefcaseBusiness, ShieldCheck } from "lucide-react";

export type WorkbenchRole = "employee" | "manager";

const roles: Array<{
  id: WorkbenchRole;
  title: string;
  description: string;
  icon: typeof BriefcaseBusiness;
}> = [
  {
    id: "employee",
    title: "员工入口",
    description: "问差旅规定、传行程单、填写报销单",
    icon: BriefcaseBusiness
  },
  {
    id: "manager",
    title: "管理员入口",
    description: "维护知识库、检查外部规则、审核异常单",
    icon: ShieldCheck
  }
];

export function RoleSegmentedControl({
  value,
  onChange
}: {
  value: WorkbenchRole;
  onChange: (role: WorkbenchRole) => void;
}) {
  return (
    <section className="surface-card rounded-2xl p-3">
      <div className="grid gap-2 md:grid-cols-2">
        {roles.map((role) => {
          const Icon = role.icon;
          const active = value === role.id;
          return (
            <button
              key={role.id}
              type="button"
              onClick={() => onChange(role.id)}
              className={`min-h-20 rounded-xl border px-4 py-3 text-left transition ${
                active
                  ? "border-sky-300 bg-sky-50 text-sky-950 shadow-sm"
                  : "border-slate-200 bg-white/72 text-slate-650 hover:border-sky-200"
              }`}
            >
              <div className="flex items-start gap-3">
                <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${active ? "bg-sky-600 text-white" : "bg-slate-50 text-slate-500"}`}>
                  <Icon size={20} />
                </span>
                <span>
                  <span className="block text-base font-bold">{role.title}</span>
                  <span className="mt-1 block text-sm leading-5 text-slate-500">{role.description}</span>
                </span>
              </div>
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-200 pt-3">
        {(value === "employee"
          ? ["自然语言问答", "行程单识别", "发票与材料核验", "报销单填写", "航班异常补材料"]
          : ["员工手册更新", "航司酒店规则检查", "异常单复核", "外部事实核查", "客服测试发布"]
        ).map((item) => (
          <span key={item} className="rounded-full bg-white px-3 py-1 text-xs font-bold text-slate-600">
            {item}
          </span>
        ))}
      </div>
    </section>
  );
}
