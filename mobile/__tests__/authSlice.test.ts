import authReducer, { logout } from '../src/features/auth/authSlice';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));

describe('auth reducer', () => {
  it('returns initial unauthenticated state', () => {
    expect(authReducer(undefined, { type: 'unknown' }).token).toBeNull();
  });

  it('logout fulfilled clears session state', () => {
    const state = authReducer({ token: 'token', username: 'owner', isRestoring: false, isLoading: false, error: null }, logout.fulfilled(undefined, 'request'));
    expect(state.token).toBeNull();
    expect(state.username).toBeNull();
  });
});
