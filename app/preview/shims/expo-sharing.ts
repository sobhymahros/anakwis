// Web-preview shim: there is no share sheet in a browser. The web path in
// src/report/pdf.ts opens WhatsApp with a text summary instead and never reaches this.
export async function isAvailableAsync(): Promise<boolean> {
  return false;
}

export async function shareAsync(): Promise<void> {
  throw new Error('expo-sharing is not available in the web preview');
}
