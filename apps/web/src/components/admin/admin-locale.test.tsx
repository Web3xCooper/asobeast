import { SIMPLIFIED_CHINESE_LOCALE, SOURCE_LOCALE } from "@asobeast/shared";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createTranslator, NextIntlClientProvider } from "next-intl";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { clientMessagesOf } from "@/i18n/client-messages";
import { messagesOf } from "@/i18n/messages";
import { jobLabel, supportDetail } from "@/lib/admin-detail";
import { adminRecovery } from "@/lib/admin-recovery";
import { adminText, englishAdmin } from "@/lib/admin-text";
import { ApiError } from "@/lib/api";
import { adminKeys, authStatusOptions } from "@/lib/queries";
import {
  adminConversion,
  adminDepartureList,
} from "../../../e2e/admin-conversion-fixtures.mts";
import {
  ADMIN_OVERVIEW,
  CAPACITY_REPORT,
  PROXY_POOL_ON,
  SUPPORT_WORKSPACES,
  adminUserList,
  adminAppList,
  supportWorkspaceDetail,
  SUSPEND_REASON,
} from "../../../e2e/admin-fixtures.mts";
import { AdminAccessNotice } from "./AdminAccessNotice";
import { AdminApps } from "./AdminApps";
import { AppBulkActions } from "./AppBulkActions";
import { AdminCapacity } from "./AdminCapacity";
import { AdminConversion } from "./AdminConversion";
import { AdminHeader } from "./AdminHeader";
import { AdminNav } from "./AdminNav";
import { AdminOverview } from "./AdminOverview";
import { AdminUsers } from "./AdminUsers";
import { AdminWorkspaces } from "./AdminWorkspaces";
import { WorkspaceAccessLog } from "./workspace-sheet/WorkspaceAccessLog";
import { WorkspaceActions } from "./workspace-sheet/WorkspaceActions";
import { WorkspaceChecks } from "./workspace-sheet/WorkspaceChecks";
import { WorkspaceFacts } from "./workspace-sheet/WorkspaceFacts";
import { WorkspaceFailedJobs } from "./workspace-sheet/WorkspaceFailedJobs";
import { WorkspaceLimits } from "./workspace-sheet/WorkspaceLimits";
import { workspaceFacts } from "./workspace-sheet/workspace-facts";

vi.mock("next/navigation", () => ({ usePathname: () => "/admin" }));

it.each([
  [
    SIMPLIFIED_CHINESE_LOCALE,
    "管理后台",
    "概览",
    "转化分析",
    "队列面板",
    "近 7 天关键词检查",
    "12月28日",
  ],
  [
    SOURCE_LOCALE,
    "Admin",
    "Overview",
    "Conversion",
    "Queue dashboard",
    "Keyword checks, last week",
    "Dec 28",
  ],
] as const)(
  "renders admin navigation and checks from the %s client payload",
  async (locale, ...labels) => {
    const messages = await messagesOf(locale);
    const client = clientMessagesOf(messages);
    const errors = vi.fn();
    const html = renderToStaticMarkup(
      <NextIntlClientProvider
        locale={locale}
        messages={client}
        timeZone="UTC"
        onError={errors}
      >
        <AdminNav />
        <WorkspaceChecks
          days={[{ date: "2026-12-28", captured: 1234, unresolved: 0 }]}
        />
      </NextIntlClientProvider>,
    );
    for (const label of labels) expect(html).toContain(label);
    expect(html).toContain("1,234");
    expect(errors).not.toHaveBeenCalled();
    expect(client.admin).toEqual(messages.admin);
  },
);

function instance() {
  const query = new QueryClient();
  query.setQueryData(authStatusOptions.queryKey, {
    billing: true,
    authenticated: true,
    registrationOpen: false,
    setupRequired: false,
  });
  query.setQueryData(adminKeys.overview(), ADMIN_OVERVIEW);
  query.setQueryData(adminKeys.capacity(), CAPACITY_REPORT);
  query.setQueryData(adminKeys.proxyPool(), PROXY_POOL_ON);
  query.setQueryData(adminKeys.departures(), adminDepartureList(false));
  query.setQueryData(
    adminKeys.conversion(30),
    adminConversion(30, true, false),
  );
  query.setQueryData(
    adminKeys.conversion(90),
    adminConversion(90, true, false),
  );
  query.setQueryData(adminKeys.workspaces(), SUPPORT_WORKSPACES);
  query.setQueryData(adminKeys.users(), adminUserList(null, true));
  query.setQueryData(adminKeys.apps(), adminAppList(null, true));
  return query;
}

