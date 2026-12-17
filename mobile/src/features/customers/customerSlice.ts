import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { api, getApiError, retryOnce } from '../../services/api';

export type Customer = {
  id: number; name: string; phone_e164: string; masked_phone: string; consent: boolean;
  status: 'PENDING' | 'SENT' | 'FAILED'; provider_message_id: string | null; error_reason: string | null;
  created_at: string; updated_at: string; wa_link?: string | null;
};

interface CustomerState { items: Customer[]; isLoading: boolean; isSubmitting: boolean; error: string | null; duplicate: { customerId: number; message: string } | null; }
const initialState: CustomerState = { items: [], isLoading: false, isSubmitting: false, error: null, duplicate: null };

export const fetchCustomers = createAsyncThunk('customers/fetch', async (_, { rejectWithValue }) => {
  try { const response = await retryOnce(() => api.get('/customers?limit=100&offset=0')); return response.data.items as Customer[]; }
  catch (error) { return rejectWithValue(getApiError(error)); }
});

export const createCustomer = createAsyncThunk('customers/create', async (payload: { name: string; mobile: string; confirm_duplicate?: boolean }, { rejectWithValue }) => {
  try { const response = await retryOnce(() => api.post('/customers', payload)); return response.data as Customer; }
  catch (error: unknown) {
    const axiosError = error as { response?: { status?: number; data?: { error?: { code?: string; message?: string } } } };
    if (axiosError.response?.status === 409) {
      return rejectWithValue({ duplicate: { customerId: 0, message: axiosError.response.data?.error?.message ?? 'This phone was added recently.' } });
    }
    return rejectWithValue({ message: getApiError(error) });
  }
});

export const resendCustomer = createAsyncThunk('customers/resend', async (id: number, { rejectWithValue }) => {
  try { const response = await retryOnce(() => api.post(`/customers/${id}/resend`)); return response.data as Customer; }
  catch (error) { return rejectWithValue(getApiError(error)); }
});

export const confirmStatus = createAsyncThunk('customers/status', async ({ id, status }: { id: number; status: 'SENT' | 'FAILED' }, { rejectWithValue }) => {
  try { const response = await retryOnce(() => api.patch(`/customers/${id}/status`, { status })); return response.data as Customer; }
  catch (error) { return rejectWithValue(getApiError(error)); }
});

const customerSlice = createSlice({
  name: 'customers', initialState,
  reducers: {
    clearCustomerError: (state) => { state.error = null; },
    clearDuplicate: (state) => { state.duplicate = null; },
    clearCustomerHistory: (state) => { state.items = []; state.error = null; state.duplicate = null; },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchCustomers.pending, (state) => { state.isLoading = true; state.error = null; })
      .addCase(fetchCustomers.fulfilled, (state, action) => { state.isLoading = false; state.items = action.payload; })
      .addCase(fetchCustomers.rejected, (state, action) => { state.isLoading = false; state.error = action.payload as string; })
      .addCase(createCustomer.pending, (state) => { state.isSubmitting = true; state.error = null; state.duplicate = null; })
      .addCase(createCustomer.fulfilled, (state, action) => { state.isSubmitting = false; state.items = [action.payload, ...state.items]; })
      .addCase(createCustomer.rejected, (state, action) => {
        state.isSubmitting = false;
        const payload = action.payload as { duplicate?: CustomerState['duplicate']; message?: string };
        state.duplicate = payload?.duplicate ?? null;
        state.error = payload?.message ?? null;
      })
      .addCase(resendCustomer.fulfilled, (state, action) => { state.items = state.items.map((item) => item.id === action.payload.id ? action.payload : item); })
      .addCase(confirmStatus.fulfilled, (state, action) => { state.items = state.items.map((item) => item.id === action.payload.id ? action.payload : item); });
  },
});

export const { clearCustomerError, clearDuplicate, clearCustomerHistory } = customerSlice.actions;
export default customerSlice.reducer;
