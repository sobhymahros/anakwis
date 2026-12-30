import React, { useState } from 'react';
import { Linking, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { C, FONT, shadow } from '../theme';
import { Icon } from '../icons';
import { Screen, DetailHeader, Card, Hint, PrimaryButton } from '../components/ui';
import { APP_URL } from '../cloud';
import { inviteMessage } from '../crypto';
import type { Follower } from '../store';

const MAX_FOLLOWERS = 7;

/** Egypt-first: 0100… becomes 20100… for wa.me, which wants digits with a country code. */
export function waNumber(phone: string): string {
  const digits = String(phone || '').replace(/[^\d+]/g, '');
  if (digits.startsWith('+')) return digits.slice(1);
  if (digits.startsWith('00')) return digits.slice(2);
  if (digits.startsWith('0')) return `20${digits.slice(1)}`;
  return digits;
}

export function waLink(phone: string, text: string): string {
  return `https://wa.me/${waNumber(phone)}?text=${encodeURIComponent(text)}`;
}

export function FollowerInvite({ follower, snapshotKey }: { follower: Follower; snapshotKey: string }) {
  const message = inviteMessage(APP_URL, follower.code || '', snapshotKey);
  const [copied, setCopied] = useState(false);
  return (
    <View>
      <Pressable onPress={() => Linking.openURL(waLink(follower.phone, message)).catch(() => {})} style={s.wa}>
        <Icon name="whats" size={18} color="#fff" sw={2.2} />
        <Text style={s.waText}>ابعت الدعوة على واتساب</Text>
      </Pressable>
      <View style={s.msgBox}>
        <Text style={s.msgText} numberOfLines={3}>{message}</Text>
        <Pressable
          onPress={async () => {
            try {
              await Clipboard.setStringAsync(message);
              setCopied(true);
              setTimeout(() => setCopied(false), 2500);
            } catch {}
          }}
          style={s.copyBtn}
        >
          <Text style={s.copyText}>{copied ? 'اتنسخت ✓' : 'انسخ الرسالة'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function Followers({
  followers,
  snapshotKey,
  busy,
  inviteError,
  onBack,
  onAdd,
  onInvite,
  onRemove,
  onResend,
}: {
  followers: Follower[];
  snapshotKey: string;
  busy?: boolean;
  inviteError?: string;
  onBack: () => void;
  onAdd: (name: string, phone: string) => void;
  onInvite: (id: string) => void;
  onRemove: (id: string) => void;
  onResend: () => void;
}) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);
  const needsResend = followers.filter((f) => f.needsNewLink);

  return (
    <Screen>
      <DetailHeader title="المتابعين" sub={`${followers.length} من ${MAX_FOLLOWERS}`} onBack={onBack} />

      <Card style={{ marginTop: 10, paddingHorizontal: 16, paddingVertical: 14 }}>
        <Text style={s.lead}>
          ضيف اللي هيتابعك، وابعتله دعوة على واتساب. لما ينزّل التطبيق ويفتح الدعوة، هيشوف اللي بتسجله هنا.
        </Text>
      </Card>

      {needsResend.length > 0 ? (
        <Card style={{ marginTop: 9, paddingHorizontal: 16, paddingVertical: 14, backgroundColor: '#FFF4E0', borderColor: '#F3D9A6' }}>
          <Text style={s.warnTitle}>لازم تبعت لينكات جديدة</Text>
          <Text style={s.warnBody}>
            لما شلت حد، المفتاح اتغير. ابعت دعوة جديدة لـ {needsResend.map((f) => f.name).join('، ')} عشان يفضلوا شايفين بياناتك.
          </Text>
        </Card>
      ) : null}

      {followers.map((f) => (
        <Card key={f.id} style={{ marginTop: 9, paddingHorizontal: 16, paddingVertical: 14 }}>
          <View style={s.row}>
            <View style={s.avatar}>
              <Text style={s.avatarText}>{(f.name || '؟').slice(0, 1)}</Text>
            </View>
            <View style={{ flexShrink: 1, flex: 1 }}>
              <Text style={s.name}>{f.name}</Text>
              <Text style={s.phone}>{f.phone}</Text>
            </View>
            <Pressable onPress={() => setConfirmRemove(f.id)} style={s.remove} hitSlop={8}>
              <Text style={s.removeText}>شيل</Text>
            </Pressable>
          </View>
          {f.code ? (
            <View style={{ marginTop: 10 }}>
              <FollowerInvite follower={f} snapshotKey={f.keyAtInvite || snapshotKey} />
              <Text style={s.code}>الكود: {f.code}</Text>
            </View>
          ) : (
            <Pressable onPress={() => onInvite(f.id)} disabled={busy} style={[s.make, busy && { opacity: 0.6 }]}>
              <Icon name="plus" size={16} color={C.green} sw={2.3} />
              <Text style={s.makeText}>{busy ? '...' : 'اعمل دعوة'}</Text>
            </Pressable>
          )}
        </Card>
      ))}

      {inviteError ? (
        <Text style={s.inviteError}>{inviteError}</Text>
      ) : null}

      {followers.length < MAX_FOLLOWERS ? (
        <Pressable onPress={() => setAdding(true)} style={s.add}>
          <Icon name="plus" size={18} color={C.green} sw={2.4} />
          <Text style={s.addText}>ضيف متابع</Text>
        </Pressable>
      ) : (
        <Hint style={{ marginTop: 10 }}>الحد الأقصى سبعة متابعين.</Hint>
      )}

      {needsResend.length > 0 ? (
        <Pressable onPress={onResend} style={s.resend}>
          <Text style={s.resendText}>ابعت اللينك الجديد للكل</Text>
        </Pressable>
      ) : null}

      <Modal visible={adding} transparent animationType="fade" onRequestClose={() => setAdding(false)}>
        <View style={s.overlay}>
          <View style={s.modal}>
            <Text style={s.modalTitle}>متابع جديد</Text>
            <TextInput
              value={name}
              onChangeText={(t) => { setName(t); setError(''); }}
              placeholder="اسم المتابع (مثال: محمد ابني)"
              placeholderTextColor={C.sub}
              style={s.input}
              textAlign="right"
            />
            <TextInput
              value={phone}
              onChangeText={(t) => { setPhone(t); setError(''); }}
              placeholder="رقم موبايله (01xxxxxxxxx)"
              placeholderTextColor={C.sub}
              keyboardType="phone-pad"
              style={s.input}
              textAlign="right"
            />
            {!!error && <Text style={s.error}>{error}</Text>}
            <PrimaryButton
              label="ضيف"
              onPress={() => {
                const n = name.trim();
                const p = phone.replace(/[^\d+]/g, '');
                if (!n) return setError('اكتب اسم المتابع');
                if (p.length < 10) return setError('رقم الموبايل ناقص');
                onAdd(n, p);
                setName('');
                setPhone('');
                setAdding(false);
              }}
            />
            <Pressable onPress={() => setAdding(false)} style={s.cancel}>
              <Text style={s.cancelText}>إلغاء</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal visible={confirmRemove !== null} transparent animationType="fade" onRequestClose={() => setConfirmRemove(null)}>
        <View style={s.overlay}>
          <View style={s.modal}>
            <Text style={s.modalTitle}>تشيل المتابع ده؟</Text>
            <Text style={s.modalBody}>
              هيتوقف عن رؤية بياناتك على طول، وهنبعت لكل المتابعين الباقيين لينك جديد عشان يفضلوا شايفين. اللي نزّله قبل كده بيفضل معاه.
            </Text>
            <PrimaryButton
              label="شيله"
              onPress={() => {
                if (confirmRemove) onRemove(confirmRemove);
                setConfirmRemove(null);
              }}
            />
            <Pressable onPress={() => setConfirmRemove(null)} style={s.cancel}>
              <Text style={s.cancelText}>إلغاء</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const s = StyleSheet.create({
  inviteError: { marginTop: 10, color: '#B4231F', fontFamily: FONT, fontSize: 13, textAlign: 'right', lineHeight: 20 },
  lead: { fontFamily: FONT, fontSize: 14.5, color: C.sub, textAlign: 'right', lineHeight: 24 },
  row: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  avatar: { width: 42, height: 42, borderRadius: 14, backgroundColor: C.greenTint, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: FONT, fontSize: 18, fontWeight: '800', color: C.green },
  name: { fontFamily: FONT, fontSize: 16.5, fontWeight: '800', color: C.text, textAlign: 'right' },
  phone: { fontFamily: FONT, fontSize: 13, color: C.sub, textAlign: 'right', marginTop: 2 },
  remove: { paddingHorizontal: 12, height: 34, borderRadius: 10, backgroundColor: '#FDECE9', alignItems: 'center', justifyContent: 'center' },
  removeText: { fontFamily: FONT, fontSize: 13, fontWeight: '800', color: '#B3261E' },
  wa: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 8, height: 48, borderRadius: 14, backgroundColor: '#25D366' },
  waText: { fontFamily: FONT, fontSize: 15, fontWeight: '800', color: '#fff' },
  code: { fontFamily: FONT, fontSize: 13, color: C.sub, textAlign: 'center', marginTop: 6 },
  msgBox: { marginTop: 8, backgroundColor: C.tileBg, borderRadius: 12, padding: 10 },
  msgText: { fontFamily: FONT, fontSize: 11.5, color: C.sub, textAlign: 'left', lineHeight: 18 },
  copyBtn: { marginTop: 6, alignSelf: 'flex-end', paddingHorizontal: 12, height: 30, borderRadius: 9, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  copyText: { fontFamily: FONT, fontSize: 12, fontWeight: '800', color: C.green },
  make: { marginTop: 10, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 6, height: 46, borderRadius: 14, borderWidth: 1.5, borderColor: C.green, borderStyle: 'dashed' },
  makeText: { fontFamily: FONT, fontSize: 14.5, fontWeight: '800', color: C.green },
  add: { marginTop: 12, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 8, height: 54, borderRadius: 16, backgroundColor: '#fff', borderWidth: 1.5, borderColor: C.divider },
  addText: { fontFamily: FONT, fontSize: 16, fontWeight: '800', color: C.green },
  resend: { marginTop: 10, height: 50, borderRadius: 14, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center' },
  resendText: { fontFamily: FONT, fontSize: 15, fontWeight: '800', color: '#fff' },
  warnTitle: { fontFamily: FONT, fontSize: 15.5, fontWeight: '800', color: '#8A5A00', textAlign: 'right' },
  warnBody: { fontFamily: FONT, fontSize: 13.5, color: '#8A5A00', textAlign: 'right', marginTop: 4, lineHeight: 21 },
  overlay: { flex: 1, backgroundColor: 'rgba(22,35,44,0.45)', justifyContent: 'center', padding: 20 },
  modal: { backgroundColor: '#fff', borderRadius: 22, padding: 20, ...shadow.card },
  modalTitle: { fontFamily: FONT, fontSize: 20, fontWeight: '800', color: C.text, textAlign: 'right', marginBottom: 10 },
  modalBody: { fontFamily: FONT, fontSize: 14.5, color: C.sub, textAlign: 'right', lineHeight: 24, marginBottom: 14 },
  input: { height: 54, borderRadius: 14, borderWidth: 1.5, borderColor: C.divider, paddingHorizontal: 14, fontFamily: FONT, fontSize: 16, color: C.text, marginBottom: 10 },
  error: { fontFamily: FONT, fontSize: 13.5, color: '#B3261E', textAlign: 'right', marginBottom: 8, fontWeight: '700' },
  cancel: { marginTop: 8, height: 44, alignItems: 'center', justifyContent: 'center' },
  cancelText: { fontFamily: FONT, fontSize: 15, fontWeight: '700', color: C.sub },
});
