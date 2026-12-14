import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import type {
  Adjustment,
  AuthResponse,
  ChainTypeItem,
  DashboardStats,
  FinishingTransaction,
  FinishingVendor,
  InventoryItem,
  Labourer,
  LabourTransaction,
  OpeningBalance,
  ProfileResponse,
  Purchase,
  Sale,
  Shop,
  Supplier,
  TypeBalance,
  Vendor,
  Expense,
  PersonTotals,
  MonthlyReport,
  SessionsResponse,
} from "../types";

const TOKEN_KEY = "chaintrack_auth_token";
const API_URL_KEY = "chaintrack_api_url";

function detectDefaultApiUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (envUrl) return envUrl.replace(/\/+$/, "");

  // Installed builds and over-the-air updates must always reach the live site,
  // even if the environment variable wasn't set when the bundle was made.
  if (!__DEV__) return "https://chaintrack-mocha.vercel.app";

  const hostUri =
    Constants.expoConfig?.hostUri ??
    (Constants as unknown as { manifest2?: { extra?: { expoGo?: { debuggerHost?: string } } } })
      .manifest2?.extra?.expoGo?.debuggerHost;

  if (hostUri) {
    const host = hostUri.split(":")[0];
    if (host) return `http://${host}:3000`;
  }

  return "http://localhost:3000";
}

// Shown under "Signed-in devices". Headers must be plain ASCII.
function deviceName(): string {
  const info = Platform.constants as { Brand?: string; Model?: string };
  const phone = [info.Brand, info.Model].filter(Boolean).join(" ") || Platform.OS;
  return `ForgeOS app on ${phone}`.replace(/[^\x20-\x7E]/g, "");
}

