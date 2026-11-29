import type {
  Banner,
  Category,
  InventoryLog,
  Offer,
  Order,
  PaymentTransaction,
  Product,
  SellerProfile,
  StoreSettings,
  UserProfile,
} from '../../types/marketplace.ts';

export type AdminTab =
  | 'overview'
  | 'products'
  | 'orders'
  | 'payments'
  | 'qrcodes'
  | 'inventory'
  | 'customers'
  | 'sellers'
  | 'marketing'
  | 'support'
  | 'settings';

export interface AdminOverviewData {
  metrics: {
    totalCustomers: number;
    totalUsers: number;
    totalSellers: number;
    pendingSellers: number;
    approvedSellers: number;
    totalProducts: number;
    activeProducts: number;
    lowStockProducts: number;
    outOfStockProducts: number;
    totalOrders: number;
    totalRevenue: number;
    totalCommissions: number;
    pendingPayments: number;
    completedPayments: number;
    failedPayments: number;
    refundedPayments: number;
    openSupportTickets: number;
  };
  analytics: {
    revenueByDay: Array<{ date: string; revenue: number; orders: number }>;
    byCategory: Array<{ category: string; products: number; stock: number; revenue: number }>;
  };
  gatewayStatus: {
    razorpayConfigured: boolean;
    razorpayWebhookConfigured: boolean;
    cashfreeConfigured: boolean;
    razorpayPublicKeyId: string | null;
  };
  storeSettings: StoreSettings;
  customers: UserProfile[];
  sellers: SellerProfile[];
  categories: Category[];
  products: Product[];
  orders: Order[];
  transactions: PaymentTransaction[];
  inventoryLogs: InventoryLog[];
  offers: Offer[];
  banners: Banner[];
  supportMessages: Array<{
    id: number;
    name: string;
    email: string;
    phone: string;
    subject: string;
    message: string;
    status: string;
    createdAt: string;
  }>;
}

export interface AdminThemeClasses {
  isLight: boolean;
  pageBg: string;
  card: string;
  subCard: string;
  border: string;
  heading: string;
  text: string;
  muted: string;
  input: string;
  tableHead: string;
  tableRowHover: string;
  divider: string;
}

export function getAdminTheme(isLight: boolean): AdminThemeClasses {
  if (isLight) {
    return {
      isLight: true,
      pageBg: 'bg-zinc-50 text-zinc-900',
      card: 'bg-white border border-zinc-200 shadow-xs',
      subCard: 'bg-zinc-50 border border-zinc-200',
      border: 'border-zinc-200',
      heading: 'text-zinc-950',
      text: 'text-zinc-700',
      muted: 'text-zinc-500',
      input:
        'bg-white border border-zinc-300 text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#E0231C]',
      tableHead: 'bg-zinc-100 text-zinc-600 border-b border-zinc-200',
      tableRowHover: 'hover:bg-zinc-50',
      divider: 'divide-zinc-200',
    };
  }
  return {
    isLight: false,
    pageBg: 'bg-[#0A0A0C] text-[#F4F4F6]',
    card: 'bg-[#141418] border border-white/[0.08]',
    subCard: 'bg-[#0A0A0C] border border-white/[0.08]',
    border: 'border-white/[0.08]',
    heading: 'text-white',
    text: 'text-zinc-300',
    muted: 'text-zinc-400',
    input:
      'bg-[#0A0A0C] border border-white/[0.12] text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#E0231C]',
    tableHead: 'bg-[#101014] text-zinc-400 border-b border-white/[0.08]',
    tableRowHover: 'hover:bg-white/[0.02]',
    divider: 'divide-white/[0.06]',
  };
}

export function downloadDataUrlAsFile(dataUrl: string, filename: string) {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
