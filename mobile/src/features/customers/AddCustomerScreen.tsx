import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import type { AppDispatch, RootState } from '../../store/store';
import { isValidMobile, normalizeMobile } from '../../utils/phone';
import { clearDuplicate, createCustomer } from './customerSlice';

export function AddCustomerScreen() {
  const dispatch = useDispatch<AppDispatch>();
  const { isSubmitting, error, duplicate } = useSelector((state) => (state as RootState).customers);
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [consent, setConsent] = useState(false);

  const submit = useCallback(async (confirmDuplicate = false) => {
    if (!name.trim()) return Alert.alert('Name required', 'Enter the customer name.');
    if (!isValidMobile(mobile)) return Alert.alert('Invalid mobile', 'Enter a 10-digit Indian number or full international number.');
    if (!consent) return Alert.alert('Consent required', 'Confirm that the customer agreed to receive WhatsApp messages.');

    const normalized = normalizeMobile(mobile);
    if (!normalized) return;
    const result = await dispatch(createCustomer({ name: name.trim(), mobile: normalized, consent, confirm_duplicate: confirmDuplicate }));
    if (createCustomer.fulfilled.match(result)) {
      const customer = result.payload;
      if (customer.wa_link) {
        Alert.alert('Open WhatsApp', 'WhatsApp will open with the thank-you text. Attach the Tamkhuwa thank-you photo, tap Send, then confirm the status in Customers.', [
          { text: 'Not now', style: 'cancel' },
          { text: 'Open WhatsApp', onPress: () => Linking.openURL(customer.wa_link!) },
        ]);
      } else {
        Alert.alert('Message submitted', customer.status === 'SENT' ? 'The thank-you message was sent automatically.' : 'The automatic send could not complete. Check the customer status.');
      }
      setName(''); setMobile(''); setConsent(false);
    }
  }, [consent, dispatch, mobile, name]);

  useEffect(() => {
    if (duplicate) {
      Alert.alert('Possible duplicate', duplicate.message, [
        { text: 'Cancel', style: 'cancel', onPress: () => dispatch(clearDuplicate()) },
        { text: 'Add anyway', onPress: () => { dispatch(clearDuplicate()); void submit(true); } },
      ]);
    }
  }, [duplicate, dispatch, submit]);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Add customer</Text>
      <TextInput value={name} onChangeText={setName} placeholder="Customer name" style={styles.input} />
      <TextInput value={mobile} onChangeText={setMobile} placeholder="Mobile number" keyboardType="phone-pad" style={styles.input} />
      <Pressable onPress={() => setConsent((value) => !value)} style={styles.consentRow}>
        <View style={[styles.checkbox, consent && styles.checked]} />
        <Text style={styles.consentText}>Customer agreed to receive WhatsApp messages</Text>
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Pressable disabled={isSubmitting} onPress={() => void submit()} style={[styles.button, isSubmitting && styles.disabled]}>
        {isSubmitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Save & send</Text>}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f7faf9', padding: 20 }, title: { fontSize: 24, fontWeight: '800', color: '#173b36', marginBottom: 20 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#ccd6d3', borderRadius: 10, padding: 14, marginBottom: 12 },
  consentRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 10 }, checkbox: { width: 22, height: 22, borderRadius: 5, borderWidth: 2, borderColor: '#17776a', marginRight: 10 }, checked: { backgroundColor: '#17776a' }, consentText: { flex: 1, color: '#40514d' },
  button: { backgroundColor: '#17776a', borderRadius: 10, padding: 15, alignItems: 'center', marginTop: 12 }, disabled: { opacity: 0.6 }, buttonText: { color: '#fff', fontWeight: '700' }, error: { color: '#b42318' },
});
