import { File, Paths } from 'expo-file-system';
import { api } from './api';

export type Bill = {
  id: number;
  customer_id: number | null;
  customer_name: string | null;
  filename: string;
  mime_type: string;
  size: number;
  created_at: string;
};

export type BillAsset = {
  uri: string;
  name: string;
  mimeType?: string | null;
  size?: number | null;
};

const MAX_BILL_SIZE = 10 * 1024 * 1024;

function mimeTypeFor(asset: BillAsset): string {
  if (asset.mimeType) return asset.mimeType;
  const extension = asset.name.split('.').pop()?.toLowerCase();
  if (extension === 'pdf') return 'application/pdf';
  if (extension === 'png') return 'image/png';
  if (extension === 'webp') return 'image/webp';
  if (extension === 'heic') return 'image/heic';
  if (extension === 'heif') return 'image/heif';
  return 'image/jpeg';
}

export async function listBills(): Promise<Bill[]> {
  const response = await api.get<Bill[]>('/bills');
  return response.data;
}

export async function uploadBill(asset: BillAsset, customerId?: number): Promise<Bill> {
  if (!asset.uri) throw new Error('The selected bill could not be accessed. Please choose it again.');
  if (asset.size && asset.size > MAX_BILL_SIZE) throw new Error('Bills must be 10 MB or smaller.');

  const form = new FormData();
  form.append('file', {
    uri: asset.uri,
    name: asset.name,
    type: mimeTypeFor(asset),
  } as unknown as Blob);
  if (customerId !== undefined) form.append('customer_id', String(customerId));

  const response = await api.post<Bill>('/bills', form);
  return response.data;
}

export async function deleteBill(id: number): Promise<void> {
  await api.delete(`/bills/${id}`);
}

export async function downloadBill(bill: Bill): Promise<File> {
  const response = await api.get<ArrayBuffer>(`/bills/${bill.id}/download`, { responseType: 'arraybuffer' });
  const extension = bill.filename.split('.').pop()?.replace(/[^a-zA-Z0-9]/g, '') || 'bin';
  const destination = new File(Paths.cache, `bill-${bill.id}.${extension}`);
  await destination.write(new Uint8Array(response.data));
  return destination;
}
