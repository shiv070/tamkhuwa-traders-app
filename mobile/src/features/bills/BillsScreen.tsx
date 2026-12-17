import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Bill, deleteBill, downloadBill, ElectricityBillRecord, getElectricityRecordText, listBills, listElectricityRecords, retryBillExtraction, uploadBill } from '../../services/bills';

export function BillsScreen() {
  const [bills, setBills] = useState<Bill[]>([]);
  const [records, setRecords] = useState<ElectricityBillRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [nextBills, nextRecords] = await Promise.all([listBills(), listElectricityRecords()]);
      setBills(nextBills);
      setRecords(nextRecords);
      setError(null);
    } catch {
      setError('Unable to load bills. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { void refresh(); }, [refresh]));

  useEffect(() => {
    if (!records.some((record) => record.status === 'PROCESSING')) return;
    const timer = setInterval(() => { void refresh(); }, 4000);
    return () => clearInterval(timer);
  }, [records, refresh]);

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

  async function viewExtractedText(record: ElectricityBillRecord) {
    try {
      const text = await getElectricityRecordText(record.id);
      const preview = text ? `${text.slice(0, 3000)}${text.length > 3000 ? '\n…' : ''}` : 'No text could be read from this bill.';
      Alert.alert(`Extracted text · ${record.bill_filename}`, preview);
    } catch {
      Alert.alert('Unable to load extracted text', 'Check your connection and try again.');
    }
  }

  async function retryExtraction(bill: Bill) {
    try {
      await retryBillExtraction(bill.id);
      await refresh();
    } catch {
      Alert.alert('Unable to read bill', 'Check your connection and try again.');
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
        initialNumToRender={10}
        maxToRenderPerBatch={10}
        windowSize={7}
        ListEmptyComponent={loading ? <ActivityIndicator style={styles.emptySpinner} color="#17776a" /> : <Text style={styles.empty}>No bills uploaded yet.</Text>}
        ListHeaderComponent={
          <View style={styles.recordsSection}>
            <Text style={styles.sectionTitle}>Electricity bill records</Text>
            <Text style={styles.note}>Details are read from uploaded bills automatically. Check the original bill because OCR can make mistakes.</Text>
            <View style={styles.tableHeader}>
              <Text style={[styles.tableCell, styles.dateColumn, styles.tableHeading]}>Bill date</Text>
              <Text style={[styles.tableCell, styles.consumerColumn, styles.tableHeading]}>Consumer</Text>
              <Text style={[styles.tableCell, styles.numberColumn, styles.tableHeading]}>Units</Text>
              <Text style={[styles.tableCell, styles.numberColumn, styles.tableHeading]}>Amount</Text>
            </View>
            {records.filter((record) => record.is_electricity_bill !== false).length === 0 ? (
              <Text style={styles.emptyRecords}>No electricity bill details extracted yet.</Text>
            ) : records.filter((record) => record.is_electricity_bill !== false).map((record) => (
              <Pressable key={record.id} onPress={() => void viewExtractedText(record)} style={styles.recordRow}>
                <Text style={[styles.tableCell, styles.dateColumn]}>{record.bill_date ? new Date(`${record.bill_date}T00:00:00`).toLocaleDateString() : new Date(record.extracted_at).toLocaleDateString()}</Text>
                <Text style={[styles.tableCell, styles.consumerColumn]} numberOfLines={1}>{record.consumer_number ?? record.provider ?? '—'}</Text>
                <Text style={[styles.tableCell, styles.numberColumn]}>{record.units_consumed ?? '—'}</Text>
                <Text style={[styles.tableCell, styles.numberColumn]}>{record.amount_due == null ? '—' : record.amount_due.toFixed(2)}</Text>
                <Text style={styles.recordMeta}>{record.customer_name ? `${record.customer_name} · ` : ''}{record.status === 'EXTRACTED' ? record.bill_filename : `${record.bill_filename} · ${record.status.replaceAll('_', ' ')}`}</Text>
              </Pressable>
            ))}
            <Text style={styles.sectionTitle}>Uploaded bills</Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Pressable onPress={() => void openBill(item)} style={styles.fileInfo}>
              <Text style={styles.name}>{item.filename}</Text>
              <Text style={styles.meta}>{item.customer_name ? `Customer: ${item.customer_name} • ` : ''}Uploaded: {new Date(item.created_at).toLocaleString()}</Text>
            </Pressable>
            <View style={styles.fileActions}>
              {(() => {
                const record = records.find((row) => row.bill_id === item.id);
                return !record || (record.status !== 'PROCESSING' && record.status !== 'EXTRACTED' && record.status !== 'NOT_ELECTRICITY')
                  ? <Pressable onPress={() => void retryExtraction(item)} style={styles.extractButton}><Text style={styles.extractText}>{record ? 'Retry read' : 'Read bill'}</Text></Pressable>
                  : null;
              })()}
              <Pressable onPress={() => confirmDelete(item)} style={styles.deleteButton}><Text style={styles.deleteText}>Delete</Text></Pressable>
            </View>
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
  recordsSection: { marginBottom: 10 },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: '#173b36', marginTop: 8, marginBottom: 8 },
  error: { color: '#b42318', marginBottom: 10 },
  uploadButton: { backgroundColor: '#17776a', borderRadius: 10, padding: 15, alignItems: 'center', marginBottom: 14 },
  uploadText: { color: '#fff', fontWeight: '700' },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 10, flexDirection: 'row', alignItems: 'center' },
  tableHeader: { flexDirection: 'row', backgroundColor: '#e9f2ef', paddingVertical: 9, borderTopLeftRadius: 8, borderTopRightRadius: 8 },
  recordRow: { flexDirection: 'row', flexWrap: 'wrap', backgroundColor: '#fff', paddingVertical: 10, paddingHorizontal: 2, borderBottomWidth: 1, borderColor: '#e4eae8' },
  tableCell: { color: '#344a45', fontSize: 11, paddingHorizontal: 3 },
  tableHeading: { fontWeight: '800', color: '#173b36' },
  dateColumn: { width: '23%' }, consumerColumn: { width: '29%' }, numberColumn: { width: '24%', textAlign: 'right' },
  recordMeta: { width: '100%', fontSize: 10, color: '#7a8985', marginTop: 6, paddingHorizontal: 3 },
  emptyRecords: { backgroundColor: '#fff', color: '#66756f', padding: 12, fontSize: 12 },
  fileInfo: { flex: 1 }, name: { fontWeight: '700', color: '#173b36' }, meta: { color: '#7a8985', fontSize: 12, marginTop: 4 },
  fileActions: { alignItems: 'flex-end', gap: 6 }, extractButton: { borderRadius: 8, backgroundColor: '#e9f2ef', paddingHorizontal: 10, paddingVertical: 7 }, extractText: { color: '#17776a', fontWeight: '700', fontSize: 11 },
  deleteButton: { borderRadius: 8, backgroundColor: '#fee4e2', paddingHorizontal: 10, paddingVertical: 8 }, deleteText: { color: '#b42318', fontWeight: '700' },
  empty: { textAlign: 'center', color: '#66756f', paddingTop: 60 },
  emptySpinner: { marginVertical: 30 },
});
