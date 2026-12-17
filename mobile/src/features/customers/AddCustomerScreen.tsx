import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { useDispatch, useSelector } from 'react-redux';
import type { AppDispatch, RootState } from '../../store/store';
import { isValidMobile, normalizeMobile } from '../../utils/phone';
import { clearDuplicate, createCustomer } from './customerSlice';
import { BillAsset, uploadBill } from '../../services/bills';

export function AddCustomerScreen() {
  const dispatch = useDispatch<AppDispatch>();
  const { isSubmitting, error, duplicate } = useSelector((state: unknown) => (state as RootState).customers);
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [bill, setBill] = useState<BillAsset | null>(null);
  const [isUploadingBill, setIsUploadingBill] = useState(false);

  const submit = useCallback(async (confirmDuplicate = false) => {
    if (!name.trim()) return Alert.alert('Name required', 'Enter the customer name.');
    if (!/[\u0900-\u097F]/.test(name) || /[A-Za-z]/.test(name)) return Alert.alert('नाम हिंदी में लिखें', 'ग्राहक का नाम देवनागरी में लिखें।');
    if (!isValidMobile(mobile)) return Alert.alert('Invalid mobile', 'Enter a 10-digit Indian number or full international number.');

    const normalized = normalizeMobile(mobile);
    if (!normalized) return;
    const result = await dispatch(createCustomer({ name: name.trim(), mobile: normalized, confirm_duplicate: confirmDuplicate }));
    if (createCustomer.fulfilled.match(result)) {
      const customer = result.payload;
      let billUploadFailed = false;
      if (bill) {
        setIsUploadingBill(true);
        try {
          await uploadBill(bill, customer.id);
        } catch {
          billUploadFailed = true;
        } finally {
          setIsUploadingBill(false);
        }
      }
      if (customer.wa_link) {
        const message = billUploadFailed
          ? 'The customer was saved, but the bill could not be uploaded. Please add it from the Bills page. WhatsApp will open with the thank-you text.'
          : 'WhatsApp will open with the thank-you text. Tap Send, then confirm the status in Customers.';
        Alert.alert('Open WhatsApp', message, [
          { text: 'Not now', style: 'cancel' },
          { text: 'Open WhatsApp', onPress: () => Linking.openURL(customer.wa_link!) },
        ]);
      } else {
        const message = billUploadFailed
          ? 'The customer was saved, but the bill could not be uploaded. Please add it from the Bills page.'
          : customer.status === 'SENT' ? 'The thank-you message was sent automatically.' : 'The automatic send could not complete. Check the customer status.';
        Alert.alert(billUploadFailed ? 'Customer saved, bill upload failed' : 'Message submitted', message);
      }
      setName(''); setMobile(''); setBill(null);
    }
  }, [dispatch, mobile, name, bill]);

  useEffect(() => {
    if (duplicate) {
      Alert.alert('Possible duplicate', duplicate.message, [
        { text: 'Cancel', style: 'cancel', onPress: () => dispatch(clearDuplicate()) },
        { text: 'Add anyway', onPress: () => { dispatch(clearDuplicate()); void submit(true); } },
      ]);
    }
  }, [duplicate, dispatch, submit]);

  async function selectBill() {
    const result = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/*'], copyToCacheDirectory: true, multiple: false });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    try {
      if (asset.size && asset.size > 10 * 1024 * 1024) {
        Alert.alert('Bill too large', 'Choose a bill that is 10 MB or smaller.');
        return;
      }
      setBill(asset);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Check device storage and try again.';
      Alert.alert('Unable to save bill', message);
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Add customer</Text>
      <TextInput value={name} onChangeText={setName} placeholder="ग्राहक का नाम हिंदी में" style={styles.input} />
      <TextInput value={mobile} onChangeText={setMobile} placeholder="Mobile number" keyboardType="phone-pad" style={styles.input} />
      <View style={styles.attachmentCard}>
        <Text style={styles.attachmentTitle}>Internal purchase bill</Text>
        <Text style={styles.attachmentHelp}>Saved to your account and linked to this customer. Never sent to WhatsApp.</Text>
        <Pressable onPress={() => void selectBill()} style={styles.secondaryButton}>
          <Text style={styles.secondaryButtonText}>{bill ? bill.name : 'Attach bill PDF or photo'}</Text>
        </Pressable>
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Pressable disabled={isSubmitting || isUploadingBill} onPress={() => void submit()} style={[styles.button, (isSubmitting || isUploadingBill) && styles.disabled]}>
        {isSubmitting || isUploadingBill ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Save & send</Text>}
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f7faf9' }, content: { padding: 20, paddingBottom: 40 },
  title: { fontSize: 24, fontWeight: '800', color: '#173b36', marginBottom: 20 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#ccd6d3', borderRadius: 10, padding: 14, marginBottom: 12 },
  attachmentCard: { backgroundColor: '#fff', borderRadius: 12, padding: 14, marginTop: 10 }, attachmentTitle: { fontWeight: '800', color: '#173b36', marginBottom: 4 }, attachmentHelp: { color: '#66756f', fontSize: 12, lineHeight: 18, marginBottom: 10 },
  secondaryButton: { borderWidth: 1, borderColor: '#17776a', borderRadius: 8, paddingVertical: 10, paddingHorizontal: 12 }, secondaryButtonText: { color: '#17776a', fontWeight: '700', textAlign: 'center' },
  button: { backgroundColor: '#17776a', borderRadius: 10, padding: 15, alignItems: 'center', marginTop: 12 }, disabled: { opacity: 0.6 }, buttonText: { color: '#fff', fontWeight: '700' }, error: { color: '#b42318' },
});
