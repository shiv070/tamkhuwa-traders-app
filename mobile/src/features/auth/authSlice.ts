import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import * as SecureStore from 'expo-secure-store';
import { api, getApiError, retryOnce } from '../../services/api';

interface AuthState {
  token: string | null;
  username: string | null;
  isRestoring: boolean;
  isLoading: boolean;
  error: string | null;
}

const initialState: AuthState = { token: null, username: null, isRestoring: true, isLoading: false, error: null };

export const restoreSession = createAsyncThunk('auth/restore', async () => {
  const token = await SecureStore.getItemAsync('auth_token');
  if (!token) return null;
  const response = await retryOnce(() => api.get('/auth/me'));
  return { token, username: response.data.username as string };
});

export const login = createAsyncThunk('auth/login', async (credentials: { username: string; password: string }, { rejectWithValue }) => {
  try {
    const response = await retryOnce(() => api.post('/auth/login', credentials));
    const token = response.data.access_token as string;
    await SecureStore.setItemAsync('auth_token', token);
    const me = await api.get('/auth/me');
    return { token, username: me.data.username as string };
  } catch (error) {
    return rejectWithValue(getApiError(error));
  }
});

export const logout = createAsyncThunk('auth/logout', async () => {
  await SecureStore.deleteItemAsync('auth_token');
});

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: { clearAuthError: (state) => { state.error = null; } },
  extraReducers: (builder) => {
    builder
      .addCase(restoreSession.pending, (state) => { state.isRestoring = true; })
      .addCase(restoreSession.fulfilled, (state, action) => {
        state.isRestoring = false;
        state.token = action.payload?.token ?? null;
        state.username = action.payload?.username ?? null;
      })
      .addCase(restoreSession.rejected, (state) => { state.isRestoring = false; state.token = null; })
      .addCase(login.pending, (state) => { state.isLoading = true; state.error = null; })
      .addCase(login.fulfilled, (state, action) => { state.isLoading = false; state.token = action.payload.token; state.username = action.payload.username; })
      .addCase(login.rejected, (state, action) => { state.isLoading = false; state.error = action.payload as string; })
      .addCase(logout.fulfilled, () => initialState);
  },
});

export const { clearAuthError } = authSlice.actions;
export default authSlice.reducer;
