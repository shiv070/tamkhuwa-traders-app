import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { useEffect, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { deleteBill, listBills, LocalBill, saveBill } from '../../services/bills';

export function BillsScreen() {
  const [bills, setBills] = useState<LocalBill[]>([]);
  const [loading, setLoading] = useState(false);

  async function refresh() {
    setLoading(true);
    try {
      setBills(await listBills());
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void listBills().then(setBills);
  }, []);

  async function uploadBill() {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'image/*'],
      copyToCacheDirectory: true,
      multiple: false,
    });

    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    try {
      await saveBill(asset);
      await refresh();
      Alert.alert('Bill saved', 'The bill is stored only on this device and will not be sent to WhatsApp.');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Check device storage and try again.';
      Alert.alert('Unable to save bill', message);
    }
  }

  async function openBill(bill: LocalBill) {
    try {
      await File.preview([new File(bill.uri)]);
    } catch {
      Alert.alert('Unable to open bill', 'The file may no longer be available on this device.');
    }
  }

  function confirmDelete(bill: LocalBill) {
    Alert.alert('Delete bill', `Remove ${bill.name}?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => { await deleteBill(bill); await refresh(); } },
    ]);
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Internal bills</Text>
      <Text style={styles.note}>Stored only on this device. These files are never sent to WhatsApp.</Text>
      <Pressable onPress={() => void uploadBill()} style={styles.uploadButton}>
        <Text style={styles.uploadText}>Upload PDF or photo</Text>
      </Pressable>
      <FlatList
        data={bills}
        refreshing={loading}
        onRefresh={() => void refresh()}
        keyExtractor={(item) => item.id}
        ListEmptyComponent={loading ? undefined : <Text style={styles.empty}>No bills uploaded yet.</Text>}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Pressable onPress={() => void openBill(item)} style={styles.fileInfo}>
              <Text style={styles.name}>{item.name}</Text>
              <Text style={styles.meta}>Uploaded: {new Date(item.createdAt).toLocaleString()}</Text>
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
  uploadButton: { backgroundColor: '#17776a', borderRadius: 10, padding: 15, alignItems: 'center', marginBottom: 14 },
  uploadText: { color: '#fff', fontWeight: '700' },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 10, flexDirection: 'row', alignItems: 'center' },
  fileInfo: { flex: 1 }, name: { fontWeight: '700', color: '#173b36' }, meta: { color: '#7a8985', fontSize: 12, marginTop: 4 },
  deleteButton: { borderRadius: 8, backgroundColor: '#fee4e2', paddingHorizontal: 10, paddingVertical: 8 }, deleteText: { color: '#b42318', fontWeight: '700' },
  empty: { textAlign: 'center', color: '#66756f', paddingTop: 60 },
});
