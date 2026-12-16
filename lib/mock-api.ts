/**
 * Mode UI (data fiktif, tanpa login & database, perubahan tidak disimpan).
 *
 * Di mode ini browser TIDAK memanggil Route Handler `/api/*` sama sekali: setiap pembacaan dijawab langsung
 * dari data fiktif di lib/preview*.ts, dan setiap penulisan ditolak di client. UI tetap tampil penuh walau
 * server API sedang bermasalah. Backend nyata (LENSA_BACKEND=1) memakai fetch ke Route Handler seperti biasa.
 */
import { opsDate } from "@/lib/metrics";
import type { Front, LapharItemDto, ReportDetailDto, Source } from "@/lib/domain";
import { FRONTS, SOURCES, THREAT_LEVELS } from "@/lib/domain";
import { toCsv } from "@/lib/csv";
import { sessionAttachments, sessionId, sessionLaphar, sessionReports } from "@/lib/session-store";
import { lapharCreate } from "@/lib/validation";
import { findPreviewReport, PREVIEW_EXPORTER, PREVIEW_FRONT_COUNTS, previewBangsitSnapshot, previewIntelOverview, previewKpi, reportPdfInput } from "@/lib/preview-api";
import { previewAudit, previewEntries, previewNetwork, previewNotifications, previewProfileDetail, previewProfiles, previewReports, previewUsers, previewWaypoints } from "@/lib/preview";
import { previewBangsitList, previewIncidents, previewLaphar } from "@/lib/preview-rev12";

/** Diisi saat build dari LENSA_BACKEND (next.config.ts → env). Default: mode UI. */
export const UI_MODE = process.env.LENSA_UI_MODE !== "0";

export const UI_MODE_WRITE_MESSAGE = "Mode UI: data fiktif, perubahan tidak disimpan (tidak ada database).";

export class MockApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

const isFront = (v: string | null): v is Front => !!v && (FRONTS as readonly string[]).includes(v);

function front(p: URLSearchParams): Front {
  const f = p.get("front");
  if (!isFront(f)) throw new MockApiError("Parameter front tidak valid.", 400);
  return f;
}

