import React, { useState } from "react";
import { Alert, ScrollView, Share, Text, TextInput } from "react-native";
import { exportAll, importAll } from "../db";
import { Btn, C, s } from "../ui";

export default function BackupScreen({ onChanged, onClose }: { onChanged: () => void; onClose: () => void }) {
  const [text, setText] = useState("");

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
      <Text style={s.h1}>Backup</Text>
      <Text style={s.dim}>
        Your data lives only on this phone. Export it now and then: send it to yourself by text, email or notes.
      </Text>
      <Text style={s.h2}>Export</Text>
      <Btn title="Share backup" onPress={() => Share.share({ message: exportAll() })} />

      <Text style={s.h2}>Restore</Text>
      <Text style={[s.dim, { marginBottom: 8 }]}>
        Paste a backup below. It adds to what's here and skips anything you already have.
      </Text>
      <TextInput
        style={[s.input, { minHeight: 160, textAlignVertical: "top", fontSize: 12 }]}
        multiline
        value={text}
        onChangeText={setText}
        placeholder='{"version":1, ...}'
        placeholderTextColor={C.dim}
        autoCapitalize="none"
        autoCorrect={false}
      />
      <Btn title="Restore" onPress={() => {
        try {
          const r = importAll(text);
          onChanged();
          setText("");
          Alert.alert("Restored", `${r.systems} key systems and ${r.vehicles} vehicles added.`);
        } catch (e: any) {
          Alert.alert("Couldn't restore", e?.message ?? "Check that you pasted the whole backup.");
        }
      }} />
      <Text style={{ marginTop: 20 }} />
      <Btn ghost title="Done" onPress={onClose} />
    </ScrollView>
  );
}
