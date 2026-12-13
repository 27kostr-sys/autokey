// Shared look and small building blocks.
import React from "react";
import { Pressable, StyleSheet, Text, TextInput, View, ScrollView } from "react-native";
import { KeySystem, Pattern, locksForPosition } from "./progression";

export const C = {
  bg: "#0f1115",
  card: "#1a1d24",
  line: "#2a2f3a",
  text: "#e8eaf0",
  dim: "#8a91a3",
  accent: "#f5b301",   // brass
  door: "#3b82f6",
  ign: "#22c55e",
  trunk: "#a855f7",
  danger: "#ef4444",
};

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  pad: { padding: 16, paddingBottom: 40 },
  h1: { color: C.text, fontSize: 22, fontWeight: "700", marginBottom: 12 },
  h2: { color: C.text, fontSize: 16, fontWeight: "700", marginTop: 16, marginBottom: 8 },
  label: { color: C.dim, fontSize: 13, marginBottom: 4, marginTop: 10 },
  text: { color: C.text, fontSize: 15 },
  dim: { color: C.dim, fontSize: 13 },
  input: {
    backgroundColor: C.card, color: C.text, borderColor: C.line, borderWidth: 1,
    borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16,
  },
  card: { backgroundColor: C.card, borderRadius: 10, padding: 14, marginBottom: 10 },
  row: { flexDirection: "row", alignItems: "center" },
  btn: { backgroundColor: C.accent, borderRadius: 8, paddingVertical: 12, paddingHorizontal: 16, alignItems: "center" },
  btnText: { color: "#111", fontWeight: "700", fontSize: 15 },
  btnGhost: { borderColor: C.line, borderWidth: 1, borderRadius: 8, paddingVertical: 10, paddingHorizontal: 14, alignItems: "center" },
  btnGhostText: { color: C.text, fontWeight: "600" },
  chip: { borderColor: C.line, borderWidth: 1, borderRadius: 16, paddingVertical: 6, paddingHorizontal: 12, marginRight: 8 },
  chipOn: { backgroundColor: C.accent, borderColor: C.accent },
});

export function Btn({ title, onPress, ghost, danger }: { title: string; onPress: () => void; ghost?: boolean; danger?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [ghost ? s.btnGhost : s.btn, danger && { backgroundColor: C.danger, borderColor: C.danger }, pressed && { opacity: 0.7 }]}
    >
      <Text style={ghost ? s.btnGhostText : [s.btnText, danger && { color: "#fff" }]}>{title}</Text>
    </Pressable>
  );
}

export function Field(props: {
  label: string; value: string; onChange: (t: string) => void;
  placeholder?: string; numeric?: boolean; multiline?: boolean; caps?: boolean;
}) {
  return (
    <View>
      <Text style={s.label}>{props.label}</Text>
      <TextInput
        style={[s.input, props.multiline && { minHeight: 80, textAlignVertical: "top" }]}
        value={props.value}
        onChangeText={props.onChange}
        placeholder={props.placeholder}
        placeholderTextColor={C.dim}
        keyboardType={props.numeric ? "number-pad" : "default"}
        multiline={props.multiline}
        autoCapitalize={props.caps ? "characters" : "sentences"}
      />
    </View>
  );
}

export function Chips<T>({ items, selected, onSelect, label }: {
  items: T[]; selected: T | null; onSelect: (t: T) => void; label: (t: T) => string;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 6 }}>
      {items.map((it, i) => {
        const on = it === selected;
        return (
          <Pressable key={i} onPress={() => onSelect(it)} style={[s.chip, on && s.chipOn]}>
            <Text style={{ color: on ? "#111" : C.text, fontWeight: "600" }}>{label(it)}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/**
 * The key diagram: one box per cut position, showing the depth (or ?),
 * with colored bars under each position for the locks that use it.
 * If onTapPosition is given, tapping a box lets you change that cut.
 */
export function KeyDiagram({ sys, pattern, onTapPosition }: {
  sys: KeySystem; pattern?: Pattern; onTapPosition?: (pos: number) => void;
}) {
  const positions = Array.from({ length: sys.spaces }, (_, i) => i + 1);
  const box = sys.spaces > 10 ? 26 : 30;
  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View>
          {/* Bow + blade outline */}
          <View style={s.row}>
            <View style={{ width: 34, height: box + 18, borderRadius: 12, backgroundColor: C.line, marginRight: 4 }} />
            {positions.map(p => {
              const val = pattern ? pattern[p - 1] : undefined;
              const known = val !== null && val !== undefined;
              return (
                <Pressable
                  key={p}
                  disabled={!onTapPosition}
                  onPress={() => onTapPosition?.(p)}
                  style={{
                    width: box, height: box + 18, marginRight: 3, borderRadius: 4,
                    backgroundColor: known ? C.accent : C.card,
                    borderWidth: 1, borderColor: known ? C.accent : C.line,
                    alignItems: "center", justifyContent: "space-between", paddingVertical: 3,
                  }}
                >
                  <Text style={{ color: known ? "#111" : C.dim, fontSize: 10 }}>{p}</Text>
                  <Text style={{ color: known ? "#111" : C.text, fontSize: 16, fontWeight: "800" }}>
                    {pattern ? (known ? String(val) : "?") : ""}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {/* Lock usage bars */}
          {([
            ["Door", "door", C.door],
            ["Ign", "ignition", C.ign],
            ["Trunk", "trunk", C.trunk],
          ] as const).map(([name, key, color]) => {
            const used = positions.filter(p => locksForPosition(sys, p)[key]);
            if (!used.length) return null;
            return (
              <View key={key} style={[s.row, { marginTop: 4 }]}>
                <Text style={{ width: 38, color, fontSize: 11, fontWeight: "700" }}>{name}</Text>
                {positions.map(p => (
                  <View
                    key={p}
                    style={{
                      width: box, height: 6, marginRight: 3, borderRadius: 3,
                      backgroundColor: used.includes(p) ? color : "transparent",
                    }}
                  />
                ))}
              </View>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}
