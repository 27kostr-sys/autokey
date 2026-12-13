import React, { useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { KeySystem, formatPositions, parsePositions } from "../progression";
import { deleteKeySystem, saveKeySystem } from "../db";
import { Btn, Field, KeyDiagram, s } from "../ui";

type Form = {
  id?: number; name: string; keyBlank: string; spaces: string; minDepth: string; maxDepth: string;
  macs: string; door: string; ignition: string; trunk: string; notes: string;
};

const empty: Form = {
  name: "", keyBlank: "", spaces: "8", minDepth: "1", maxDepth: "4", macs: "0",
  door: "", ignition: "", trunk: "", notes: "",
};

function toForm(x: KeySystem): Form {
  return {
    id: x.id, name: x.name, keyBlank: x.keyBlank, spaces: String(x.spaces),
    minDepth: String(x.minDepth), maxDepth: String(x.maxDepth), macs: String(x.macs),
    door: formatPositions(x.doorPositions), ignition: formatPositions(x.ignitionPositions),
    trunk: formatPositions(x.trunkPositions), notes: x.notes,
  };
}

function fromForm(f: Form): KeySystem {
  const spaces = Math.max(1, Math.min(20, Number(f.spaces) || 1));
  return {
    id: f.id, name: f.name.trim(), keyBlank: f.keyBlank.trim(), spaces,
    minDepth: Number(f.minDepth) || 0, maxDepth: Number(f.maxDepth) || 0, macs: Number(f.macs) || 0,
    doorPositions: parsePositions(f.door, spaces),
    ignitionPositions: parsePositions(f.ignition, spaces),
    trunkPositions: parsePositions(f.trunk, spaces),
    notes: f.notes,
  };
}

export default function SystemsScreen({ systems, onChanged }: {
  systems: KeySystem[]; onChanged: () => void;
}) {
  const [form, setForm] = useState<Form | null>(null);
  const set = (k: keyof Form) => (t: string) => setForm(f => (f ? { ...f, [k]: t } : f));

  if (form) {
    const preview = fromForm(form);
    return (
      <ScrollView style={s.screen} contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
        <Text style={s.h1}>{form.id ? "Edit key system" : "New key system"}</Text>
        <Field label="Name" value={form.name} onChange={set("name")} placeholder="e.g. Ford 10-cut" />
        <Field label="Key blank / keyway" value={form.keyBlank} onChange={set("keyBlank")} caps />
        <View style={[s.row, { gap: 8 }]}>
          <View style={{ flex: 1 }}><Field label="Cut positions" value={form.spaces} onChange={set("spaces")} numeric /></View>
          <View style={{ flex: 1 }}><Field label="Min depth" value={form.minDepth} onChange={set("minDepth")} numeric /></View>
          <View style={{ flex: 1 }}><Field label="Max depth" value={form.maxDepth} onChange={set("maxDepth")} numeric /></View>
          <View style={{ flex: 1 }}><Field label="MACS" value={form.macs} onChange={set("macs")} numeric /></View>
        </View>
        <Text style={s.dim}>MACS 0 = no adjacent-cut limit.</Text>
        <Field label="Door uses positions" value={form.door} onChange={set("door")} placeholder="e.g. 2-6" />
        <Field label="Ignition uses positions" value={form.ignition} onChange={set("ignition")} placeholder="e.g. 1-8" />
        <Field label="Trunk / glove box uses positions" value={form.trunk} onChange={set("trunk")} placeholder="optional" />

        <Text style={s.h2}>Preview</Text>
        <View style={s.card}><KeyDiagram sys={preview} /></View>

        <Field label="Notes" value={form.notes} onChange={set("notes")} multiline />

        <View style={{ gap: 10, marginTop: 16 }}>
          <Btn title="Save" onPress={() => {
            if (!preview.name) return Alert.alert("Give it a name.");
            if (preview.maxDepth < preview.minDepth) return Alert.alert("Max depth must be at least min depth.");
            saveKeySystem(preview); onChanged(); setForm(null);
          }} />
          <Btn ghost title="Cancel" onPress={() => setForm(null)} />
          {form.id && (
            <Btn danger title="Delete" onPress={() =>
              Alert.alert("Delete this key system?", "Vehicles using it will be unlinked.", [
                { text: "Cancel", style: "cancel" },
                { text: "Delete", style: "destructive", onPress: () => { deleteKeySystem(form.id!); onChanged(); setForm(null); } },
              ])
            } />
          )}
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.pad}>
      <Text style={s.h1}>Key systems</Text>
      <Text style={[s.dim, { marginBottom: 12 }]}>
        Cut count, depths, MACS, and which positions each lock reads. Vehicles link to these.
      </Text>
      <Btn title="+ New key system" onPress={() => setForm({ ...empty })} />
      <View style={{ marginTop: 14 }}>
        {systems.map(x => (
          <Pressable key={x.id} onPress={() => setForm(toForm(x))} style={s.card}>
            <Text style={[s.text, { fontWeight: "700" }]}>{x.name}</Text>
            <Text style={[s.dim, { marginBottom: 8 }]}>
              {x.keyBlank ? `${x.keyBlank} · ` : ""}{x.spaces} cuts · {x.minDepth}-{x.maxDepth}
              {x.macs ? ` · MACS ${x.macs}` : ""}
            </Text>
            <KeyDiagram sys={x} />
          </Pressable>
        ))}
        {!systems.length && <Text style={s.dim}>None yet.</Text>}
      </View>
    </ScrollView>
  );
}
