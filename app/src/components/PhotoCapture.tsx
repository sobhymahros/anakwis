import React, { useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { C, FONT } from '../theme';

/**
 * A camera for photographing the measuring device or a lab report.
 *
 * expo-camera is loaded lazily: if the module is missing the sheet says so
 * instead of taking the app down, and the person can still type the number.
 */
export function PhotoCapture({
  visible,
  onClose,
  onPhoto,
}: {
  visible: boolean;
  onClose: () => void;
  onPhoto: (uri: string) => void;
}) {
  const ref = useRef<any>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  let CameraView: any = null;
  let useCameraPermissions: any = null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const cam = require('expo-camera');
    CameraView = cam.CameraView;
    useCameraPermissions = cam.useCameraPermissions;
  } catch {
    CameraView = null;
  }

  const permissionHook = useCameraPermissions || (() => [null, async () => {}]);
  const [permission, requestPermission] = permissionHook();

  const shoot = async () => {
    if (!ref.current) return;
    setBusy(true);
    setError('');
    try {
      const photo = await ref.current.takePictureAsync({ quality: 0.5, skipProcessing: true });
      if (photo?.uri) onPhoto(photo.uri);
    } catch (e: any) {
      setError('معرفناش ناخد الصورة، جرّب تاني');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={s.root}>
        {!CameraView ? (
          <View style={s.center}>
            <Text style={s.note}>الكاميرا مش متاحة في النسخة دي. اكتب الرقم بإيدك.</Text>
            <Pressable onPress={onClose} style={s.closeBtn}>
              <Text style={s.closeText}>رجوع</Text>
            </Pressable>
          </View>
        ) : permission && !permission.granted ? (
          <View style={s.center}>
            <Text style={s.note}>التطبيق محتاج إذن الكاميرا عشان يصوّر الجهاز.</Text>
            <Pressable
              onPress={async () => {
                try {
                  await requestPermission();
                } catch {}
              }}
              style={s.shoot}
            >
              <Text style={s.shootText}>اسمح بالكاميرا</Text>
            </Pressable>
            <Pressable onPress={onClose} style={s.closeBtn}>
              <Text style={s.closeText}>رجوع</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <CameraView ref={ref} style={StyleSheet.absoluteFill} facing="back" />
            <View style={s.bar}>
              <Pressable onPress={onClose} style={s.cancel}>
                <Text style={s.cancelText}>إلغاء</Text>
              </Pressable>
              <Pressable onPress={shoot} disabled={busy} style={[s.shoot, busy && { opacity: 0.6 }]}>
                <Text style={s.shootText}>{busy ? '...' : 'صوّر'}</Text>
              </Pressable>
              <View style={{ width: 70 }} />
            </View>
            {!!error && <Text style={s.error}>{error}</Text>}
          </>
        )}
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: C.bg },
  note: { fontFamily: FONT, fontSize: 17, color: C.text, textAlign: 'center', lineHeight: 26, marginBottom: 18 },
  bar: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 110, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 22, backgroundColor: 'rgba(0,0,0,0.35)' },
  shoot: { width: 70, height: 70, borderRadius: 35, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  shootText: { fontFamily: FONT, fontSize: 15, fontWeight: '800', color: C.green },
  cancel: { width: 70, alignItems: 'center' },
  cancelText: { fontFamily: FONT, fontSize: 15, fontWeight: '700', color: '#fff' },
  closeBtn: { marginTop: 10, height: 48, paddingHorizontal: 24, borderRadius: 14, backgroundColor: C.tileBg, alignItems: 'center', justifyContent: 'center' },
  closeText: { fontFamily: FONT, fontSize: 15, fontWeight: '700', color: C.text },
  error: { position: 'absolute', bottom: 120, left: 0, right: 0, textAlign: 'center', color: '#fff', fontFamily: FONT, fontSize: 14 },
});