function route(path: string, p: URLSearchParams): unknown {
  const seg = path.replace(/^\/api\//, "").split("/");
  switch (seg[0]) {
    case "intel": {
      if (seg[1] === "counts") return PREVIEW_FRONT_COUNTS;
      const raw = p.get("sources");
      const sources = (raw ? raw.split(",") : [...SOURCES]).filter((s): s is Source => (SOURCES as readonly string[]).includes(s));
      return previewIntelOverview(front(p), sources, (p.get("q") ?? "").trim());
    }
    case "network":
      return previewNetwork(front(p));
    case "movement":
      if (seg[1] === "waypoints") return previewWaypoints(front(p));
      break;
    case "profiling": {
      if (seg[1]) {
        for (const f of FRONTS) {
          const d = previewProfileDetail(f, seg[1]);
          if (d) return d;
        }
        throw new MockApiError("Data tidak ditemukan.", 404);
      }
      const t = p.get("q")?.toLowerCase();
      const threat = p.get("threat");
      const level = threat && (THREAT_LEVELS as readonly string[]).includes(threat) ? threat : null;
      return previewProfiles(front(p)).filter(
        (x) => (!level || x.threatLevel === level) && (!t || x.fullName.toLowerCase().includes(t) || x.aliases.some((a) => a.toLowerCase().includes(t))),
      );
    }
    case "reports":
      if (seg[1]) {
        const d = findReport(seg[1]);
        if (!d) throw new MockApiError("Data tidak ditemukan.", 404);
        return d;
      }
      return [...sessionReports.filter((r) => r.front === front(p)), ...previewReports(front(p))];
    case "admin":
      if (seg[1] === "users") return previewUsers();
      if (seg[1] === "audit") return previewAudit((p.get("action") ?? undefined) as Parameters<typeof previewAudit>[0], p.get("q") ?? undefined);
      break;
    case "notifications":
      return previewNotifications();
    case "attachments":
      return sessionAttachments(p.get("resourceType") ?? "", p.get("resourceId") ?? "");
    case "laphar":
      return [...sessionLaphar.filter((i) => i.front === front(p)), ...previewLaphar(front(p))];
    case "incidents":
      return previewIncidents(front(p));
    case "kpi": {
      const body = previewKpi(Object.fromEntries(p));
      if (!body) throw new MockApiError("Parameter periode/cakupan tidak valid.", 400);
      return body;
    }
    case "bangsit": {
      if (seg[1] === "snapshot") {
        const body = previewBangsitSnapshot(Object.fromEntries(p));
        if (!body) throw new MockApiError("Parameter periode/cakupan tidak valid.", 400);
        return body;
      }
      return previewBangsitList();
    }
  }
  throw new MockApiError("Data tidak tersedia di mode UI.", 404);
}

/** Jawab GET `/api/...` dari data fiktif (tanpa jaringan). */
export async function mockGet<T>(url: string): Promise<T> {
  const u = new URL(url, "http://ui.local");
  // Salinan dalam: komponen boleh memodifikasi hasil tanpa merusak cache fixture.
  return structuredClone(route(u.pathname, u.searchParams)) as T;
}

const findReport = (id: string) => sessionReports.find((r) => r.id === id) ?? findPreviewReport(id);

/**
 * Penulisan di mode UI: ditolak (tidak ada database), kecuali laporan harian & butir laporan baru yang
 * disimpan sementara di memori supaya detail beserta foto/videonya bisa dilihat.
 */
export async function mockWrite(method?: string, url?: string, body?: unknown): Promise<unknown> {
  if (method === "POST" && url === "/api/reports") {
    const b = body as Pick<ReportDetailDto, "front" | "reportDate" | "classification">;
    const now = new Date().toISOString();
    const content = "Draft laporan (simpanan sementara mode UI).";
    const report: ReportDetailDto = { ...b, id: sessionId(), status: "draft", content, summary: null, approvedAt: null, createdAt: now, updatedAt: now, versions: [{ version: 1, createdAt: now, status: "draft", content, summary: null }] };
    sessionReports.unshift(report);
    return { id: report.id };
  }
  if (method === "POST" && url === "/api/laphar") {
    const parsed = lapharCreate.safeParse(body);
    if (!parsed.success) throw new MockApiError(parsed.error.issues[0]?.message ?? "Input tidak valid.", 400);
    const d = parsed.data;
    const item: LapharItemDto = {
      id: sessionId(), reportDate: d.reportDate, front: d.front, teamCluster: d.source, officerCode: d.officerCode,
      informant: d.informant ?? null, keyFigure: d.keyFigure ?? null, substancePrimary: d.substancePrimary, substances: d.substances,
      substanceNote: d.substanceNote ?? null, summary: d.summary, remarks: d.remarks ?? null, locationName: d.locationName ?? null,
      source: d.source, classification: d.classification, status: d.submit ? "submitted" : "draft",
      forwardedAt: null, forwardedTo: null, createdAt: new Date().toISOString(),
    };
    sessionLaphar.unshift(item);
    return { id: item.id };
  }
  throw new MockApiError(UI_MODE_WRITE_MESSAGE, 403);
}

/** Unduh berkas yang dibuat di browser (pengganti tautan unduhan `/api/...` di mode UI). */
export function downloadBlob(data: BlobPart, type: string, filename: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const today = () => opsDate(new Date());

/** Unduhan `/api/...` (CSV/PDF) dibuat di browser dari data fiktif. */
export async function mockDownload(url: string): Promise<void> {
  const u = new URL(url, "http://ui.local");
  const p = u.searchParams;
  const path = u.pathname;
  if (path === "/api/export/intel") {
    const f = front(p);
    const rows = previewEntries(f).map((e) => [e.created_at, e.panel, e.front, e.source, e.classification, e.reliability, e.info_quality, e.title]);
    return downloadBlob(toCsv(["waktu", "panel", "front", "sumber", "klasifikasi", "reliabilitas", "kualitas_info", "judul"], rows), "text/csv;charset=utf-8", `intel-${f}-${today()}.csv`);
  }
  if (path === "/api/admin/audit/export") {
    const page = previewAudit((p.get("action") ?? undefined) as Parameters<typeof previewAudit>[0], p.get("q") ?? undefined);
    const rows = page.rows.map((r) => [r.createdAt, r.userName, r.action, r.resourceType, r.resourceId, r.ipAddress]);
    return downloadBlob(toCsv(["waktu", "pengguna", "aksi", "sumber_daya", "id_sumber_daya", "ip"], rows), "text/csv;charset=utf-8", `audit-${today()}.csv`);
  }
  const pdf = path.match(/^\/api\/reports\/([^/]+)\/pdf$/);
  if (pdf) {
    const report = findReport(pdf[1]);
    if (!report) throw new MockApiError("Data tidak ditemukan.", 404);
    const { renderPdf } = await import("@/lib/pdf-render");
    const bytes = await renderPdf(reportPdfInput(report, PREVIEW_EXPORTER));
    return downloadBlob(bytes as BlobPart, "application/pdf", `laporan-${report.front}-${report.reportDate}.pdf`);
  }
  throw new MockApiError("Unduhan tidak tersedia di mode UI.", 404);
}
