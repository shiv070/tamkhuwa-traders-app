import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { restoreSession } from '../features/auth/authSlice';
import { LoginScreen } from '../features/auth/LoginScreen';
import { AddCustomerScreen } from '../features/customers/AddCustomerScreen';
import { CustomersScreen } from '../features/customers/CustomersScreen';
import { SettingsScreen } from '../features/customers/SettingsScreen';

const Stack = createNativeStackNavigator();
const Tabs = createBottomTabNavigator();

function MainTabs() {
  return (
    <Tabs.Navigator screenOptions={{ headerTitle: 'Tamkhuwa Traders', tabBarActiveTintColor: '#17776a' }}>
      <Tabs.Screen name="Customers" component={CustomersScreen} />
      <Tabs.Screen name="Add" component={AddCustomerScreen} />
      <Tabs.Screen name="Settings" component={SettingsScreen} />
    </Tabs.Navigator>
  );
}

export function AppNavigator() {
  const dispatch = useAppDispatch();
  const { token, isRestoring } = useAppSelector((state) => state.auth);

  useEffect(() => { void dispatch(restoreSession()); }, [dispatch]);

  if (isRestoring) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator size="large" /></View>;

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {token ? <Stack.Screen name="Main" component={MainTabs} /> : <Stack.Screen name="Login" component={LoginScreen} />}
    </Stack.Navigator>
  );
}
