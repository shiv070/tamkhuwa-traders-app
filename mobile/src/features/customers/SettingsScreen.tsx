import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useDispatch } from 'react-redux';
import type { AppDispatch } from '../../store/store';
import { logout } from '../auth/authSlice';

const template = 'Thank you {name} for shopping at Tamkhuwa Traders! We truly appreciate your purchase. For any help, just reply to this message.';

export function SettingsScreen() {
  const dispatch = useDispatch<AppDispatch>();
  function signOut() {
    Alert.alert('Log out', 'Log out of this device?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log out', style: 'destructive', onPress: () => dispatch(logout()) },
    ]);
  }
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Settings</Text>
      <Text style={styles.label}>Thank-you message template</Text>
      <View style={styles.preview}><Text style={styles.template}>{template}</Text></View>
      <Pressable onPress={signOut} style={styles.logout}><Text style={styles.logoutText}>Logout</Text></Pressable>
    </View>
  );
}

const styles = StyleSheet.create({ container: { flex: 1, backgroundColor: '#f7faf9', padding: 20 }, title: { fontSize: 24, fontWeight: '800', color: '#173b36', marginBottom: 20 }, label: { fontWeight: '700', marginBottom: 8 }, preview: { backgroundColor: '#fff', borderRadius: 12, padding: 16 }, template: { color: '#40514d', lineHeight: 22 }, logout: { backgroundColor: '#fee4e2', borderRadius: 10, padding: 15, alignItems: 'center', marginTop: 24 }, logoutText: { color: '#b42318', fontWeight: '800' } });
