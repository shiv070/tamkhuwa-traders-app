import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import { copyAsync } from 'expo-file-system/legacy';

export type LocalBill = {
  id: string;
  name: string;
  uri: string;
  mimeType?: string;
  size?: number;
  createdAt: string;
};

const STORAGE_KEY = 'tamkhuwa_local_bills';
const CUSTOMER_ATTACHMENTS_KEY = 'tamkhuwa_customer_attachments';

export type CustomerAttachments = {
  phoneE164: string;
  billId?: string;
  billName?: string;
  pictureUri?: string;
  pictureName?: string;
  updatedAt: string;
};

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
  await copyAsync({ from: asset.uri, to: destination.uri });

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

export async function saveCustomerAttachments(attachments: CustomerAttachments): Promise<void> {
  const raw = await AsyncStorage.getItem(CUSTOMER_ATTACHMENTS_KEY);
  const records = raw ? (JSON.parse(raw) as CustomerAttachments[]) : [];
  const next = [attachments, ...records.filter((record) => record.phoneE164 !== attachments.phoneE164)].slice(0, 500);
  await AsyncStorage.setItem(CUSTOMER_ATTACHMENTS_KEY, JSON.stringify(next));
}

export async function getCustomerAttachments(phoneE164: string): Promise<CustomerAttachments | null> {
  const raw = await AsyncStorage.getItem(CUSTOMER_ATTACHMENTS_KEY);
  if (!raw) return null;
  const records = JSON.parse(raw) as CustomerAttachments[];
  return records.find((record) => record.phoneE164 === phoneE164) ?? null;
}
