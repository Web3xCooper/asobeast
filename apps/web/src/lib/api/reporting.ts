import type {
  DashboardInput,
  DashboardLayoutInput,
  DashboardTemplate,
  ReportInput,
  ReportingCatalog,
  ReportingQueryInput,
  ReportingResult,
  StudioDashboard,
  StudioReport,
} from "@asobeast/shared";
import { apiFetch } from "./client";

const report = (id: string) => `/reports/${encodeURIComponent(id)}`;
const dashboard = (id: string) => `/dashboards/${encodeURIComponent(id)}`;
const json = (method: string, body: object): RequestInit => ({
  method,
  body: JSON.stringify(body),
});

export const reportingApi = {
  catalog: () => apiFetch<ReportingCatalog>("/reporting/catalog"),
  query: (body: ReportingQueryInput, signal?: AbortSignal) =>
    apiFetch<ReportingResult>("/reporting/query", {
      ...json("POST", body),
      signal,
    }),
  reports: () => apiFetch<StudioReport[]>("/reports"),
  createReport: (body: ReportInput) =>
    apiFetch<StudioReport>("/reports", json("POST", body)),
  updateReport: (id: string, body: ReportInput) =>
    apiFetch<StudioReport>(report(id), json("PUT", body)),
  duplicateReport: (id: string, name: string) =>
    apiFetch<StudioReport>(`${report(id)}/duplicate`, json("POST", { name })),
  deleteReport: (id: string) =>
    apiFetch<void>(report(id), { method: "DELETE" }),
  dashboards: () => apiFetch<StudioDashboard[]>("/dashboards"),
  createDashboard: (body: DashboardInput & { template?: DashboardTemplate }) =>
    apiFetch<StudioDashboard>("/dashboards", json("POST", body)),
  updateDashboard: (id: string, body: Partial<DashboardInput>) =>
    apiFetch<StudioDashboard>(dashboard(id), json("PATCH", body)),
  duplicateDashboard: (id: string, name: string) =>
    apiFetch<StudioDashboard>(
      `${dashboard(id)}/duplicate`,
      json("POST", { name }),
    ),
  deleteDashboard: (id: string) =>
    apiFetch<void>(dashboard(id), { method: "DELETE" }),
  saveLayout: (id: string, body: DashboardLayoutInput) =>
    apiFetch<StudioDashboard>(`${dashboard(id)}/layout`, json("PUT", body)),
};
