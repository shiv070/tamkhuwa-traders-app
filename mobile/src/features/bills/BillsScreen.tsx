import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Bill, deleteBill, downloadBill, listBills, uploadBill } from '../../services/bills';

export function BillsScreen() {
  const [bills, setBills] = useState<Bill[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setBills(await listBills());
      setError(null);
    } catch {
      setError('Unable to load bills. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { void refresh(); }, [refresh]));

  async function pickAndUploadBill() {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'image/*'],
      copyToCacheDirectory: true,
      multiple: false,
    });

    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    try {
      await uploadBill(asset);
      await refresh();
      Alert.alert('Bill saved', 'The bill is stored in your account and will not be sent to WhatsApp.');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Check device storage and try again.';
      Alert.alert('Unable to save bill', message);
    }
  }

  async function openBill(bill: Bill) {
    try {
      const file = await downloadBill(bill);
      await File.preview(file, { title: bill.filename, mimeType: bill.mime_type });
    } catch {
      Alert.alert('Unable to open bill', 'Check your connection and try again.');
    }
  }

  function confirmDelete(bill: Bill) {
    Alert.alert('Delete bill', `Remove ${bill.filename}?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        try { await deleteBill(bill.id); await refresh(); }
        catch { Alert.alert('Unable to delete bill', 'Check your connection and try again.'); }
      } },
    ]);
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Internal bills</Text>
      <Text style={styles.note}>Bills are stored in your account. Customer bills attached on the Add page appear here.</Text>
      <Pressable onPress={() => void pickAndUploadBill()} style={styles.uploadButton}>
        <Text style={styles.uploadText}>Upload PDF or photo</Text>
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <FlatList
        data={bills}
        refreshing={loading}
        onRefresh={() => void refresh()}
        keyExtractor={(item) => String(item.id)}
        ListEmptyComponent={loading ? undefined : <Text style={styles.empty}>No bills uploaded yet.</Text>}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Pressable onPress={() => void openBill(item)} style={styles.fileInfo}>
              <Text style={styles.name}>{item.filename}</Text>
              <Text style={styles.meta}>{item.customer_name ? `Customer: ${item.customer_name} • ` : ''}Uploaded: {new Date(item.created_at).toLocaleString()}</Text>
            </Pressable>
            <Pressable onPress={() => confirmDelete(item)} style={styles.deleteButton}><Text style={styles.deleteText}>Delete</Text></Pressable>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f7faf9', padding: 20 },
  title: { fontSize: 24, fontWeight: '800', color: '#173b36', marginBottom: 6 },
  note: { color: '#66756f', marginBottom: 14, lineHeight: 20 },
  error: { color: '#b42318', marginBottom: 10 },
  uploadButton: { backgroundColor: '#17776a', borderRadius: 10, padding: 15, alignItems: 'center', marginBottom: 14 },
  uploadText: { color: '#fff', fontWeight: '700' },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 10, flexDirection: 'row', alignItems: 'center' },
  fileInfo: { flex: 1 }, name: { fontWeight: '700', color: '#173b36' }, meta: { color: '#7a8985', fontSize: 12, marginTop: 4 },
  deleteButton: { borderRadius: 8, backgroundColor: '#fee4e2', paddingHorizontal: 10, paddingVertical: 8 }, deleteText: { color: '#b42318', fontWeight: '700' },
  empty: { textAlign: 'center', color: '#66756f', paddingTop: 60 },
});
