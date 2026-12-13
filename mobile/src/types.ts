export type ChainType = string;

export type ChainTypeItem = {
  id: string;
  code: string;
  name: string;
  chainsPerKg: number;
  active: boolean;
};

export type AuthUser = {
  id: string;
  email: string;
  name: string;
};

export type AuthResponse = {
  token: string;
  user: AuthUser;
  business: {
    id: string;
    name: string;
    ownerName: string;
    setupCompleted: boolean;
  } | null;
};

export type DashboardStats = {
  businessName: string;
  setupCompleted: boolean;
  totalPurchases: number;
  totalSales: number;
  totalLabourers: number;
  totalSuppliers: number;
  totalShops: number;
  stockOT: number;
  stockMedium: number;
  finishedStockByType?: {
    code: string;
    name: string;
    chainsPerKg: number;
    quantity: number;
  }[];
  chainTypes?: ChainTypeItem[];
  monthlySales: { month: string; amount: number }[];
  chainDistribution: { name: string; code?: string; value: number }[];
};

export type InventoryItem = {
  id: string;
  type: string;
  quantity: string | number;
  unit: string;
};

export type TypeBalance = {
  kanniKg: number;
  chains: number;
  finishedChains: number;
};

export type OpeningBalance = {
  kanniOtKg: string | number;
  kanniMediumKg: string | number;
  otChains: number;
  mediumChains: number;
  finishingOtChains: number;
  finishingMediumChains: number;
  balances?: Record<string, TypeBalance>;
};

export type Labourer = {
  /** Chains still with this person, per chain type. */
  pending?: Record<string, number>;
  /** Chains this person has returned, per chain type. */
  returned?: Record<string, number>;
  id: string;
  name: string;
  phone: string | null;
  rateOt: string | number | null;
  rateMedium: string | number | null;
  rates?: Record<string, number>;
  active: boolean;
};

export type FinishingVendor = {
  /** Chains still with this person, per chain type. */
  pending?: Record<string, number>;
  /** Chains this person has returned, per chain type. */
  returned?: Record<string, number>;
  id: string;
  name: string;
  phone: string | null;
  area: string | null;
  rateOt: string | number | null;
  rateMedium: string | number | null;
  rates?: Record<string, number>;
  active: boolean;
};

export type Vendor = {
  /** Chains still with this person, per chain type. */
  pending?: Record<string, number>;
  /** Chains this person has returned, per chain type. */
  returned?: Record<string, number>;
  active?: boolean;
  id: string;
  name: string;
  phone: string | null;
  area: string | null;
  type: "SUPPLIER" | "FINISHING";
  rateOt: string | number | null;
  rateMedium: string | number | null;
  rates?: Record<string, number>;
};

export type Shop = {
  id: string;
  name: string;
  phone: string | null;
  area: string | null;
  rateOt: string | number | null;
  rateMedium: string | number | null;
  rates?: Record<string, number>;
  active: boolean;
};

export type Supplier = {
  id: string;
  name: string;
  phone: string;
  area: string | null;
};

export type Purchase = {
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
  ratePerPiece: string | number | null;
  amountGiven: string | number | null;
  transactionDate: string;
  notes: string | null;
};

export type FinishingTransaction = {
  id: string;
  vendorId: string;
  vendorName: string;
  chainType: ChainType;
  chainsGiven: number;
  finishedChainsReceived: number;
  finishedLength?: number;
  ratePerPiece: string | number | null;
  transactionDate: string;
  notes: string | null;
};

export type Sale = {
  id: string;
  shopId: string;
  shopName: string;
  chainType: ChainType;
  chainCount: number;
  length?: number;
  pricePerChain: string | number;
  totalAmount: string | number;
  saleDate: string;
};

export type Adjustment = {
  id: string;
  type: string;
  quantity: string | number;
  reason: string;
  adjustmentDate: string;
};

export type BusinessProfile = {
  name: string;
  ownerName: string;
  phone: string;
  logo: string | null;
  address: string | null;
  setupCompleted: boolean;
};

export type ProfileResponse = {
  email: string;
  business: BusinessProfile | null;
};

export type Expense = {
  id: string;
  amount: number;
  note: string;
  expenseDate: string;
};

export type PersonTotals = {
  id: string;
  name: string;
  type: "LABOUR" | "FINISHING" | "SUPPLIER" | "SHOP";
  byType: Record<string, Record<string, number>>;
};

export type MonthlyReportRow = {
  year: number;
  month: number;
  revenue: number;
  purchaseAmount: number;
  labourAmount: number;
  finishingAmount: number;
  expenseAmount: number;
  profit: number;
};

export type MonthlyReport = {
  totalRevenue: number;
  totalExpenses: number;
  monthlyBreakdown: MonthlyReportRow[];
};

export type SessionsResponse = {
  devices: { id: string; device: string; lastSeenAt: string; current: boolean }[];
  activity: { id: string; device: string; success: boolean; createdAt: string }[];
};