it.each([
  [
    SIMPLIFIED_CHINESE_LOCALE,
    "选择套餐",
    "试用转付费率",
    "转化漏斗",
    "按注册周分组",
    "代理池",
    "搜索工作区",
    "搜索账号",
    "搜索应用",
    "全选当前页应用",
    "已选 1 个应用",
    "批量编辑",
    "批量删除",
    "取消选择",
    "停用工作区",
    "核对账单",
    "每月 AI 调用次数",
    "检查关键词",
    "已禁止所有写入和按需操作",
    "美国",
  ],
  [
    SOURCE_LOCALE,
    "Choose a plan",
    "Trial to paid",
    "Funnel",
    "Weekly cohorts",
    "Proxy pool",
    "Search workspaces",
    "Search accounts",
    "Search apps",
    "Select all apps on this page",
    "Selected apps: 1",
    "Bulk edit",
    "Bulk delete",
    "Clear selection",
    "Suspended",
    "Reconcile billing",
    "AI calls per month",
    "check-keyword",
    "every write and on-demand action is now refused",
    "United States",
  ],
] as const)(
  "renders the six %s views and workspace details without missing messages",
  async (locale, ...labels) => {
    const workspace = supportWorkspaceDetail("ws_ana");
    if (!workspace) throw new Error("Expected a workspace fixture");
    const errors = vi.fn();
    const html = renderToStaticMarkup(
      <NextIntlClientProvider
        locale={locale}
        messages={clientMessagesOf(await messagesOf(locale))}
        timeZone="UTC"
        onError={errors}
      >
        <QueryClientProvider client={instance()}>
          <NuqsTestingAdapter>
            <AdminAccessNotice access="needs-plan" />
            <AdminHeader />
            <AdminOverview />
            <AdminConversion />
            <AdminCapacity />
            <AdminWorkspaces />
            <AdminUsers />
            <AdminApps />
            <AppBulkActions
              apps={adminAppList(null, true).items.slice(0, 1)}
              clear={vi.fn()}
            />
            <WorkspaceFacts workspace={workspace} />
            <WorkspaceLimits workspace={workspace} />
            <WorkspaceAccessLog entries={workspace.recentAccess} />
            <WorkspaceFailedJobs
              jobs={workspace.failedJobs}
              unavailable={false}
            />
            <WorkspaceActions workspace={workspace} billing />
          </NuqsTestingAdapter>
        </QueryClientProvider>
      </NextIntlClientProvider>,
    );
    expect(errors).not.toHaveBeenCalled();
    for (const label of [...labels, "Ana Apps", SUSPEND_REASON])
      expect(html.includes(label), label).toBe(true);
  },
);

async function chineseText() {
  const locale = SIMPLIFIED_CHINESE_LOCALE;
  const messages = clientMessagesOf(await messagesOf(locale));
  return adminText(
    locale,
    createTranslator({
      locale,
      messages,
      namespace: "admin",
      onError: (error) => {
        throw error;
      },
    }),
  );
}

it("localizes support details and keeps identifiers and unknown messages", async () => {
  const text = await chineseText();
  const detail = "queued 1234 apps, 10 keywords, 5 categories, 0 reviews";
  expect(supportDetail(detail, text)).toBe(
    "已加入队列：1,234 个应用、10 个关键词、5 个分类、0 条评论",
  );
  expect(supportDetail(detail, englishAdmin)).toBe(detail);
  expect(supportDetail("event evt_123 queued again", text)).toContain(
    "evt_123",
  );
  expect(supportDetail("upstream error X15", text)).toBe("upstream error X15");
  expect(jobLabel("future-task", text)).toBe("future-task");
  const workspace = supportWorkspaceDetail("ws_ana");
  if (!workspace) throw new Error("Expected a workspace fixture");
  const facts = workspaceFacts(
    { ...workspace, subscriptionStatus: "future_status" },
    text,
  );
  expect(facts.some((fact) => fact.value.includes("future status"))).toBe(true);
});

it("keeps the admin recovery action when translating refusals and retry delays", async () => {
  const text = await chineseText();
  const failure = (statusCode: number) =>
    new ApiError({
      statusCode,
      error: "Error",
      message: "Error",
      path: "/admin",
      timestamp: new Date().toISOString(),
      retryAfterSeconds: 120,
    });
  const closed = adminRecovery(failure(404), text);
  expect(closed.action).toEqual({
    kind: "link",
    href: "/settings",
    label: "打开设置",
  });
  expect(closed.body).toContain("404");
  const limited = adminRecovery(failure(429), text);
  expect(limited.action).toEqual({ kind: "retry" });
  expect(limited.body).toContain("分钟");
});

it.each([
  ["", "此实例暂无工作区"],
  ["?q=nonexistent", "没有符合筛选条件的工作区"],
])(
  "renders empty and filtered self-hosted views for %s",
  async (searchParams, expected) => {
    const query = instance();
    query.setQueryData(authStatusOptions.queryKey, {
      billing: false,
      authenticated: true,
      registrationOpen: false,
      setupRequired: false,
    });
    query.setQueryData(adminKeys.overview(), {
      ...ADMIN_OVERVIEW,
      billing: false,
    });
    query.setQueryData(
      adminKeys.conversion(30),
      adminConversion(30, false, true),
    );
    query.setQueryData(
      adminKeys.conversion(90),
      adminConversion(90, false, true),
    );
    query.setQueryData(adminKeys.workspaces(), []);
    const locale = SIMPLIFIED_CHINESE_LOCALE;
    const errors = vi.fn();
    const html = renderToStaticMarkup(
      <NextIntlClientProvider
        locale={locale}
        messages={clientMessagesOf(await messagesOf(locale))}
        timeZone="UTC"
        onError={errors}
      >
        <QueryClientProvider client={query}>
          <NuqsTestingAdapter searchParams={searchParams}>
            <AdminOverview />
            <AdminConversion />
            <AdminWorkspaces />
          </NuqsTestingAdapter>
        </QueryClientProvider>
      </NextIntlClientProvider>,
    );
    expect(errors).not.toHaveBeenCalled();
    for (const label of [expected, "激活情况", "没有新注册的工作区"])
      expect(html.includes(label), label).toBe(true);
    expect(html.includes("试用转付费率")).toBe(false);
  },
);
