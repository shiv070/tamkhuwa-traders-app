import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import type { AppDispatch, RootState } from '../store/store';
import { restoreSession } from '../features/auth/authSlice';
import { LoginScreen } from '../features/auth/LoginScreen';
import { AddCustomerScreen } from '../features/customers/AddCustomerScreen';
import { CustomersScreen } from '../features/customers/CustomersScreen';
import { SettingsScreen } from '../features/customers/SettingsScreen';
import { BillsScreen } from '../features/bills/BillsScreen';

const Stack = createNativeStackNavigator();
const Tabs = createBottomTabNavigator();

function MainTabs() {
  return (
    <Tabs.Navigator screenOptions={{ headerTitle: 'Tamkhuwa Traders', tabBarActiveTintColor: '#17776a' }}>
      <Tabs.Screen name="Customers" component={CustomersScreen} />
      <Tabs.Screen name="Add" component={AddCustomerScreen} />
      <Tabs.Screen name="Settings" component={SettingsScreen} />
      <Tabs.Screen name="Bills" component={BillsScreen} />
    </Tabs.Navigator>
  );
}

export function AppNavigator() {
  const dispatch = useDispatch<AppDispatch>();
  const { token, isRestoring } = useSelector((state: unknown) => (state as RootState).auth);

  useEffect(() => { void dispatch(restoreSession()); }, [dispatch]);

  if (isRestoring) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator size="large" /></View>;

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {token ? <Stack.Screen name="Main" component={MainTabs} /> : <Stack.Screen name="Login" component={LoginScreen} />}
    </Stack.Navigator>
  );
}
