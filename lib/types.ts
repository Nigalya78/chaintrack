export type ChainType = "OT" | "MEDIUM";

export type DashboardData = {
  businessName: string;
  setupCompleted: boolean;
  totalPurchases: number;
  totalSales: number;
  totalLabourers: number;
  totalSuppliers: number;
  totalShops: number;
  stockOT: number;
  stockMedium: number;
  monthlySales: { month: string; amount: number }[];
  chainDistribution: { name: string; value: number }[];
};

export type Supplier = {
  id: string;
  name: string;
  phone: string;
  area?: string | null;
};

export type Labour = {
  id: string;
  name: string;
  phone: string | null;
  rateOt?: number | null;
  rateMedium?: number | null;
  active: boolean;
};

export type FinishingWorker = {
  id: string;
  name: string;
  phone: string | null;
  area?: string | null;
  rateOt?: number | null;
  rateMedium?: number | null;
  active: boolean;
};

export type Shop = {
  id: string;
  name: string;
  phone?: string | null;
  area?: string | null;
  rateOt?: number | null;
  rateMedium?: number | null;
  active: boolean;
};

export type RevenueItem = {
  year: number;
  month: number;
  revenue: number;
  labourAmount: number;
  purchaseAmount: number;
  finishingAmount: number;
  profit: number;
};

export type MonthlyRevenueData = {
  totalRevenue: number;
  currentMonthRevenue: number;
  monthlyBreakdown: RevenueItem[];
};

export type PurchaseTransaction = {
  id: string;
  supplierId: string;
  supplierName: string;
  chainType: ChainType;
  kilograms: string | number;
  packetCount: number;
  pricePerKg: string | number;
  totalCost: string | number;
  purchaseDate: string;
};

export type LabourTransaction = {
  id: string;
  labourerId: string;
  labourerName: string;
  chainType: ChainType;
  chainsGiven: number;
  chainsReceived: number;
  ratePerPiece?: number | null;
  amountGiven?: number | null;
  transactionDate: string;
  notes?: string | null;
};

export type FinishingTransaction = {
  id: string;
  vendorId: string;
  vendorName: string;
  chainType: ChainType;
  chainsGiven: number;
  finishedChainsReceived: number;
  ratePerPiece?: number | null;
  transactionDate: string;
  notes?: string | null;
};

export type SaleTransaction = {
  id: string;
  shopId: string;
  shopName: string;
  chainType: ChainType;
  chainCount: number;
  pricePerChain: number;
  totalAmount: number;
  saleDate: string;
};
