"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { apiPatch, apiPost } from "@/lib/client-api";
import type { Classification, Front, NetworkNodeDto } from "@/lib/domain";
import { NODE_TYPES } from "@/lib/validation";
import { btnPrimary, btnSecondary, Field, FormActions, FormError, inputCls, SourceTagFields, str } from "./fields";

export const NODE_TYPE_LABEL: Record<(typeof NODE_TYPES)[number], string> = {
  person: "Person (Individu)",
  organization: "Organization (Organisasi)",
  location: "Location (Lokasi)",
  event: "Event (Peristiwa)",
  asset: "Asset (Aset)",
};

export function NodeForm({ front, clearance, node, onDone }: { front: Front; clearance: Classification; node?: NetworkNodeDto; onDone: () => void }) {
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const m = useMutation({
    meta: { success: node ? "Node diperbarui." : "Node ditambahkan." },
    mutationFn: (fd: FormData) => {
      const body = {
        nodeType: str(fd, "nodeType"),
        label: str(fd, "label"),
        description: str(fd, "description"),
      };
      return node
        ? apiPatch(`/api/network/nodes/${node.id}`, { ...body, description: body.description ?? null })
        : apiPost("/api/network/nodes", {
            ...body,
            front,
            source: str(fd, "source"),
            classification: str(fd, "classification"),
            reliability: str(fd, "reliability"),
            infoQuality: str(fd, "infoQuality"),
          });
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["network", front] });
      await qc.invalidateQueries({ queryKey: ["intel"] });
      onDone();
    },
    onError: (e: Error) => setError(e.message),
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        m.mutate(new FormData(e.currentTarget));
      }}
      className="flex flex-col gap-gutter-md"
    >
      <Field label="Label Node">
        <input name="label" required maxLength={120} defaultValue={node?.label} autoFocus className={inputCls} placeholder="Contoh: Komando Sektor Utara" />
      </Field>
      <Field label="Tipe Node">
        <select name="nodeType" required defaultValue={node?.nodeType ?? "person"} className={inputCls}>
          {NODE_TYPES.map((t) => <option key={t} value={t}>{NODE_TYPE_LABEL[t]}</option>)}
        </select>
      </Field>
      <Field label="Deskripsi">
        <textarea name="description" rows={3} maxLength={2000} defaultValue={node?.description ?? ""} className={inputCls} />
      </Field>
      {!node && <SourceTagFields clearance={clearance} />}
      <FormError message={error} />
      <FormActions>
        <button type="button" onClick={onDone} className={btnSecondary}>Batal</button>
        <button type="submit" disabled={m.isPending} className={btnPrimary}>{m.isPending ? "Menyimpan…" : node ? "Simpan Perubahan" : "Tambah Node"}</button>
      </FormActions>
    </form>
  );
}
