import { describe, expect, it } from "vitest";
import { previewNetwork, previewWaypoints } from "@/lib/preview";
import { previewIncidents, previewLaphar } from "@/lib/preview-rev12";
import { buildTargets, filterIncidents, filterLaphar, filterNetwork, filterWaypoints, toScope } from "@/lib/targets";

const net = previewNetwork("bersenjata");
const targets = buildTargets(net, previewIncidents("bersenjata"));
const by = (label: string) => targets.find((t) => t.label === label)!;

describe("sasaran prioritas", () => {
  it("memisahkan perorangan & organisasi, termasuk pelaku di luar jaringan", () => {
    expect(by("Joko Sembada").type).toBe("person");
    expect(by("Kelompok Garda Utara").type).toBe("organization");
    expect(by("Pok Rajawali")).toMatchObject({ type: "organization", nodeId: null });
  });
  it("organisasi membawa anggota yang terhubung", () => {
    expect(by("Kelompok Garda Utara").names).toContain("Joko Sembada");
  });
  it("setiap sumber data menemukan sasaran fiktif", () => {
    const person = toScope([by("Kapten Arif (alias Elang)")]);
    expect(filterWaypoints(previewWaypoints("bersenjata"), person).length).toBeGreaterThan(0);
    expect(filterLaphar(previewLaphar("bersenjata"), person).length).toBeGreaterThan(0);
    expect(filterNetwork(net, person).nodes.length).toBeLessThan(net.nodes.length);
    const org = toScope([by("Kelompok Garda Utara")]);
    const incidents = previewIncidents("bersenjata");
    expect(filterIncidents(incidents, org).length).toBeGreaterThan(0);
    expect(filterIncidents(incidents, org).length).toBeLessThan(incidents.length);
  });
});
