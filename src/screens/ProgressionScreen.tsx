import React, { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import {
  KeySystem, Pattern, generateProgression, parsePattern, patternToString,
  positionsNotIn, formatPositions, rawCandidateCount, validateBitting,
} from "../progression";
import { Btn, C, Chips, KeyDiagram, s } from "../ui";

export default function ProgressionScreen({ systems, startSystemId }: {
  systems: KeySystem[]; startSystemId: number | null;
}) {
  const [sys, setSys] = useState<KeySystem | null>(null);
  const [pattern, setPattern] = useState<Pattern>([]);
  const [editPos, setEditPos] = useState<number | null>(null);
  const [typed, setTyped] = useState("");
  const [tried, setTried] = useState<Set<string>>(new Set());

  // Pick the system handed over from a vehicle, or the first one.
  useEffect(() => {
    const pick = systems.find(x => x.id === startSystemId) ?? sys ?? systems[0] ?? null;
    if (pick && pick.id !== sys?.id) choose(pick);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [systems, startSystemId]);

  function choose(x: KeySystem) {
    setSys(x);
    setPattern(Array(x.spaces).fill(null));
    setTyped("");
    setEditPos(null);
    setTried(new Set());
  }

  function setCut(pos: number, val: number | null) {
    const next = [...pattern];
    next[pos - 1] = val;
    setPattern(next);
    setTyped(patternToString(next));
    setTried(new Set());
  }

  const result = useMemo(
    () => (sys && pattern.length ? generateProgression(sys, pattern, 500) : null),
    [sys, pattern]
  );

  if (!sys) {
    return (
      <View style={[s.screen, s.pad]}>
        <Text style={s.h1}>Progression</Text>
        <Text style={s.dim}>Add a key system first (Systems tab).</Text>
      </View>
    );
  }

  const unknown = pattern.map((c, i) => (c === null ? i + 1 : 0)).filter(Boolean);
  const depths = Array.from({ length: sys.maxDepth - sys.minDepth + 1 }, (_, k) => sys.minDepth + k);

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
      <Text style={s.h1}>Progression</Text>
      <Chips items={systems} selected={sys} onSelect={choose} label={x => x.name} />
      <Text style={s.dim}>
        {sys.keyBlank ? `${sys.keyBlank} · ` : ""}{sys.spaces} cuts · depths {sys.minDepth}-{sys.maxDepth}
        {sys.macs ? ` · MACS ${sys.macs}` : ""}
      </Text>

      <View style={[s.card, { marginTop: 12 }]}>
        <KeyDiagram sys={sys} pattern={pattern} onTapPosition={p => setEditPos(p === editPos ? null : p)} />
        <Text style={[s.dim, { marginTop: 8 }]}>Tap a position to set its cut.</Text>

        {editPos !== null && (
          <View style={{ marginTop: 10 }}>
            <Text style={s.text}>Position {editPos}</Text>
            <View style={[s.row, { flexWrap: "wrap", marginTop: 6 }]}>
              {[null, ...depths].map(d => {
                const on = pattern[editPos - 1] === d;
                return (
                  <Pressable
                    key={String(d)}
                    onPress={() => {
                      setCut(editPos, d);
                      setEditPos(editPos < sys.spaces ? editPos + 1 : null); // jump to next position
                    }}
                    style={[s.chip, { marginBottom: 6, minWidth: 44, alignItems: "center" }, on && s.chipOn]}
                  >
                    <Text style={{ color: on ? "#111" : C.text, fontSize: 18, fontWeight: "800" }}>
                      {d === null ? "?" : d}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}
      </View>

      <Text style={s.label}>Or type it (use ? for unknown)</Text>
      <TextInput
        style={[s.input, { fontSize: 20, letterSpacing: 4, fontWeight: "700" }]}
        value={typed}
        onChangeText={t => {
          setTyped(t);
          setPattern(parsePattern(t, sys.spaces));
          setTried(new Set());
        }}
        placeholder={"?".repeat(sys.spaces)}
        placeholderTextColor={C.dim}
        autoCapitalize="none"
        autoCorrect={false}
      />

      <View style={[s.row, { marginTop: 10, gap: 8, flexWrap: "wrap" }]}>
        <Btn ghost title="Clear" onPress={() => choose(sys)} />
        {sys.doorPositions.length > 0 && (
          <Btn ghost title="Unknown = not in door" onPress={() => {
            const next = [...pattern];
            positionsNotIn(sys, sys.doorPositions).forEach(p => (next[p - 1] = null));
            setPattern(next); setTyped(patternToString(next)); setTried(new Set());
          }} />
        )}
      </View>

      {sys.doorPositions.length > 0 && (
        <Text style={[s.dim, { marginTop: 10 }]}>
          Door reads {formatPositions(sys.doorPositions)}. After decoding the door, still unknown:{" "}
          {formatPositions(positionsNotIn(sys, sys.doorPositions)) || "none"}.
        </Text>
      )}

      {result && (
        <>
          <Text style={s.h2}>
            {result.total.toLocaleString()} possible key{result.total === 1 ? "" : "s"}
          </Text>
          <Text style={s.dim}>
            Unknown positions: {formatPositions(unknown as number[]) || "none"}
            {sys.macs ? ` · ${rawCandidateCount(sys, pattern).toLocaleString()} before MACS` : ""}
          </Text>
          {result.total === 0 && (
            <View style={{ marginTop: 6 }}>
              {(pattern.every(c => c !== null)
                ? validateBitting(sys, pattern as number[])
                : ["No combination fits. Re-check the known cuts against the depth range and MACS."]
              ).map(m => <Text key={m} style={{ color: C.danger }}>{m}</Text>)}
            </View>
          )}
          {result.total === 1 && pattern.every(c => c !== null) && (
            <Text style={{ color: C.ign, marginTop: 6 }}>Valid code for this system.</Text>
          )}
          {result.total > 200 && (
            <Text style={[s.dim, { color: C.accent, marginTop: 6 }]}>
              That's a lot to cut. Decode or impression more positions to narrow it down.
            </Text>
          )}
          {result.truncated && (
            <Text style={s.dim}>Showing the first {result.bittings.length}.</Text>
          )}
          <Text style={[s.dim, { marginTop: 6 }]}>Tap a code to mark it tried.</Text>
          <View style={[s.row, { flexWrap: "wrap", marginTop: 8 }]}>
            {result.bittings.map(b => {
              const done = tried.has(b);
              return (
                <Pressable
                  key={b}
                  onPress={() => {
                    const n = new Set(tried);
                    done ? n.delete(b) : n.add(b);
                    setTried(n);
                  }}
                  style={[s.card, { padding: 8, marginRight: 6, marginBottom: 6 }, done && { opacity: 0.35 }]}
                >
                  <Text style={{
                    color: C.text, fontSize: 16, fontWeight: "700", letterSpacing: 2,
                    textDecorationLine: done ? "line-through" : "none", fontVariant: ["tabular-nums"],
                  }}>
                    {b}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </>
      )}
    </ScrollView>
  );
}