let cachedBaseUrl: string | null = null;
let cachedToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function setOnUnauthorized(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

export async function getApiBaseUrl(): Promise<string> {
  if (cachedBaseUrl) return cachedBaseUrl;
  const saved = await AsyncStorage.getItem(API_URL_KEY);
  cachedBaseUrl = (saved?.trim() || detectDefaultApiUrl()).replace(/\/+$/, "");
  return cachedBaseUrl;
}

export async function setApiBaseUrl(url: string): Promise<string> {
  const cleaned = url.trim().replace(/\/+$/, "");
  if (!cleaned) {
    await AsyncStorage.removeItem(API_URL_KEY);
    cachedBaseUrl = detectDefaultApiUrl();
  } else {
    await AsyncStorage.setItem(API_URL_KEY, cleaned);
    cachedBaseUrl = cleaned;
  }
  return cachedBaseUrl;
}

export async function getStoredToken(): Promise<string | null> {
  if (cachedToken) return cachedToken;
  try {
    cachedToken = await SecureStore.getItemAsync(TOKEN_KEY);
  } catch {
    cachedToken = await AsyncStorage.getItem(TOKEN_KEY);
  }
  return cachedToken;
}

export async function setStoredToken(token: string | null): Promise<void> {
  cachedToken = token;
  try {
    if (token) await SecureStore.setItemAsync(TOKEN_KEY, token);
    else await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch {
    if (token) await AsyncStorage.setItem(TOKEN_KEY, token);
    else await AsyncStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const baseUrl = await getApiBaseUrl();
  const token = await getStoredToken();

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-Device": deviceName(),
    ...(options?.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  // Reads are retried: the first request after the server or database has been idle can fail.
  // Writes are never retried, so an entry can't be saved twice.
  const isRead = !options?.method || options.method === "GET";
  const attempts = isRead ? 3 : 1;
  let res: Response | null = null;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    // Reads give up after 15s and try again. Writes have no timeout, so a slow save isn't reported as failed.
    const abort = isRead ? new AbortController() : null;
    const timer = abort ? setTimeout(() => abort.abort(), 15000) : null;
    try {
      res = await fetch(`${baseUrl}${path}`, { ...options, headers, signal: abort?.signal });
    } catch {
      res = null;
    } finally {
      if (timer) clearTimeout(timer);
    }
    if ((res && res.status < 500) || attempt === attempts) break;
    await new Promise((resolve) => setTimeout(resolve, attempt * 1500));
  }
  if (!res) {
    throw new Error(
      isRead || path.startsWith("/api/mobile/") || path === "/api/forgot-password"
        ? "No connection. Check your internet and try again."
        : "No connection. Check the list before saving again."
    );
  }

  const text = await res.text();
  let json: Record<string, unknown> | null = null;
  try {
    json = text ? (JSON.parse(text) as Record<string, unknown>) : null;
  } catch {
    json = null;
  }

  if (!res.ok) {
    if (res.status === 401 && unauthorizedHandler && !path.startsWith("/api/mobile/")) {
      unauthorizedHandler();
    }
    const errMsg =
      (typeof json?.error === "string" && json.error) ||
      (typeof json?.message === "string" && json.message) ||
      `Request failed (${res.status})`;
    throw new Error(errMsg);
  }

  return json as T;
}

export const mobileApi = {
  login: (body: { email: string; password: string }) =>
    request<AuthResponse>("/api/mobile/login", { method: "POST", body: JSON.stringify(body) }),
  register: (body: {
    businessName: string;
    ownerName: string;
    email: string;
    phone: string;
    password: string;
    confirmPassword: string;
  }) => request<AuthResponse>("/api/mobile/register", { method: "POST", body: JSON.stringify(body) }),
  // Takes the token explicitly because it is already removed from the phone by now
  logout: (token: string) =>
    request("/api/mobile/logout", { method: "POST", headers: { Authorization: `Bearer ${token}` } }),
  getSessions: () => request<SessionsResponse>("/api/sessions"),
  logoutDevice: (id: string) => request(`/api/sessions/${id}`, { method: "DELETE" }),
  logoutAll: () => request("/api/sessions", { method: "DELETE" }),
  forgotPassword: (body: { email: string; phone: string; newPassword: string; keepOtherDevices: boolean }) =>
    request<{ success: boolean }>("/api/forgot-password", { method: "POST", body: JSON.stringify(body) }),

  completeSetup: (body: Record<string, unknown>) =>
    request<{ success: boolean }>("/api/setup", { method: "POST", body: JSON.stringify(body) }),

  listChainTypes: () => request<ChainTypeItem[]>("/api/chain-types"),
  createChainType: (body: { name: string; chainsPerKg: number }) =>
    request<ChainTypeItem>("/api/chain-types", { method: "POST", body: JSON.stringify(body) }),
  updateChainType: (id: string, body: { name?: string; chainsPerKg?: number; active?: boolean }) =>
    request<ChainTypeItem>(`/api/chain-types/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  deleteChainType: (id: string) =>
    request<{ success: boolean }>(`/api/chain-types/${id}`, { method: "DELETE" }),

  getDashboard: () => request<DashboardStats>("/api/dashboard"),
  getInventory: () => request<InventoryItem[]>("/api/inventory"),
  getOpeningBalance: () => request<OpeningBalance>("/api/opening-balance"),
  updateOpeningBalance: (body: { balances: Record<string, TypeBalance> } | Record<string, number>) =>
    request<OpeningBalance>("/api/opening-balance", { method: "PUT", body: JSON.stringify(body) }),

  listAdjustments: () => request<Adjustment[]>("/api/adjustments"),
  createAdjustment: (body: {
    inventoryType: string;
    adjustmentType: "ADD" | "REMOVE";
    quantity: number;
    reason: string;
    adjustmentDate: string;
  }) => request("/api/adjustments", { method: "POST", body: JSON.stringify(body) }),

  listPurchases: () => request<Purchase[]>("/api/purchases"),
  createPurchase: (body: {
    supplierId: string;
    chainType: string;
    kilograms: number;
    pricePerKg: number;
    purchaseDate: string;
  }) => request("/api/purchases", { method: "POST", body: JSON.stringify(body) }),

  listLabourTransactions: () => request<LabourTransaction[]>("/api/labour-transactions"),
  createLabourTransaction: (body: {
    labourerId: string;
    chainType: string;
    chainsGiven: number;
    chainsReceived: number;
    transactionDate: string;
    notes?: string | null;
  }) => request("/api/labour-transactions", { method: "POST", body: JSON.stringify(body) }),

  updatePurchase: (id: string, body: Record<string, unknown>) =>
    request(`/api/purchases/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  deletePurchase: (id: string) => request<{ success: boolean }>(`/api/purchases/${id}`, { method: "DELETE" }),
  updateLabourTransaction: (id: string, body: Record<string, unknown>) =>
    request(`/api/labour-transactions/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  deleteLabourTransaction: (id: string) => request<{ success: boolean }>(`/api/labour-transactions/${id}`, { method: "DELETE" }),
  updateFinishingTransaction: (id: string, body: Record<string, unknown>) =>
    request(`/api/finishing-transactions/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  deleteFinishingTransaction: (id: string) => request<{ success: boolean }>(`/api/finishing-transactions/${id}`, { method: "DELETE" }),
  updateSale: (id: string, body: Record<string, unknown>) =>
    request(`/api/sales/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  deleteSale: (id: string) => request<{ success: boolean }>(`/api/sales/${id}`, { method: "DELETE" }),

  listExpenses: () => request<Expense[]>("/api/expenses"),
  createExpense: (body: { amount: number; note: string; expenseDate: string }) =>
    request<Expense>("/api/expenses", { method: "POST", body: JSON.stringify(body) }),
  updateExpense: (id: string, body: { amount: number; note: string; expenseDate: string }) =>
    request<Expense>(`/api/expenses/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  deleteExpense: (id: string) => request<{ success: boolean }>(`/api/expenses/${id}`, { method: "DELETE" }),

  getPeopleSummary: (kind: "labourers" | "vendors" | "shops", from?: string, to?: string) => {
    const q = new URLSearchParams({ kind });
    if (from) q.set("from", from);
    if (to) q.set("to", to);
    return request<PersonTotals[]>(`/api/people-summary?${q.toString()}`);
  },
  getMonthlyReport: (from?: string) =>
    request<MonthlyReport>(`/api/monthly-revenue${from ? `?from=${encodeURIComponent(from)}` : ""}`),

  listFinishingTransactions: () => request<FinishingTransaction[]>("/api/finishing-transactions"),
  createFinishingTransaction: (body: {
    vendorId: string;
    chainType: string;
    chainsGiven: number;
    finishedChainsReceived: number;
    finishedLength?: number;
    ratePerPiece?: number | null;
    transactionDate: string;
    notes?: string | null;
  }) => request("/api/finishing-transactions", { method: "POST", body: JSON.stringify(body) }),

  listSales: () => request<Sale[]>("/api/sales"),
  createSale: (body: {
    shopId: string;
    chainType: string;
    chainCount: number;
    length?: number;
    pricePerChain: number;
    saleDate: string;
  }) => request("/api/sales", { method: "POST", body: JSON.stringify(body) }),

  listLabourers: () => request<Labourer[]>("/api/labourers"),
  createLabourer: (body: { name: string; phone?: string; rates?: Record<string, number> }) =>
    request<Labourer>("/api/labourers", { method: "POST", body: JSON.stringify(body) }),
  updateLabourer: (id: string, body: { name: string; phone?: string; rates?: Record<string, number>; active?: boolean }) =>
    request<Labourer>(`/api/labourers/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  deleteLabourer: (id: string) =>
    request<{ success: boolean }>(`/api/labourers/${id}`, { method: "DELETE" }),

  listFinishingVendors: () => request<FinishingVendor[]>("/api/finishing-vendors"),
  listVendors: () => request<Vendor[]>("/api/vendors"),
  createVendor: (body: {
    type: "SUPPLIER" | "FINISHING";
    name: string;
    phone?: string;
    area?: string;
    rates?: Record<string, number>;
  }) => request("/api/vendors", { method: "POST", body: JSON.stringify(body) }),
  updateVendor: (
    id: string,
    body: {
      type: "SUPPLIER" | "FINISHING";
      active?: boolean;
      name: string;
      phone?: string;
      area?: string;
      rates?: Record<string, number>;
    }
  ) => request(`/api/vendors/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  deleteVendor: (id: string, type: "SUPPLIER" | "FINISHING") =>
    request<{ success: boolean }>(`/api/vendors/${id}?type=${type}`, { method: "DELETE" }),

  listShops: () => request<Shop[]>("/api/shops"),
  createShop: (body: { name: string; phone?: string; area?: string; rates?: Record<string, number> }) =>
    request<Shop>("/api/shops", { method: "POST", body: JSON.stringify(body) }),
  updateShop: (id: string, body: { name: string; phone?: string; area?: string; rates?: Record<string, number>; active?: boolean }) =>
    request<Shop>(`/api/shops/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  deleteShop: (id: string) =>
    request<{ success: boolean }>(`/api/shops/${id}`, { method: "DELETE" }),

  listSuppliers: () => request<Supplier[]>("/api/suppliers"),
  createSupplier: (body: { name: string; phone: string; area?: string }) =>
    request<Supplier>("/api/suppliers", { method: "POST", body: JSON.stringify(body) }),
  updateSupplier: (id: string, body: { name: string; phone: string; area?: string }) =>
    request<Supplier>(`/api/suppliers/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  deleteSupplier: (id: string) =>
    request<{ success: boolean }>(`/api/suppliers/${id}`, { method: "DELETE" }),

  getProfile: () => request<ProfileResponse>("/api/profile"),
  updateProfile: (body: {
    business: { name: string; ownerName: string; phone: string; logo?: string; address?: string };
  }) => request<{ success: boolean; business: ProfileResponse["business"] }>("/api/profile", {
    method: "PUT",
    body: JSON.stringify(body),
  }),

  uploadImage: async (uri: string, mimeType = "image/jpeg"): Promise<{ url: string }> => {
    const baseUrl = await getApiBaseUrl();
    const token = await getStoredToken();
    const formData = new FormData();
    formData.append("file", {
      uri,
      name: "logo.jpg",
      type: mimeType,
    } as unknown as Blob);

    const res = await fetch(`${baseUrl}/api/upload`, {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      body: formData,
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error(data?.error || "Upload failed");
    return data as { url: string };
  },
};
