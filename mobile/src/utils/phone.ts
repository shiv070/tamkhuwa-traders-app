export function normalizeMobile(value: string): string | null {
  const trimmed = value.trim();
  const plusInput = trimmed.startsWith('+');
  const digits = trimmed.replace(/[^0-9+]/g, '');

  if (plusInput) {
    const normalized = `+${digits.replace(/[^0-9]/g, '')}`;
    return normalized.length >= 9 && normalized.length <= 16 ? normalized : null;
  }

  const local = digits.replace(/[^0-9]/g, '');
  if (/^[6789]\d{9}$/.test(local)) return `+91${local}`;
  if (/^91[6789]\d{9}$/.test(local)) return `+${local}`;
  return null;
}

export function isValidMobile(value: string): boolean {
  return normalizeMobile(value) !== null;
}
