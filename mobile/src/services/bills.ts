import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';

export type LocalBill = {
  id: string;
  name: string;
  uri: string;
  mimeType?: string;
  size?: number;
  createdAt: string;
};

const STORAGE_KEY = 'tamkhuwa_local_bills';

function getBillsDirectory(): Directory {
  const directory = new Directory(Paths.document, 'tamkhuwa-bills');
  if (!directory.exists) directory.create();
  return directory;
}

export async function listBills(): Promise<LocalBill[]> {
  const stored = await AsyncStorage.getItem(STORAGE_KEY);
  if (!stored) return [];

  const bills = JSON.parse(stored) as LocalBill[];
  return bills.filter((bill) => new File(bill.uri).exists);
}

export async function saveBill(asset: { uri: string; name: string; mimeType?: string; size?: number }): Promise<LocalBill> {
  const directory = getBillsDirectory();
  const safeName = asset.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const destination = new File(directory, `${id}-${safeName}`);
  const source = new File(asset.uri);
  await source.copy(destination);

  const bill: LocalBill = {
    id,
    name: asset.name,
    uri: destination.uri,
    mimeType: asset.mimeType,
    size: asset.size,
    createdAt: new Date().toISOString(),
  };

  const current = await listBills();
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify([bill, ...current]));
  return bill;
}

export async function deleteBill(bill: LocalBill): Promise<void> {
  const file = new File(bill.uri);
  if (file.exists) file.delete();

  const bills = await listBills();
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(bills.filter((item) => item.id !== bill.id)));
}
