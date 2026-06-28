import Link from "next/link";
import {
  Activity,
  Bell,
  Bot,
  BriefcaseBusiness,
  ClipboardCheck,
  FileText,
  Home,
  Map,
  MessageSquareText,
  PackageCheck,
  Radar,
  ShieldCheck
} from "lucide-react";
import clsx from "clsx";

type ShellVariant = "default" | "employee" | "admin";

const defaultNav = [
  { href: "/", label: "首页", icon: Home },
  { href: "/verify", label: "规则核验", icon: Radar },
  { href: "/knowledge", label: "知识库", icon: MessageSquareText },
  { href: "/watchlist", label: "规则监控", icon: Bot },
  { href: "/rules", label: "规则条目", icon: FileText },
  { href: "/impact", label: "影响地图", icon: Map },
  { href: "/release", label: "发布包", icon: PackageCheck }
];

const employeeNav = [
  { href: "/", label: "选择入口", icon: Home },
  { href: "/verify", label: "差旅自助", icon: BriefcaseBusiness },
  { href: "/employee/handbook", label: "员工手册", icon: FileText },
  { href: "/employee/knowledge", label: "规则问答", icon: MessageSquareText },
  { href: "/employee/expense-pack", label: "材料清单", icon: ClipboardCheck }
];

const adminNav = [
  { href: "/", label: "选择入口", icon: Home },
  { href: "/admin/verify", label: "异常复核", icon: Radar },
  { href: "/admin/knowledge", label: "知识库", icon: MessageSquareText },
  { href: "/admin/watchlist", label: "规则监控", icon: Bot },
  { href: "/admin/rules", label: "规则条目", icon: FileText },
  { href: "/admin/impact", label: "影响地图", icon: Map },
  { href: "/admin/release", label: "发布包", icon: PackageCheck }
];

function getNav(variant: ShellVariant) {
  if (variant === "employee") return employeeNav;
  if (variant === "admin") return adminNav;
  return defaultNav;
}

function NavItem({
  href,
  label,
  icon: Icon,
  active
}: {
  href: string;
  label: string;
  icon: typeof Home;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      className={clsx(
        "flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold transition",
        active
          ? "bg-ink text-white shadow-lg shadow-slate-900/15"
          : "text-slate-600 hover:bg-white/80 hover:text-ink"
      )}
    >
      <Icon size={18} />
      {label}
    </Link>
  );
}

export function AppShell({
  children,
  active = "/",
  variant = "default"
}: {
  children: React.ReactNode;
  active?: string;
  variant?: ShellVariant;
}) {
  const nav = getNav(variant);
  const headerTitle =
    variant === "employee"
      ? "员工差旅自助服务"
      : variant === "admin"
        ? "差旅规则管理后台"
        : "企业内部中台";
  const headerSubtitle =
    variant === "employee"
      ? "查询规定、上传材料、生成报销单"
      : variant === "admin"
        ? "维护规则、复核异常、确认知识更新"
        : "把外部规则变化转成内部处理清单";

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[280px_minmax(0,1fr)]">
      <aside className="hidden min-h-screen border-r border-white/70 bg-white/72 backdrop-blur-xl lg:block">
        <div className="sticky top-0 flex h-screen flex-col p-5">
          <Link href="/" className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white/90 p-3">
            <span className="grid h-12 w-12 place-items-center rounded-xl bg-ink text-white">
              <Radar size={24} />
            </span>
            <span>
              <span className="block text-xs font-semibold text-slate-500">商旅规则运营</span>
              <span className="block text-base font-bold leading-6 text-ink">智行天下商旅智能体</span>
            </span>
          </Link>

          <nav className="mt-5 grid gap-1">
            {nav.map((item) => (
              <NavItem key={item.href} {...item} active={active === item.href} />
            ))}
          </nav>

          <div className="mt-auto grid gap-3">
            <div className="rounded-xl border border-sky-100 bg-sky-50/80 p-4">
              <div className="flex items-center gap-2 text-sm font-bold text-sky-800">
                <Activity size={17} />
                智能体运行状态
              </div>
              <div className="mt-3 grid gap-2 text-sm text-slate-650">
                <div className="flex items-center justify-between">
                  <span>小宿检索</span>
                  <span className="font-bold text-sky-700">可兜底</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>规则判断</span>
                  <span className="font-bold text-emerald-700">已启用</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>发布状态</span>
                  <span className="font-bold text-amber-700">待确认</span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-3 text-sm font-bold text-amber-800">
              <ClipboardCheck size={17} />
              待负责人确认
            </div>
          </div>
        </div>
      </aside>

      <div className="min-w-0 overflow-x-hidden">
        <header className="sticky top-0 z-40 border-b border-white/70 bg-white/72 backdrop-blur-xl">
          <div className="section-shell flex min-h-16 items-center justify-between gap-4 py-3">
            <Link href="/" className="flex min-w-0 items-center gap-3 lg:hidden">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-ink text-white">
                <Radar size={20} />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-xs font-semibold text-slate-500">商旅规则运营</span>
                <span className="block truncate text-sm font-bold text-ink">智行天下商旅智能体</span>
              </span>
            </Link>

            <div className="hidden min-w-0 lg:block">
              <p className="text-xs font-semibold text-slate-500">{headerTitle}</p>
              <p className="text-sm font-bold text-ink">{headerSubtitle}</p>
            </div>

            <div className="hidden items-center gap-2 lg:flex">
              <span className="status-chip">
                <ShieldCheck size={15} />
                规则判断在线
              </span>
              <span className="status-chip">
                <Bell size={15} />
                3 项待确认
              </span>
            </div>
          </div>
          <nav className="section-shell flex gap-2 overflow-x-auto pb-3 lg:hidden">
            {nav.map((item) => (
              <NavItem key={item.href} {...item} active={active === item.href} />
            ))}
          </nav>
        </header>

        <main className="min-w-0">{children}</main>
      </div>
    </div>
  );
}
