import { Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useDispatch } from 'react-redux';
import type { AppDispatch } from '../../store/store';
import { logout } from '../auth/authSlice';
import { clearCustomerHistory } from './customerSlice';
import { api, getApiError } from '../../services/api';

const template = 'नमस्ते {name} जी,\nतमकुहवा ट्रेडर्स से खरीदारी करने के लिए आपका धन्यवाद। हमें आपके विश्वास और सहयोग की बहुत सराहना है। किसी भी सहायता के लिए इसी संदेश का जवाब दें।';

export function SettingsScreen() {
  const dispatch = useDispatch<AppDispatch>();
  function signOut() {
    Alert.alert('Log out', 'Log out of this device?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log out', style: 'destructive', onPress: () => dispatch(logout()) },
    ]);
  }
  function confirmClearHistory() {
    Alert.alert('Clear customer history?', 'This deletes every saved customer name and phone number from your account. Uploaded bills remain, but their customer links are removed. This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete history', style: 'destructive', onPress: async () => {
        try {
          await api.delete('/customers/history');
          dispatch(clearCustomerHistory());
          Alert.alert('History cleared', 'Saved customer names and phone numbers have been deleted.');
        } catch (error) {
          Alert.alert('Unable to clear history', getApiError(error));
        }
      } },
    ]);
  }
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Settings</Text>
      <Text style={styles.label}>हिंदी धन्यवाद संदेश</Text>
      <View style={styles.preview}>
        <Image source={require('../../../assets/tamkhuwa-thank-you.jpg')} style={styles.image} resizeMode="cover" />
        <Text style={styles.template}>{template}</Text>
      </View>
      <Pressable onPress={confirmClearHistory} style={styles.clearHistory}><Text style={styles.clearHistoryText}>Clear customer history</Text></Pressable>
      <Pressable onPress={signOut} style={styles.logout}><Text style={styles.logoutText}>Logout</Text></Pressable>
    </View>
  );
}

const styles = StyleSheet.create({ container: { flex: 1, backgroundColor: '#f7faf9', padding: 20 }, title: { fontSize: 24, fontWeight: '800', color: '#173b36', marginBottom: 20 }, label: { fontWeight: '700', marginBottom: 8 }, preview: { backgroundColor: '#fff', borderRadius: 12, padding: 16 }, image: { width: '100%', height: 180, borderRadius: 10, marginBottom: 12 }, template: { color: '#40514d', lineHeight: 22 }, clearHistory: { backgroundColor: '#fee4e2', borderRadius: 10, padding: 15, alignItems: 'center', marginTop: 24 }, clearHistoryText: { color: '#b42318', fontWeight: '800' }, logout: { backgroundColor: '#e7efed', borderRadius: 10, padding: 15, alignItems: 'center', marginTop: 12 }, logoutText: { color: '#173b36', fontWeight: '800' } });
