import { useEffect } from 'react';
import { ActivityIndicator, Alert, FlatList, Linking, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import type { AppDispatch, RootState } from '../../store/store';
import { confirmStatus, Customer, fetchCustomers, resendCustomer } from './customerSlice';

export function CustomersScreen() {
  const dispatch = useDispatch<AppDispatch>();
  const { items, isLoading, error } = useSelector((state) => (state as RootState).customers);
  useEffect(() => { if (items.length === 0) void dispatch(fetchCustomers()); }, [dispatch, items.length]);

  async function resend(customer: Customer) {
    const result = await dispatch(resendCustomer(customer.id));
    if (resendCustomer.fulfilled.match(result) && result.payload.wa_link) {
      Alert.alert('Send message', 'Open WhatsApp and send the thank-you message.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Open WhatsApp', onPress: () => Linking.openURL(result.payload.wa_link!) },
      ]);
    }
  }

  function confirm(customer: Customer) {
    Alert.alert('Confirm delivery', 'Did you send this message in WhatsApp?', [
      { text: 'Failed', onPress: () => dispatch(confirmStatus({ id: customer.id, status: 'FAILED' })) },
      { text: 'Sent', onPress: () => dispatch(confirmStatus({ id: customer.id, status: 'SENT' })) },
    ]);
  }

  return (
    <View style={styles.container}>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <FlatList
        data={items}
        keyExtractor={(item) => String(item.id)}
        initialNumToRender={12}
        maxToRenderPerBatch={12}
        windowSize={7}
        removeClippedSubviews
        refreshControl={<RefreshControl refreshing={isLoading} onRefresh={() => { void dispatch(fetchCustomers()); }} />}
        ListEmptyComponent={isLoading ? <ActivityIndicator style={styles.loading} color="#17776a" /> : <View style={styles.empty}><Text style={styles.emptyTitle}>No customers yet</Text><Text>Add your first customer from the Add tab.</Text></View>}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.row}><Text style={styles.name}>{item.name}</Text><Text style={[styles.badge, item.status === 'SENT' && styles.sent, item.status === 'FAILED' && styles.failed]}>{item.status}</Text></View>
            <Text style={styles.phone}>{item.masked_phone}</Text>
            <Text style={styles.time}>{new Date(item.created_at).toLocaleString()}</Text>
            {item.error_reason ? <Text style={styles.error}>{item.error_reason}</Text> : null}
            <View style={styles.actions}>
              <Pressable onPress={() => resend(item)} style={styles.smallButton}><Text style={styles.smallButtonText}>Resend</Text></Pressable>
              {item.status === 'PENDING' ? <Pressable onPress={() => confirm(item)} style={styles.confirmButton}><Text style={styles.confirmText}>Confirm</Text></Pressable> : null}
            </View>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f7faf9', padding: 12 }, card: { backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 10 }, row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  name: { fontSize: 17, fontWeight: '700', color: '#173b36' }, badge: { backgroundColor: '#fff3cd', color: '#6941c6', fontSize: 12, fontWeight: '800', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 }, sent: { backgroundColor: '#d1fadf', color: '#027a48' }, failed: { backgroundColor: '#fee4e2', color: '#b42318' },
  phone: { color: '#40514d', marginTop: 6 }, time: { color: '#7a8985', fontSize: 12, marginTop: 4 }, actions: { flexDirection: 'row', marginTop: 12, gap: 8 }, smallButton: { borderWidth: 1, borderColor: '#17776a', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 }, smallButtonText: { color: '#17776a', fontWeight: '700' }, confirmButton: { backgroundColor: '#17776a', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 }, confirmText: { color: '#fff', fontWeight: '700' },
  empty: { alignItems: 'center', paddingTop: 80 }, loading: { marginTop: 80 }, emptyTitle: { fontSize: 18, fontWeight: '700', marginBottom: 6 }, error: { color: '#b42318', marginBottom: 8 },
});
