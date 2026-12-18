/** Cari, filter, urutkan, dan bagi halaman daftar pengguna (Manajemen User). Murni, tanpa React. */
import { CLASSIFICATION_META, TEAM_CLUSTER_META, type AdminUserDto, type Classification, type Front, type TeamCluster } from "@/lib/domain";

export type UserSortKey = "name" | "role" | "team" | "clearance" | "status";
export type UserStatus = "pending" | "active" | "inactive";
/** Nilai filter khusus "kosong" (tanpa peran / lintas tim / tanpa front). */
export const NONE = "__none";

export interface UserQuery {
  q: string;
  role: string;
  status: UserStatus | "";
  team: TeamCluster | typeof NONE | "";
  clearance: Classification | "";
  front: Front | typeof NONE | "";
  sort: UserSortKey;
  dir: "asc" | "desc";
  page: number;
  pageSize: number;
}

export const PAGE_SIZES = [10, 25, 50] as const;
export const DEFAULT_USER_QUERY: UserQuery = { q: "", role: "", status: "", team: "", clearance: "", front: "", sort: "status", dir: "asc", page: 1, pageSize: 10 };
export const FILTER_KEYS = ["q", "role", "status", "team", "clearance", "front"] as const satisfies readonly (keyof UserQuery)[];

export const userStatus = (u: Pick<AdminUserDto, "pending" | "isActive">): UserStatus => (u.pending ? "pending" : u.isActive ? "active" : "inactive");
const STATUS_ORDER: Record<UserStatus, number> = { pending: 0, active: 1, inactive: 2 };

/** Huruf kecil tanpa diakritik, agar "jose" menemukan "José". */
export const fold = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const collator = new Intl.Collator("id", { sensitivity: "base", numeric: true });

export function queryUsers(users: readonly AdminUserDto[], q: UserQuery, roleLabel: (id: string) => string) {
  const terms = fold(q.q.trim()).split(/\s+/).filter(Boolean);
  const filtered = users.filter((u) => {
    if (terms.length) {
      const hay = fold([u.fullName, u.email ?? "", u.unit ?? "", u.role ? roleLabel(u.role) : ""].join(" "));
      if (!terms.every((t) => hay.includes(t))) return false;
    }
    if (q.role && (q.role === NONE ? u.role !== "" : u.role !== q.role)) return false;
    if (q.status && userStatus(u) !== q.status) return false;
    if (q.team && (q.team === NONE ? u.teamCluster !== null : u.teamCluster !== q.team)) return false;
    if (q.clearance && u.clearance !== q.clearance) return false;
    if (q.front && (q.front === NONE ? u.frontAccess.length > 0 : !u.frontAccess.includes(q.front))) return false;
    return true;
  });

  // Nilai kosong (tanpa peran / lintas tim) selalu di akhir, apa pun arahnya.
  const key = (u: AdminUserDto): [boolean, string | number] => {
    switch (q.sort) {
      case "role": return [!u.role, u.role ? roleLabel(u.role) : ""];
      case "team": return [!u.teamCluster, u.teamCluster ? TEAM_CLUSTER_META[u.teamCluster].label : ""];
      case "clearance": return [false, CLASSIFICATION_META[u.clearance].level];
      case "status": return [false, STATUS_ORDER[userStatus(u)]];
      default: return [false, u.fullName];
    }
  };
  const sign = q.dir === "asc" ? 1 : -1;
  const rows = [...filtered].sort((a, b) => {
    const [ae, av] = key(a);
    const [be, bv] = key(b);
    if (ae !== be) return ae ? 1 : -1;
    const c = typeof av === "number" && typeof bv === "number" ? av - bv : collator.compare(String(av), String(bv));
    return c * sign || collator.compare(a.fullName, b.fullName);
  });

  const pages = Math.max(1, Math.ceil(rows.length / q.pageSize));
  const page = Math.min(Math.max(1, q.page), pages);
  const start = (page - 1) * q.pageSize;
  return { rows: rows.slice(start, start + q.pageSize), total: rows.length, page, pages, from: rows.length ? start + 1 : 0, to: Math.min(start + q.pageSize, rows.length) };
}

/** Nomor halaman ringkas: 1 … 4 5 6 … 12 */
export function pageList(page: number, pages: number): (number | "…")[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const set = new Set([1, pages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pages));
  const sorted = [...set].sort((a, b) => a - b);
  return sorted.flatMap((n, i) => (i && n - sorted[i - 1] > 1 ? (["…", n] as const) : ([n] as const)));
}
