import React, { useCallback, useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { initDb, listKeySystems } from "./src/db";
import { KeySystem } from "./src/progression";
import { C } from "./src/ui";
import VehiclesScreen from "./src/screens/VehiclesScreen";
import SystemsScreen from "./src/screens/SystemsScreen";
import ProgressionScreen from "./src/screens/ProgressionScreen";
import BackupScreen from "./src/screens/BackupScreen";

initDb();

type Tab = "vehicles" | "progression" | "systems";

export default function App() {
  const [tab, setTab] = useState<Tab>("vehicles");
  const [systems, setSystems] = useState<KeySystem[]>([]);
  const [version, setVersion] = useState(0);
  const [progSystemId, setProgSystemId] = useState<number | null>(null);
  const [backup, setBackup] = useState(false);

  const refresh = useCallback(() => {
    setSystems(listKeySystems());
    setVersion(v => v + 1);
  }, []);
  useEffect(refresh, [refresh]);

  const tabs: [Tab, string][] = [
    ["vehicles", "Vehicles"],
    ["progression", "Progression"],
    ["systems", "Systems"],
  ];

  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={["top", "bottom"]}>
        <StatusBar style="light" />
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 16, paddingVertical: 8 }}>
          <Text style={{ color: C.accent, fontWeight: "800", fontSize: 18 }}>AutoKey</Text>
          <Pressable onPress={() => setBackup(b => !b)}>
            <Text style={{ color: C.dim }}>{backup ? "Close" : "Backup"}</Text>
          </Pressable>
        </View>

        <View style={{ flex: 1 }}>
          {backup ? <BackupScreen onChanged={refresh} onClose={() => setBackup(false)} /> : <>
          {tab === "vehicles" && (
            <VehiclesScreen
              systems={systems}
              version={version}
              onChanged={refresh}
              onOpenProgression={id => { setProgSystemId(id); setTab("progression"); }}
            />
          )}
          {tab === "progression" && <ProgressionScreen systems={systems} startSystemId={progSystemId} />}
          {tab === "systems" && <SystemsScreen systems={systems} onChanged={refresh} />}
          </>}
        </View>

        <View style={{ flexDirection: "row", borderTopWidth: 1, borderTopColor: C.line, backgroundColor: C.card }}>
          {tabs.map(([key, label]) => (
            <Pressable key={key} onPress={() => { setTab(key); setBackup(false); }} style={{ flex: 1, paddingVertical: 14, alignItems: "center" }}>
              <Text style={{ color: tab === key ? C.accent : C.dim, fontWeight: "700" }}>{label}</Text>
            </Pressable>
          ))}
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
