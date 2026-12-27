// Web-preview shim: printing to a file is a phone feature. The web path in
// src/report/pdf.ts opens the browser print dialog instead and never reaches this.
export async function printToFileAsync(): Promise<{ uri: string }> {
  throw new Error('expo-print is not available in the web preview');
}
