"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { apiPost } from "@/lib/client-api";
import type { Classification, Front, NetworkNodeDto } from "@/lib/domain";
import { EDGE_TYPES } from "@/lib/validation";
import { btnPrimary, btnSecondary, Field, FormActions, FormError, inputCls, numOrUndef, SourceTagFields, str } from "./fields";

const EDGE_LABEL: Record<(typeof EDGE_TYPES)[number], string> = {
  affiliation: "Affiliation (Afiliasi)",
  communication: "Communication (Komunikasi)",
  financial: "Financial (Keuangan)",
  kinship: "Kinship (Kekerabatan)",
  command: "Command (Komando)",
};

export function EdgeForm({
  front,
  clearance,
  nodes,
  from,
  to,
  onDone,
}: {
  front: Front;
  clearance: Classification;
  nodes: NetworkNodeDto[];
  from?: string;
  to?: string;
  onDone: () => void;
}) {
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const m = useMutation({
    meta: { success: "Relasi ditambahkan." },
    mutationFn: (fd: FormData) =>
      apiPost("/api/network/edges", {
        front,
        sourceNode: str(fd, "sourceNode"),
        targetNode: str(fd, "targetNode"),
        edgeType: str(fd, "edgeType"),
        label: str(fd, "label"),
        weight: numOrUndef(fd, "weight") ?? 1,
        evidence: str(fd, "evidence"),
        source: str(fd, "source"),
        classification: str(fd, "classification"),
        reliability: str(fd, "reliability"),
        infoQuality: str(fd, "infoQuality"),
      }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["network", front] });
      await qc.invalidateQueries({ queryKey: ["intel"] });
      onDone();
    },
    onError: (e: Error) => setError(e.message),
  });

  const nodeOptions = nodes.map((n) => <option key={n.id} value={n.id}>{n.label}</option>);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        m.mutate(new FormData(e.currentTarget));
      }}
      className="flex flex-col gap-gutter-md"
    >
      <div className="grid grid-cols-2 gap-gutter-md">
        <Field label="Dari Node"><select name="sourceNode" required defaultValue={from ?? ""} className={inputCls}><option value="" disabled>Pilih…</option>{nodeOptions}</select></Field>
        <Field label="Ke Node"><select name="targetNode" required defaultValue={to ?? ""} className={inputCls}><option value="" disabled>Pilih…</option>{nodeOptions}</select></Field>
      </div>
      <div className="grid grid-cols-2 gap-gutter-md">
        <Field label="Tipe Relasi">
          <select name="edgeType" required className={inputCls}>{EDGE_TYPES.map((t) => <option key={t} value={t}>{EDGE_LABEL[t]}</option>)}</select>
        </Field>
        <Field label="Bobot (0,1–10)"><input name="weight" type="number" step="0.1" min="0.1" max="10" defaultValue="1" className={inputCls} /></Field>
      </div>
      <Field label="Label (opsional)"><input name="label" maxLength={120} className={inputCls} /></Field>
      <Field label="Bukti / Catatan"><textarea name="evidence" rows={2} maxLength={2000} className={inputCls} /></Field>
      <SourceTagFields clearance={clearance} />
      <FormError message={error} />
      <FormActions>
        <button type="button" onClick={onDone} className={btnSecondary}>Batal</button>
        <button type="submit" disabled={m.isPending} className={btnPrimary}>{m.isPending ? "Menyimpan…" : "Tambah Relasi"}</button>
      </FormActions>
    </form>
  );
}
