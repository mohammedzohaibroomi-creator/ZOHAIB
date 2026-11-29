import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  fullName: text('full_name').notNull(),
  phone: text('phone').default(''),
  role: text('role').notNull().default('customer'), // 'customer' | 'seller' | 'admin'
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const sellers = pgTable('sellers', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  shopName: text('shop_name').notNull(),
  ownerName: text('owner_name').notNull(),
  businessDescription: text('business_description').default(''),
  address: text('address').notNull(),
  city: text('city').notNull(),
  state: text('state').notNull(),
  pincode: text('pincode').notNull(),
  contactNumber: text('contact_number').notNull(),
  gstNumber: text('gst_number').default(''),
  fssaiLicense: text('fssai_license').default(''),
  documentRef: text('document_ref').default(''),
  status: text('status').notNull().default('pending'), // 'pending' | 'approved' | 'rejected' | 'suspended'
  adminNotes: text('admin_notes').default(''),
  commissionRate: integer('commission_rate').notNull().default(10),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const categories = pgTable('categories', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  slug: text('slug').notNull().unique(),
  description: text('description').default(''),
  displayOrder: integer('display_order').notNull().default(0),
});

export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  sellerId: integer('seller_id')
    .references(() => sellers.id, { onDelete: 'cascade' })
    .notNull(),
  categoryId: integer('category_id')
    .references(() => categories.id, { onDelete: 'restrict' })
    .notNull(),
  sku: text('sku').default(''),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  brand: text('brand').notNull(),
  description: text('description').notNull(),
  mrp: integer('mrp').notNull(),
  discountPrice: integer('discount_price').notNull(),
  flavorsJson: text('flavors_json').notNull().default('["Unflavoured"]'),
  sizesJson: text('sizes_json').notNull().default('["1 kg"]'),
  stock: integer('stock').notNull().default(0),
  imageUrl: text('image_url').notNull(),
  batchNumber: text('batch_number').default(''),
  expiryDate: text('expiry_date').default(''),
  manufacturer: text('manufacturer').default(''),
  distributor: text('distributor').default(''),
  authenticityNote: text('authenticity_note').default(''),
  isFeatured: boolean('is_featured').notNull().default(false),
  isBestSeller: boolean('is_best_seller').notNull().default(false),
  isTrending: boolean('is_trending').notNull().default(false),
  isSampleListing: boolean('is_sample_listing').notNull().default(false),
  isActive: boolean('is_active').notNull().default(true),
  popularityScore: integer('popularity_score').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const addresses = pgTable('addresses', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  label: text('label').notNull().default('Home'),
  recipientName: text('recipient_name').notNull(),
  phone: text('phone').notNull(),
  line1: text('line1').notNull(),
  line2: text('line2').default(''),
  city: text('city').notNull(),
  state: text('state').notNull(),
  pincode: text('pincode').notNull(),
  isDefault: boolean('is_default').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const cartItems = pgTable('cart_items', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  flavor: text('flavor').notNull(),
  size: text('size').notNull(),
  quantity: integer('quantity').notNull().default(1),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const wishlistItems = pgTable('wishlist_items', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const orders = pgTable('orders', {
  id: serial('id').primaryKey(),
  orderNumber: text('order_number').notNull().unique(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  status: text('status').notNull().default('pending'), // 'pending' | 'placed' | 'confirmed' | 'processing' | 'packed' | 'shipped' | 'out_for_delivery' | 'delivered' | 'cancelled'
  deliveryMode: text('delivery_mode').notNull().default('pan_india_shipping'), // 'local_delivery' | 'store_pickup' | 'pan_india_shipping'
  paymentMethod: text('payment_method').notNull().default('cod'), // 'upi_qr' | 'razorpay' | 'cod'
  paymentStatus: text('payment_status').notNull().default('pending'), // 'pending' | 'processing' | 'paid' | 'failed' | 'expired' | 'cancelled' | 'refunded' | 'cod_pending'
  shippingAddressJson: text('shipping_address_json').notNull(),
  deliveryPincode: text('delivery_pincode').notNull(),
  subtotal: integer('subtotal').notNull(),
  deliveryCharge: integer('delivery_charge').notNull().default(0),
  discountAmount: integer('discount_amount').notNull().default(0),
  taxAmount: integer('tax_amount').notNull().default(0),
  totalAmount: integer('total_amount').notNull(),
  inventoryDeducted: boolean('inventory_deducted').notNull().default(false),
  trackingNumber: text('tracking_number').default(''),
  courierName: text('courier_name').default(''),
  estimatedDelivery: text('estimated_delivery').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const orderItems = pgTable('order_items', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'restrict' })
    .notNull(),
  sellerId: integer('seller_id')
    .references(() => sellers.id, { onDelete: 'restrict' })
    .notNull(),
  productName: text('product_name').notNull(),
  flavor: text('flavor').notNull(),
  size: text('size').notNull(),
  quantity: integer('quantity').notNull(),
  unitPrice: integer('unit_price').notNull(),
  commissionRate: integer('commission_rate').notNull().default(10),
  commissionAmount: integer('commission_amount').notNull().default(0),
  sellerEarnings: integer('seller_earnings').notNull().default(0),
});

export const paymentTransactions = pgTable('payment_transactions', {
  id: serial('id').primaryKey(),
  transactionRef: text('transaction_ref').notNull().unique(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  orderNumber: text('order_number').notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  gateway: text('gateway').notNull().default('razorpay'), // 'razorpay' | 'cashfree' | 'upi_qr' | 'cod'
  gatewayMode: text('gateway_mode').notNull().default('test_unconfigured'), // 'live' | 'test_unconfigured'
  gatewayOrderId: text('gateway_order_id').default(''),
  gatewayPaymentId: text('gateway_payment_id').default(''),
  gatewayQrId: text('gateway_qr_id').default(''),
  paymentMethod: text('payment_method').notNull().default('upi_qr'), // 'upi_qr' | 'razorpay' | 'cod'
  amount: integer('amount').notNull(),
  currency: text('currency').notNull().default('INR'),
  status: text('status').notNull().default('pending'), // 'pending' | 'processing' | 'paid' | 'failed' | 'expired' | 'cancelled' | 'refunded'
  qrPayload: text('qr_payload').default(''),
  qrImageUrl: text('qr_image_url').default(''),
  upiVpa: text('upi_vpa').default(''),
  expiresAt: timestamp('expires_at'),
  paidAt: timestamp('paid_at'),
  failureReason: text('failure_reason').default(''),
  rawMetaJson: text('raw_meta_json').default('{}'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const inventoryLogs = pgTable('inventory_logs', {
  id: serial('id').primaryKey(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  orderId: integer('order_id').references(() => orders.id, { onDelete: 'set null' }),
  changeDelta: integer('change_delta').notNull(),
  previousStock: integer('previous_stock').notNull(),
  newStock: integer('new_stock').notNull(),
  reason: text('reason').notNull(), // 'order_paid' | 'cod_order' | 'order_cancelled_restock' | 'admin_adjustment' | 'seller_adjustment'
  actorName: text('actor_name').default('System'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const storeSettings = pgTable('store_settings', {
  id: serial('id').primaryKey(),
  storeName: text('store_name').notNull().default('MUSCLE MAFIA'),
  tagline: text('tagline').notNull().default('FUEL YOUR STRENGTH.'),
  logoUrl: text('logo_url').default(''),
  ownerName: text('owner_name').notNull().default('Salar Rehman'),
  contactPhone: text('contact_phone').notNull().default('63012 62601'),
  contactEmail: text('contact_email').notNull().default('support@musclemafia.in'),
  storeAddress: text('store_address')
    .notNull()
    .default('Natraj Nagar, Erragadda, Borabanda, Hyderabad, Telangana — 500018'),
  upiVpa: text('upi_vpa').default(''),
  upiMerchantName: text('upi_merchant_name').notNull().default('SALEH UR REHMAN KHAN'),
  activeGateway: text('active_gateway').notNull().default('razorpay'), // 'razorpay' | 'cashfree'
  taxPercent: integer('tax_percent').notNull().default(0),
  localDeliveryCharge: integer('local_delivery_charge').notNull().default(49),
  panIndiaDeliveryCharge: integer('pan_india_delivery_charge').notNull().default(99),
  freeShippingThreshold: integer('free_shipping_threshold').notNull().default(1999),
  qrExpiryMinutes: integer('qr_expiry_minutes').notNull().default(15),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const reviews = pgTable('reviews', {
  id: serial('id').primaryKey(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  reviewerName: text('reviewer_name').notNull(),
  rating: integer('rating').notNull(),
  title: text('title').notNull(),
  comment: text('comment').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const offers = pgTable('offers', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  discountPercent: integer('discount_percent').notNull(),
  minOrderAmount: integer('min_order_amount').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const banners = pgTable('banners', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  subtitle: text('subtitle').notNull(),
  ctaLabel: text('cta_label').notNull(),
  ctaLink: text('cta_link').notNull(),
  imageUrl: text('image_url').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  displayOrder: integer('display_order').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const supportMessages = pgTable('support_messages', {
  id: serial('id').primaryKey(),
  userId: integer('user_id'),
  name: text('name').notNull(),
  email: text('email').notNull(),
  phone: text('phone').default(''),
  subject: text('subject').notNull(),
  message: text('message').notNull(),
  status: text('status').notNull().default('open'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ one, many }) => ({
  seller: one(sellers, { fields: [users.id], references: [sellers.userId] }),
  addresses: many(addresses),
  cartItems: many(cartItems),
  wishlistItems: many(wishlistItems),
  orders: many(orders),
  reviews: many(reviews),
  paymentTransactions: many(paymentTransactions),
}));

export const sellersRelations = relations(sellers, ({ one, many }) => ({
  user: one(users, { fields: [sellers.userId], references: [users.id] }),
  products: many(products),
  orderItems: many(orderItems),
}));

export const productsRelations = relations(products, ({ one, many }) => ({
  seller: one(sellers, { fields: [products.sellerId], references: [sellers.id] }),
  category: one(categories, { fields: [products.categoryId], references: [categories.id] }),
  reviews: many(reviews),
  inventoryLogs: many(inventoryLogs),
}));

export const ordersRelations = relations(orders, ({ one, many }) => ({
  user: one(users, { fields: [orders.userId], references: [users.id] }),
  items: many(orderItems),
  transaction: one(paymentTransactions, { fields: [orders.id], references: [paymentTransactions.orderId] }),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
  product: one(products, { fields: [orderItems.productId], references: [products.id] }),
  seller: one(sellers, { fields: [orderItems.sellerId], references: [sellers.id] }),
}));

export const paymentTransactionsRelations = relations(paymentTransactions, ({ one }) => ({
  order: one(orders, { fields: [paymentTransactions.orderId], references: [orders.id] }),
  user: one(users, { fields: [paymentTransactions.userId], references: [users.id] }),
}));

export const inventoryLogsRelations = relations(inventoryLogs, ({ one }) => ({
  product: one(products, { fields: [inventoryLogs.productId], references: [products.id] }),
  order: one(orders, { fields: [inventoryLogs.orderId], references: [orders.id] }),
}));
