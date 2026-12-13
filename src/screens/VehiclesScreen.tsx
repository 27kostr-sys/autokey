import React, { useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { KeySystem } from "../progression";
import { Vehicle, deleteVehicle, saveVehicle, searchVehicles } from "../db";
import { decodeVin } from "../vin";
import { Btn, C, Chips, Field, KeyDiagram, s } from "../ui";
import VinScanner from "../VinScanner";

type Form = Omit<Vehicle, "yearFrom" | "yearTo"> & { yearFrom: string; yearTo: string };

const empty: Form = {
  make: "", model: "", yearFrom: "", yearTo: "", keySystemId: null, keyType: "",
  chip: "", fccId: "", programming: "", obdLocation: "", tools: "", notes: "",
};

const NONE = { id: -1, name: "None" } as KeySystem;

export default function VehiclesScreen({ systems, version, onChanged, onOpenProgression }: {
  systems: KeySystem[]; version: number; onChanged: () => void;
  onOpenProgression: (systemId: number) => void;
}) {
  const [q, setQ] = useState("");
  const [year, setYear] = useState("");
  const [vin, setVin] = useState("");
  const [vinMsg, setVinMsg] = useState("");
  const [form, setForm] = useState<Form | null>(null);
  const [viewing, setViewing] = useState<Vehicle | null>(null);
  const [scanFor, setScanFor] = useState<"search" | "form" | null>(null);

  const results = useMemo(
    () => searchVehicles(q, Number(year) || undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [q, year, version]
  );
  const sysById = (id: number | null) => systems.find(x => x.id === id) ?? null;
  const set = (k: keyof Form) => (t: string) => setForm(f => (f ? { ...f, [k]: t } : f));

  async function runVin(forForm: boolean, vinText: string = vin) {
    setVinMsg("Decoding…");
    const r = await decodeVin(vinText);
    if (r.error) return setVinMsg(r.error);
    setVinMsg(`${r.year ?? ""} ${r.make} ${r.model} ${r.trim}`.trim());
    if (forForm) {
      setForm(f => f && {
        ...f, make: r.make || f.make, model: r.model || f.model,
        yearFrom: r.year ? String(r.year) : f.yearFrom, yearTo: r.year ? String(r.year) : f.yearTo,
      });
    } else {
      setQ(`${r.make} ${r.model}`.trim()); // search what's on file for it
      if (r.year) setYear(String(r.year));
    }
  }


  const scanner = (
    <VinScanner
      visible={scanFor !== null}
      onClose={() => setScanFor(null)}
      onVin={v => { const target = scanFor; setVin(v); runVin(target === "form", v); }}
    />
  );

  // ---------- Add / edit ----------
  if (form) {
    return (
      <ScrollView style={s.screen} contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
        <Text style={s.h1}>{form.id ? "Edit vehicle" : "Add vehicle"}</Text>
        <Field label="VIN (fills year/make/model)" value={vin} onChange={setVin} caps />
        <View style={[s.row, { marginTop: 8, gap: 8 }]}>
          <View style={{ flex: 1 }}><Btn ghost title="Scan VIN" onPress={() => setScanFor("form")} /></View>
          <View style={{ flex: 1 }}><Btn ghost title="Decode VIN" onPress={() => runVin(true)} /></View>
        </View>
        {scanner}
        {!!vinMsg && <Text style={[s.dim, { marginTop: 6 }]}>{vinMsg}</Text>}

        <Field label="Make" value={form.make} onChange={set("make")} />
        <Field label="Model" value={form.model} onChange={set("model")} />
        <View style={[s.row, { gap: 8 }]}>
          <View style={{ flex: 1 }}><Field label="Year from" value={form.yearFrom} onChange={set("yearFrom")} numeric /></View>
          <View style={{ flex: 1 }}><Field label="Year to" value={form.yearTo} onChange={set("yearTo")} numeric /></View>
        </View>

        <Text style={s.label}>Key system</Text>
        <Chips
          items={[NONE, ...systems]}
          selected={sysById(form.keySystemId) ?? NONE}
          onSelect={x => setForm(f => f && { ...f, keySystemId: x.id === -1 ? null : x.id! })}
          label={x => x.name}
        />

        <Field label="Key type" value={form.keyType} onChange={set("keyType")} placeholder="Transponder, remote head, prox…" />
        <Field label="Chip" value={form.chip} onChange={set("chip")} />
        <Field label="FCC ID" value={form.fccId} onChange={set("fccId")} caps />
        <Field label="Programming (OBP steps, tool, PIN needed?)" value={form.programming} onChange={set("programming")} multiline />
        <Field label="OBD port location" value={form.obdLocation} onChange={set("obdLocation")} />
        <Field label="Tools (Lishi, decoder, etc.)" value={form.tools} onChange={set("tools")} />
        <Field label="Notes" value={form.notes} onChange={set("notes")} multiline />

        <View style={{ gap: 10, marginTop: 16 }}>
          <Btn title="Save" onPress={() => {
            const yf = Number(form.yearFrom), yt = Number(form.yearTo) || yf;
            if (!form.make.trim() || !form.model.trim() || !yf) return Alert.alert("Make, model and year are required.");
            saveVehicle({ ...form, yearFrom: Math.min(yf, yt), yearTo: Math.max(yf, yt) });
            onChanged(); setForm(null); setViewing(null);
          }} />
          <Btn ghost title="Cancel" onPress={() => setForm(null)} />
        </View>
      </ScrollView>
    );
  }

  // ---------- Detail ----------
  if (viewing) {
    const v = viewing;
    const ks = sysById(v.keySystemId);
    const rows: [string, string][] = [
      ["Key type", v.keyType], ["Chip", v.chip], ["FCC ID", v.fccId],
      ["Programming", v.programming], ["OBD port", v.obdLocation], ["Tools", v.tools], ["Notes", v.notes],
    ];
    return (
      <ScrollView style={s.screen} contentContainerStyle={s.pad}>
        <Pressable onPress={() => setViewing(null)}><Text style={{ color: C.accent, marginBottom: 10 }}>‹ Back</Text></Pressable>
        <Text style={s.h1}>{v.make} {v.model}</Text>
        <Text style={s.dim}>{v.yearFrom === v.yearTo ? v.yearFrom : `${v.yearFrom}–${v.yearTo}`}</Text>

        {ks && (
          <View style={[s.card, { marginTop: 12 }]}>
            <Text style={[s.text, { fontWeight: "700", marginBottom: 4 }]}>{ks.name}</Text>
            <Text style={[s.dim, { marginBottom: 8 }]}>
              {ks.keyBlank ? `${ks.keyBlank} · ` : ""}{ks.spaces} cuts · depths {ks.minDepth}-{ks.maxDepth}
              {ks.macs ? ` · MACS ${ks.macs}` : ""}
            </Text>
            <KeyDiagram sys={ks} />
            <View style={{ marginTop: 10 }}>
              <Btn title="Open in Progression" onPress={() => onOpenProgression(ks.id!)} />
            </View>
          </View>
        )}

        {rows.filter(([, val]) => val).map(([k, val]) => (
          <View key={k} style={{ marginTop: 12 }}>
            <Text style={s.dim}>{k}</Text>
            <Text style={s.text}>{val}</Text>
          </View>
        ))}

        <View style={{ gap: 10, marginTop: 20 }}>
          <Btn ghost title="Edit" onPress={() =>
            setForm({ ...v, yearFrom: String(v.yearFrom), yearTo: String(v.yearTo) })} />
          <Btn ghost title="Copy as new (other years)" onPress={() =>
            setForm({ ...v, id: undefined, yearFrom: "", yearTo: "" })} />
          <Btn danger title="Delete" onPress={() =>
            Alert.alert("Delete this vehicle?", "", [
              { text: "Cancel", style: "cancel" },
              { text: "Delete", style: "destructive", onPress: () => { deleteVehicle(v.id!); onChanged(); setViewing(null); } },
            ])} />
        </View>
      </ScrollView>
    );
  }

  // ---------- Search ----------
  return (
    <ScrollView style={s.screen} contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
      <Text style={s.h1}>Vehicles</Text>
      <View style={[s.row, { gap: 8 }]}>
        <View style={{ flex: 3 }}><Field label="Make, model, FCC ID or chip" value={q} onChange={setQ} /></View>
        <View style={{ flex: 1 }}><Field label="Year" value={year} onChange={setYear} numeric /></View>
      </View>
      <View style={[s.row, { gap: 8, alignItems: "flex-end" }]}>
        <View style={{ flex: 1 }}><Field label="Or VIN" value={vin} onChange={setVin} caps /></View>
        <Btn ghost title="Scan" onPress={() => setScanFor("search")} />
        <Btn ghost title="Look up" onPress={() => runVin(false)} />
      </View>
      {scanner}
      {!!vinMsg && <Text style={[s.dim, { marginTop: 6 }]}>{vinMsg}</Text>}

      <View style={{ marginVertical: 14 }}>
        <Btn title="+ Add vehicle" onPress={() => setForm({ ...empty })} />
      </View>

      {results.map(v => (
        <Pressable key={v.id} onPress={() => setViewing(v)} style={s.card}>
          <Text style={[s.text, { fontWeight: "700" }]}>{v.make} {v.model}</Text>
          <Text style={s.dim}>
            {v.yearFrom === v.yearTo ? v.yearFrom : `${v.yearFrom}–${v.yearTo}`}
            {sysById(v.keySystemId) ? ` · ${sysById(v.keySystemId)!.name}` : ""}
            {v.fccId ? ` · ${v.fccId}` : ""}
          </Text>
        </Pressable>
      ))}
      {!results.length && (
        <Text style={s.dim}>
          {q || year ? "Nothing on file yet. Add it after the job so it's here next time." : "No vehicles yet."}
        </Text>
      )}
    </ScrollView>
  );
}
