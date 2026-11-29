export type UserRole = 'customer' | 'seller' | 'admin';
export type SellerStatus = 'pending' | 'approved' | 'rejected' | 'suspended';
export type OrderStatus =
  | 'pending'
  | 'placed'
  | 'confirmed'
  | 'processing'
  | 'packed'
  | 'shipped'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled';
export type PaymentStatus =
  | 'pending'
  | 'processing'
  | 'paid'
  | 'failed'
  | 'expired'
  | 'cancelled'
  | 'refunded'
  | 'cod_pending';
export type DeliveryMode = 'local_delivery' | 'store_pickup' | 'pan_india_shipping';

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  phone: string;
  role: UserRole;
  createdAt: string;
  seller?: SellerProfile | null;
  orderCount?: number;
  totalSpent?: number;
}

export interface SellerProfile {
  id: number;
  userId: number;
  shopName: string;
  ownerName: string;
  businessDescription: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  contactNumber: string;
  gstNumber: string;
  fssaiLicense: string;
  documentRef: string;
  status: SellerStatus;
  adminNotes: string;
  commissionRate: number;
  createdAt: string;
  productCount?: number;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  displayOrder: number;
  productCount?: number;
}

export interface Product {
  id: number;
  sellerId: number;
  categoryId: number;
  sku: string;
  name: string;
  slug: string;
  brand: string;
  description: string;
  mrp: number;
  discountPrice: number;
  flavors: string[];
  sizes: string[];
  stock: number;
  imageUrl: string;
  batchNumber: string;
  expiryDate: string;
  manufacturer: string;
  distributor: string;
  authenticityNote: string;
  isFeatured: boolean;
  isBestSeller: boolean;
  isTrending: boolean;
  isSampleListing: boolean;
  isActive: boolean;
  popularityScore: number;
  createdAt: string;
  categoryName?: string;
  categorySlug?: string;
  sellerName?: string;
  sellerCity?: string;
  sellerState?: string;
  sellerStatus?: SellerStatus;
  avgRating: number;
  reviewCount: number;
}

export interface ProductReview {
  id: number;
  productId: number;
  userId: number;
  reviewerName: string;
  rating: number;
  title: string;
  comment: string;
  createdAt: string;
}

export interface Address {
  id: number;
  userId: number;
  label: string;
  recipientName: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
}

export interface CartItem {
  id: number;
  productId: number;
  flavor: string;
  size: string;
  quantity: number;
  product: Product;
}

export interface OrderItem {
  id: number;
  orderId: number;
  productId: number;
  sellerId: number;
  productName: string;
  productImage?: string;
  flavor: string;
  size: string;
  quantity: number;
  unitPrice: number;
  commissionRate: number;
  commissionAmount: number;
  sellerEarnings: number;
}

export interface PaymentTransaction {
  id: number;
  transactionRef: string;
  orderId: number;
  orderNumber: string;
  userId: number;
  gateway: string;
  gatewayMode: 'live' | 'test_unconfigured' | string;
  gatewayOrderId: string;
  gatewayPaymentId: string;
  gatewayQrId: string;
  paymentMethod: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  qrPayload: string;
  qrImageUrl: string;
  upiVpa: string;
  expiresAt: string | null;
  paidAt: string | null;
  failureReason: string;
  createdAt: string;
  updatedAt: string;
  customerName?: string;
  customerEmail?: string;
}

export interface Order {
  id: number;
  orderNumber: string;
  userId: number;
  status: OrderStatus;
  deliveryMode: DeliveryMode;
  paymentMethod: string;
  paymentStatus: PaymentStatus | string;
  shippingAddress: {
    recipientName: string;
    phone: string;
    line1: string;
    line2?: string;
    city: string;
    state: string;
    pincode: string;
  };
  deliveryPincode: string;
  subtotal: number;
  deliveryCharge: number;
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
  inventoryDeducted: boolean;
  trackingNumber: string;
  courierName: string;
  estimatedDelivery: string;
  createdAt: string;
  items: OrderItem[];
  transaction?: PaymentTransaction | null;
  customerEmail?: string;
  customerName?: string;
}

export interface InventoryLog {
  id: number;
  productId: number;
  productName?: string;
  productSku?: string;
  orderId: number | null;
  changeDelta: number;
  previousStock: number;
  newStock: number;
  reason: string;
  actorName: string;
  createdAt: string;
}

export interface StoreSettings {
  id: number;
  storeName: string;
  tagline: string;
  logoUrl: string;
  ownerName: string;
  contactPhone: string;
  contactEmail: string;
  storeAddress: string;
  upiVpa: string;
  upiMerchantName: string;
  activeGateway: 'razorpay' | 'cashfree' | string;
  taxPercent: number;
  localDeliveryCharge: number;
  panIndiaDeliveryCharge: number;
  freeShippingThreshold: number;
  qrExpiryMinutes: number;
  updatedAt?: string;
}

export interface Offer {
  id: number;
  code: string;
  title: string;
  description: string;
  discountPercent: number;
  minOrderAmount: number;
  isActive: boolean;
}

export interface Banner {
  id: number;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaLink: string;
  imageUrl: string;
  isActive: boolean;
  displayOrder: number;
}

export interface PaymentConfig {
  razorpayConfigured: boolean;
  razorpayWebhookConfigured?: boolean;
  razorpayKeyId?: string | null;
  cashfreeConfigured?: boolean;
  upiVpaConfigured?: boolean;
  upiMerchantName?: string;
  activeGateway?: string;
  codEnabled: boolean;
  taxPercent?: number;
  localDeliveryCharge?: number;
  panIndiaDeliveryCharge?: number;
  freeShippingThreshold?: number;
  qrExpiryMinutes?: number;
  supportedOnlineMethods: string[];
}

export interface PincodeQuote {
  valid: boolean;
  serviceable: boolean;
  pincode: string;
  regionLabel: string;
  localDeliveryAvailable: boolean;
  storePickupAvailable: boolean;
  panIndiaShippingAvailable: boolean;
  estimatedDays: string;
  deliveryCharges: {
    local_delivery: number;
    store_pickup: number;
    pan_india_shipping: number;
  };
  freeShippingThreshold: number;
  message: string;
}
