import type {
  DashboardData,
  FinishingTransaction,
  FinishingWorker,
  Labour,
  LabourTransaction,
  MonthlyRevenueData,
  PurchaseTransaction,
  SaleTransaction,
  Shop,
  Supplier,
} from "./types";

const API_BASE = "";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    const payload = await response.text();
    throw new Error(payload || "Request failed");
  }

  return (await response.json()) as T;
}

export const api = {
  getDashboard: () => request<DashboardData>("/api/dashboard"),
  getMonthlyRevenue: () => request<MonthlyRevenueData>("/api/monthly-revenue"),
  listSuppliers: () => request<Supplier[]>("/api/suppliers"),
  createSupplier: (body: { name: string; phone: string; area?: string }) =>
    request<Supplier>("/api/suppliers", { method: "POST", body: JSON.stringify(body) }),
  updateSupplier: (id: string, body: { name: string; phone: string; area?: string }) =>
    request<Supplier>(`/api/suppliers/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  listPurchases: () => request<PurchaseTransaction[]>("/api/purchases"),
  createPurchase: (body: {
    supplierId: string;
    chainType: "OT" | "MEDIUM";
    kilograms: number;
    pricePerKg: number;
    purchaseDate: string;
  }) => request("/api/purchases", { method: "POST", body: JSON.stringify(body) }),
  listShops: () => request<Shop[]>("/api/shops"),
  createShop: (body: { name: string; phone?: string; area?: string; rateOt?: number; rateMedium?: number }) =>
    request<Shop>("/api/shops", { method: "POST", body: JSON.stringify(body) }),
  updateShop: (id: string, body: { name: string; phone?: string; area?: string; rateOt?: number; rateMedium?: number }) =>
    request<Shop>(`/api/shops/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  listLabours: () => request<Labour[]>("/api/labourers"),
  createLabour: (body: { name: string; phone?: string; rateOt?: number; rateMedium?: number }) =>
    request<Labour>("/api/labourers", { method: "POST", body: JSON.stringify(body) }),
  updateLabour: (id: string, body: { name: string; phone?: string; rateOt?: number; rateMedium?: number }) =>
    request<Labour>(`/api/labourers/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  listLabourTransactions: () => request<LabourTransaction[]>("/api/labour-transactions"),
  createLabourTransaction: (body: {
    labourerId: string;
    chainType: "OT" | "MEDIUM";
    chainsGiven: number;
    chainsReceived: number;
    transactionDate: string;
    notes?: string;
  }) => request("/api/labour-transactions", { method: "POST", body: JSON.stringify(body) }),
  listFinishingTransactions: () => request<FinishingTransaction[]>("/api/finishing-transactions"),
  createFinishingTransaction: (body: {
    vendorId: string;
    chainType: "OT" | "MEDIUM";
    chainsGiven: number;
    finishedChainsReceived: number;
    ratePerPiece?: number;
    transactionDate: string;
    notes?: string;
  }) => request("/api/finishing-transactions", { method: "POST", body: JSON.stringify(body) }),
  listFinishingWorkers: () => request<FinishingWorker[]>("/api/finishing-vendors"),
  createFinishingWorker: (body: {
    name: string;
    phone?: string;
    area?: string;
    rateOt?: number;
    rateMedium?: number;
  }) => request<FinishingWorker>("/api/finishing-vendors", { method: "POST", body: JSON.stringify(body) }),
  updateFinishingWorker: (id: string, body: {
    name: string;
    phone?: string;
    area?: string;
    rateOt?: number;
    rateMedium?: number;
  }) => request<FinishingWorker>(`/api/vendors/${id}`, { method: "PUT", body: JSON.stringify({ ...body, type: "FINISHING" }) }),
  listSales: () => request<SaleTransaction[]>("/api/sales"),
  createSale: (body: {
    shopId: string;
    chainType: "OT" | "MEDIUM";
    chainCount: number;
    pricePerChain: number;
    saleDate: string;
  }) => request("/api/sales", { method: "POST", body: JSON.stringify(body) }),
};
