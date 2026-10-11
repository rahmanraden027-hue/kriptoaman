/// <reference types="vite/client" />

/**
 * Type-only EIP-1193 boundary for injected providers.
 * No runtime provider injection, network request or transaction permission is created here.
 * Unknown requests remain unknown; callers must validate values before use.
 */
interface KriptoAmanEip1193Provider {
  request(args: { method: 'eth_accounts' | 'eth_requestAccounts'; params?: readonly unknown[] }): Promise<string[]>;
  request(args: { method: 'eth_chainId'; params?: readonly unknown[] }): Promise<string>;
  request(args: { method: 'eth_getBalance'; params?: readonly unknown[] }): Promise<string>;
  request(args: { method: 'eth_sendTransaction'; params?: readonly unknown[] }): Promise<string>;
  request(args: { method: string; params?: readonly unknown[] | Record<string, unknown> }): Promise<unknown>;
  on?(event: string, listener: (...args: unknown[]) => void): void;
  removeListener?(event: string, listener: (...args: unknown[]) => void): void;
  isMetaMask?: boolean;
}
interface Window {
  ethereum?: KriptoAmanEip1193Provider;
}
