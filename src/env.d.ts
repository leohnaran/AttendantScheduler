/// <reference types="vite/client" />

declare const __APP_VERSION__: string;

type PersistedAppData = Partial<import('./store/useAppStore').AppState>;

interface Window {
  electronAPI?: {
    loadData: () => Promise<{ success: boolean; data?: PersistedAppData; error?: string }>;
    saveData: (data: PersistedAppData) => Promise<{ success: boolean; error?: string }>;
  };
}

declare module 'crypto-js' {
  interface WordArray {
    toString(encoder?: unknown): string;
  }
  interface Encoder {
    parse(str: string): WordArray;
  }
  const CryptoJS: {
    lib: {
      WordArray: {
        random(nBytes: number): WordArray;
      };
    };
    PBKDF2(
      password: string | WordArray,
      salt: string | WordArray,
      cfg?: { keySize?: number; iterations?: number }
    ): WordArray;
    AES: {
      encrypt(
        message: string | WordArray,
        key: string | WordArray,
        cfg?: { iv?: WordArray }
      ): { toString(): string };
      decrypt(
        ciphertext: string,
        key: string | WordArray,
        cfg?: { iv?: WordArray }
      ): { toString(encoder?: unknown): string };
    };
    enc: {
      Utf8: Encoder;
      Base64: Encoder;
    };
  };
  export default CryptoJS;
}

declare module 'file-saver' {
  export function saveAs(data: Blob | string, filename?: string): void;
}
