import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { clearAuthError, login } from './authSlice';
import type { AppDispatch, RootState } from '../../store/store';

export function LoginScreen() {
  const dispatch = useDispatch<AppDispatch>();
  const { isLoading, error } = useSelector((state: unknown) => (state as RootState).auth);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => () => { dispatch(clearAuthError()); }, [dispatch]);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Tamkhuwa Traders</Text>
      <Text style={styles.subtitle}>Owner login</Text>
      <TextInput value={username} onChangeText={setUsername} placeholder="Username" autoCapitalize="none" style={styles.input} />
      <TextInput value={password} onChangeText={setPassword} placeholder="Password" secureTextEntry style={styles.input} />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Pressable disabled={isLoading || !username || !password} onPress={() => dispatch(login({ username, password }))} style={[styles.button, isLoading && styles.disabled]}>
        {isLoading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Login</Text>}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#fff' },
  title: { fontSize: 28, fontWeight: '800', color: '#173b36', textAlign: 'center' },
  subtitle: { fontSize: 16, color: '#63706d', textAlign: 'center', marginBottom: 28 },
  input: { borderWidth: 1, borderColor: '#ccd6d3', borderRadius: 10, padding: 14, marginBottom: 12 },
  button: { backgroundColor: '#17776a', borderRadius: 10, padding: 15, alignItems: 'center', marginTop: 4 },
  disabled: { opacity: 0.6 }, buttonText: { color: '#fff', fontWeight: '700' }, error: { color: '#b42318', marginBottom: 8 },
});
