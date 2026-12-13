// Camera VIN scan. VIN labels (door jamb, windshield, registration) use
// Code 39, Code 128, Data Matrix or QR barcodes.
import React, { useRef } from "react";
import { Modal, Text, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { extractVin } from "./vin";
import { Btn, C, s } from "./ui";

export default function VinScanner({ visible, onClose, onVin }: {
  visible: boolean; onClose: () => void; onVin: (vin: string) => void;
}) {
  const [permission, requestPermission] = useCameraPermissions();
  const done = useRef(false);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} onShow={() => (done.current = false)}>
      <View style={{ flex: 1, backgroundColor: "#000" }}>
        {!permission?.granted ? (
          <View style={[s.pad, { flex: 1, justifyContent: "center", gap: 12, backgroundColor: C.bg }]}>
            <Text style={s.text}>Camera access is needed to scan the VIN barcode.</Text>
            <Btn title="Allow camera" onPress={requestPermission} />
            <Btn ghost title="Cancel" onPress={onClose} />
          </View>
        ) : (
          <>
            <CameraView
              style={{ flex: 1 }}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ["code39", "code128", "datamatrix", "qr", "pdf417"] }}
              onBarcodeScanned={({ data }: { data: string }) => {
                if (done.current) return;
                const vin = extractVin(data);
                if (vin) {
                  done.current = true;
                  onVin(vin);
                  onClose();
                }
              }}
            />
            {/* Aiming guide */}
            <View pointerEvents="none" style={{ position: "absolute", top: "40%", left: "8%", right: "8%", height: 90, borderWidth: 2, borderColor: C.accent, borderRadius: 10 }} />
            <View style={{ position: "absolute", bottom: 40, left: 16, right: 16, gap: 10 }}>
              <Text style={{ color: "#fff", textAlign: "center" }}>
                Point at the VIN barcode on the door jamb or windshield sticker.
              </Text>
              <Btn ghost title="Cancel" onPress={onClose} />
            </View>
          </>
        )}
      </View>
    </Modal>
  );
}
