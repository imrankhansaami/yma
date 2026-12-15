import mongoose, { Types, Document } from "mongoose";

// ───────────────────────────────────────────────
// USER / CUSTOMER INTERFACES
// ───────────────────────────────────────────────

export interface IUser extends Document {
  _id: Types.ObjectId;
  name: string;
  email: string;
  phone: string;
  password: string;
  role: "user" | "admin";
  photo?: string;
  active: boolean;
  promoId?: Types.ObjectId;

  // Customer-related fields (populated / updated on orders)
  customerId?: string;
  address?: string;
  city?: string;
  postcode?: string;
  notes?: string;
  totalOrders: number;
  totalSpent: number;
  firstOrderDate?: Date;
  lastOrderDate?: Date;
  isFavorite: boolean;
  tags: string[];
  customerName?: string;
  // Timestamps
  createdAt: Date;
  updatedAt: Date;

  // Instance methods
  comparePassword(candidatePassword: string): Promise<boolean>;
  createJWT(): string;
  changedPasswordAfter(JWTTimestamp: number): boolean;

  // Virtuals (optional)
  fullAddress?: string;
}

export interface ICustomer extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  customerId?: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  photo?: string;
  address?: string;
  city?: string;
  postcode?: string;
  notes?: string;
  totalOrders: number;
  totalSpent: number;
  firstOrderDate?: Date;
  lastOrderDate?: Date;
  isFavorite: boolean;
  tags: string[];
  fullAddress?: string;
  createdAt: Date;
  updatedAt: Date;
  customerName?: string;
}

// ───────────────────────────────────────────────
// ORDER ITEM
// ───────────────────────────────────────────────

export interface IOrderItemExtra {
  key: string;
  label: string;
  /** Unit price of the option at the time of the order. */
  price: number;
  pricingType: "total" | "per_day" | "per_quantity";
  /** How many the customer selected. */
  quantity: number;
  /** What this option contributed to the order total. */
  total: number;
}

export interface IOrderItem {
  product: Types.ObjectId;
  quantity: number;
  price: number; // unit price at time of order
  name: string; // snapshot of product name
  startDate?: Date;
  endDate?: Date;
  hireOccasion?: string;
  keepOvernight?: boolean;
  promoId?: Types.ObjectId;
  customerName?: string;
  imageCover: string; // Add this line to match checkout.interface
  /** Add-ons chosen for this item, priced at the time of the order. */
  extras?: IOrderItemExtra[];
  /** Sum of every `extras[].total` on this item. */
  extrasTotal?: number;
}

export interface IOrderItemDocument extends IOrderItem, Document {}

// ───────────────────────────────────────────────
// SHIPPING ADDRESS (detailed)
// ───────────────────────────────────────────────

export interface IShippingAddress {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  country: string;
  city: string;
  street: string;
  zipCode: string;
  apartment?: string;
  location?: string; // e.g. "front gate", "white building"
  companyName?: string;
  locationAccessibility?: string; // e.g. "lift available", "stairs only"
  deliveryTime?: string; // "standard" = free 9AM–12PM window; "12:00"–"19:00" +£10 fixed
  collectionTime?: string; // "After 5:00 PM", "19:30", "Overnight Collection" etc.
  floorType?: string;
  userType?: "residential" | "office" | "shop" | string;
  /** Recipient when the order is delivered to a different address. */
  deliveryFirstName?: string;
  deliveryLastName?: string;
  /** "Personal Use" or "Business Use (School and Corporate event)". */
  purchaseType?: string;
  keepOvernight?: boolean;
  hireOccasion?: string;
  notes?: string;
  differentBillingAddress?: boolean;

  // Billing address if different
  billingFirstName?: string;
  billingLastName?: string;
  billingStreet?: string;
  billingCity?: string;
  billingZipCode?: string;
  billingCompanyName?: string;
}

// ───────────────────────────────────────────────
// ORDER
// ───────────────────────────────────────────────

export interface IOrder {
  user: Types.ObjectId;
  items: IOrderItem[];
  subtotalAmount: number;
  deliveryFee: number;
  overnightFee: number;
  /**
   * Fee for placing the product outdoors on a hard surface or on artificial
   * grass. Computed from shippingAddress.floorType on save; 0 for indoors.
   */
  placementFee: number;
  discountAmount: number;
  totalAmount: number;
  paymentMethod: "cash_on_delivery" | "credit_card" | "online";
  status: "pending" | "confirmed" | "shipped" | "delivered" | "cancelled";
  shippingAddress: IShippingAddress;
  termsAccepted: boolean;
  invoiceType: "regular" | "corporate";
  bankDetails?: string;
  promoCode?: string;
  promoDiscount?: number;
  customerName?: string;

  // Timestamps & tracking
  createdAt: Date;
  updatedAt: Date;
  orderNumber?: string;
  estimatedDeliveryDate?: Date;
  deliveryDate?: Date;
  /** When the automatic customer emails were sent, so they never repeat. */
  deliveryReminderDayBeforeSentAt?: Date;
  deliveryReminderMorningSentAt?: Date;
  thankYouSentAt?: Date;
  adminNotes?: string;
  cancellationReason?: string;

  // Optional event/hire period (can override item-level if whole order same)
  startDate?: Date;
  endDate?: Date;
}

export interface IOrderDocument extends IOrder, Document {}

// ───────────────────────────────────────────────
// SERVICE / INPUT DTOs
// ───────────────────────────────────────────────

export interface CreateOrderInput {
  user: mongoose.Types.ObjectId;
  items: Array<{
    product: mongoose.Types.ObjectId;
    name: string;
    quantity: number;
    price: number;
    startDate?: Date;
    endDate?: Date;
    hireOccasion?: string;
    keepOvernight?: boolean;
  }>;
  subtotalAmount: number;
  deliveryFee?: number;
  overnightFee?: number;
  discountAmount?: number;
  totalAmount: number;
  paymentMethod: "cash_on_delivery" | "credit_card" | "online";
  shippingAddress: IShippingAddress;
  termsAccepted: boolean;
  invoiceType?: "regular" | "corporate";
  bankDetails?: string;
  estimatedDeliveryDate?: Date;
  promoCode?: string;
  promoDiscount?: number;
  customerName?: string;
}

export interface UpdateOrderInput {
  status?: "pending" | "confirmed" | "shipped" | "delivered" | "cancelled";
  adminNotes?: string;
  deliveryDate?: Date;
  estimatedDeliveryDate?: Date;
  items?: Array<{
    product: mongoose.Types.ObjectId;
    name: string;
    quantity: number;
    price: number;
  }>;
  totalAmount?: number;
  paymentMethod?: "cash_on_delivery" | "credit_card" | "online";
  shippingAddress?: Partial<IShippingAddress>;
  bankDetails?: string;
  keepOvernight?: boolean;
  invoiceType?: "regular" | "corporate";
  customerName?: string;
}

// ───────────────────────────────────────────────
// STATS & FILTERS
// ───────────────────────────────────────────────

export interface OrderStats {
  totalOrders: number;
  pendingOrders: number;
  confirmedOrders: number;
  shippedOrders: number;
  deliveredOrders: number;
  cancelledOrders: number;
  totalRevenue: number;
  todayRevenue: number;
  monthlyRevenue: number;
  averageOrderValue: number;
}

export interface FilterOptions {
  status?: string;
  startDate?: Date;
  endDate?: Date;
  search?: string;
  userId?: string;
  paymentMethod?: string;
  minAmount?: number;
  maxAmount?: number;
  sortBy?: "createdAt" | "totalAmount" | "startDate" | "deliveryDate";
  sortOrder?: "asc" | "desc";
  rentalFrom?: string; // ISO date e.g. "2026-03-10T00:00:00.000Z"
  rentalTo?: string;
  createdFrom?: string;
  createdTo?: string;
}

export interface ICustomerStats {
  totalCustomers: number;
  newCustomersToday: number;
  topCustomers: Array<{
    customerId: Types.ObjectId;
    name: string;
    totalOrders: number;
    totalSpent: number;
  }>;
}

export interface CustomerSearchFilters {
  searchTerm?: string;
  phone?: string;
  email?: string;
  name?: string;
  city?: string;
  tags?: string[];
  minOrders?: number;
  maxOrders?: number;
  minSpent?: number;
  maxSpent?: number;
  startDate?: Date;
  endDate?: Date;
  isFavorite?: boolean;
  role?: string;
  onlyWithOrders?: boolean;
}

export interface CustomerOrderHistory {
  customer: ICustomer;
  orders: IOrderDocument[];
  stats: {
    totalOrders: number;
    totalSpent: number;
    averageOrderValue: number;
    favoriteProducts: Array<{
      productId: Types.ObjectId;
      name: string;
      timesOrdered: number;
    }>;
  };
}

// ───────────────────────────────────────────────
// DELIVERY & COLLECTION TIME SYSTEM (30-minute slots)
// ───────────────────────────────────────────────

export type DeliveryTimeOption = {
  value: string; // "standard" (free window), "12:00"-"19:00" +£10
  label: string; // "9:00 AM", "9:30 AM", ...
  fee: number;
  isFree: boolean;
};

// Delivery: the free flexible window (9:00 AM – 12:00 PM) is the "standard"
// entry; fixed times 9:30-11:30 AM and 12:00-7:00 PM are £10 each every 30 min
// (9:00 AM is not a fixed slot — the free window already starts there).
export const DELIVERY_TIME_OPTIONS: DeliveryTimeOption[] = (() => {
  const slots: DeliveryTimeOption[] = [
    {
      // The flexible free window. Its value is "standard" (not a clock time)
      // so the fixed 9:00 AM slot can own "09:00".
      value: "standard",
      label: "Standard (9:00 AM – 12:00 PM)",
      fee: 0,
      isFree: true,
    },
  ];
  // Fixed morning times (9:30-11:30 AM) are a guaranteed slot, so they carry the
  // same £10 as the afternoon fixed times. 9:00 AM is not offered: the free
  // window already starts there.
  for (let h = 9; h <= 11; h++) {
    for (let m = 0; m < 60; m += 30) {
      if (h === 9 && m === 0) continue; // 9:00 AM stays free (window start)
      const hourStr = h.toString().padStart(2, "0");
      const minStr = m.toString().padStart(2, "0");
      slots.push({
        value: `${hourStr}:${minStr}`,
        label: `${h}:${minStr} AM`,
        fee: 10,
        isFree: false,
      });
    }
  }
  for (let h = 12; h <= 19; h++) {
    for (let m = 0; m < 60; m += 30) {
      if (h === 19 && m === 30) continue; // stop at 19:00

      const hourStr = h.toString().padStart(2, "0");
      const minStr = m.toString().padStart(2, "0");
      const value = `${hourStr}:${minStr}`;

      const displayHour = h > 12 ? h - 12 : h;
      const label = `${displayHour}:${minStr} PM`;

      slots.push({ value, label, fee: 10, isFree: false });
    }
  }
  return slots;
})();

export const DELIVERY_TIME_VALUES = DELIVERY_TIME_OPTIONS.map((o) => o.value);

// Collection: fixed times 12:00 PM – 7:00 PM every 30 min (+£10 each),
// 7:30 PM (+£15) and 8:30 PM (+£30). "After 5:00 PM" is the free standard
// pickup and "Overnight Collection" keeps the castle overnight (+£40).
// 8:00 PM was withdrawn and the morning grid does not apply to collections.
export const COLLECTION_TIME_OPTIONS: DeliveryTimeOption[] = (() => {
  const slots: DeliveryTimeOption[] = [];

  for (let h = 12; h <= 19; h++) {
    for (let m = 0; m < 60; m += 30) {
      if (h === 19 && m === 30) continue; // stop at 19:00 — 7:30 PM is its own fee

      const value = `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`;

      const displayHour = h > 12 ? h - 12 : h;
      const label = `${displayHour}:${m.toString().padStart(2, "0")} PM`;

      slots.push({ value, label, fee: 10, isFree: false });
    }
  }

  slots.push({ value: "19:30", label: "7:30 PM", fee: 15, isFree: false });
  slots.push({ value: "20:30", label: "8:30 PM", fee: 30, isFree: false });
  slots.push({
    value: "Overnight Collection",
    label: "Overnight Collection",
    fee: 40,
    isFree: false,
  });
  slots.push({
    value: "After 5:00 PM",
    label: "After 5:00 PM",
    fee: 0,
    isFree: true,
  });

  return slots;
})();

export const COLLECTION_TIME_VALUES = COLLECTION_TIME_OPTIONS.map(
  (o) => o.value,
);

// ───────────────────────────────────────────────
// TIME MANAGER (normalization, formatting, fee lookup)
// ───────────────────────────────────────────────

export class DeliveryTimeManager {
  static normalize(
    input: string | undefined | null,
    type: "delivery" | "collection" = "delivery",
  ): string {
    if (!input) {
      return type === "delivery" ? "standard" : "After 5:00 PM";
    }

    const raw = input.trim();
    const cleaned = raw.replace(/\s+/g, "").toLowerCase();

    // The free standard windows and the overnight keep have their own labels.
    // ("free" alone must NOT match: the fixed morning slots are labelled
    // "9:00 AM (Free)" and are their own values.)
    if (/standard|after5/.test(cleaned)) {
      return type === "delivery" ? "standard" : "After 5:00 PM";
    }
    if (/overnight/.test(cleaned)) {
      return "Overnight Collection";
    }

    // Values that only still exist for older clients. Anything mapped here
    // must exist in the option tables above, or the schema enum rejects it.
    const commonMappings: Record<string, string> = {
      // Legacy morning values meant the flexible window (now "standard").
      "9": "standard",
      "9am": "standard",
      "9.00": "standard",
      "5pm": "17:00",
      "1700": "17:00",
      "17": "17:00",
      "8pm": "20:30",
      "830pm": "20:30",
      "730pm": "19:30",
      "1930": "19:30",
      "2030": "20:30",
    };

    if (commonMappings[cleaned]) return commonMappings[cleaned];

    // Direct match (e.g. "17:00", "After 5:00 PM", "Overnight Collection")
    const allValues = [...DELIVERY_TIME_VALUES, ...COLLECTION_TIME_VALUES];
    if (allValues.includes(raw)) return raw;
    if (allValues.includes(cleaned)) return cleaned;

    // Human labels such as "7:30 PM" or "7:30 PM (+£15)"
    const labelMatch = raw.match(/(\d{1,2}):(\d{2})\s*(am|pm)/i);
    if (labelMatch) {
      let hour = Number(labelMatch[1]);
      const ampm = labelMatch[3].toLowerCase();
      if (ampm === "pm") hour = (hour % 12) + 12;
      if (ampm === "am" && hour === 12) hour = 0;
      const value = `${hour.toString().padStart(2, "0")}:${labelMatch[2]}`;
      if (allValues.includes(value)) return value;
    }

    return type === "delivery" ? "standard" : "After 5:00 PM";
  }

  static getDeliveryOption(value: string): DeliveryTimeOption | undefined {
    return DELIVERY_TIME_OPTIONS.find((o) => o.value === value);
  }

  static getCollectionOption(value: string): DeliveryTimeOption | undefined {
    return COLLECTION_TIME_OPTIONS.find((o) => o.value === value);
  }

  static getDeliveryFee(value: string): number {
    // Unknown/legacy delivery values (e.g. the withdrawn morning slots) were
    // standard-window picks, so they stay free.
    return this.getDeliveryOption(value)?.fee ?? 0;
  }

  static getCollectionFee(value: string): number {
    const option = this.getCollectionOption(value);
    // Fallback 10 for legacy values we no longer list (e.g. "20:00").
    return option?.fee ?? 10;
  }

  static formatDelivery(value: string): string {
    const opt = this.getDeliveryOption(value);
    if (!opt) return value || "Standard (9:00 AM – 12:00 PM)";
    return `${opt.label}${opt.isFree ? " (Free)" : ` (+£${opt.fee})`}`;
  }

  static formatCollection(value: string): string {
    const opt = this.getCollectionOption(value);
    if (!opt) return value || "After 5:00 PM";
    return `${opt.label}${opt.isFree ? " (Free)" : ` (+£${opt.fee})`}`;
  }

  static isValidDelivery(value: string): boolean {
    return DELIVERY_TIME_VALUES.includes(value);
  }

  static isValidCollection(value: string): boolean {
    return COLLECTION_TIME_VALUES.includes(value);
  }
}

// ───────────────────────────────────────────────
// PLACEMENT FEE (where the product will be set up)
// ───────────────────────────────────────────────

export const PLACEMENT_FEE = 10;

export const PLACEMENT_OPTIONS = [
  "Indoors on Hard Surface",
  "Outdoors on Artificial Grass",
  "Outdoors on Grass",
  "Outdoors on Hard Surface",
] as const;

/**
 * A £10 placement fee applies when a product is set up outdoors on a hard
 * surface or on artificial grass. Grass is free, and indoors is always free —
 * including indoors on a hard surface.
 *
 * Understands both the storefront wording ("Outdoors on Artificial Grass") and
 * the older admin wording ("Hard Floor (outdoor)"), because an order can be
 * re-edited after it was placed.
 */
export class PlacementFeeManager {
  static applies(floorType?: string | null): boolean {
    const value = (floorType || "").trim().toLowerCase();
    if (!value) return false;
    if (value.includes("indoor")) return false; // indoors is always free
    return (
      value.includes("hard surface") ||
      value.includes("hard floor") ||
      value.includes("artificial grass") ||
      value.includes("astroturf") ||
      value.includes("astro turf")
    );
  }

  static getFee(floorType?: string | null): number {
    return this.applies(floorType) ? PLACEMENT_FEE : 0;
  }
}

// ───────────────────────────────────────────────
// ENUM-LIKE CONSTANTS
// ───────────────────────────────────────────────

export const ORDER_STATUS = {
  PENDING: "pending",
  CONFIRMED: "confirmed",
  SHIPPED: "shipped",
  DELIVERED: "delivered",
  CANCELLED: "cancelled",
} as const;

export const PAYMENT_METHODS = {
  CASH_ON_DELIVERY: "cash_on_delivery",
  CREDIT_CARD: "credit_card",
  ONLINE: "online",
  /** Business orders: pay by direct bank transfer. */
  BANK_TRANSFER: "bank_transfer",
} as const;

export const INVOICE_TYPES = {
  REGULAR: "regular",
  CORPORATE: "corporate",
} as const;

export const HIRE_OCCASION_OPTIONS = [
  "christmasEvent",
  "eid",
  "birthdayPartyKid",
  "birthdayPartyAdult",
  "school_event",
  "community_event",
  "wedding",
  "christening",
  "corporateFunday",
] as const;

/**
 * Human wording for each stored occasion value — the same labels the checkout
 * offers. The store keeps the machine value ("birthdayPartyKid"), so anything
 * shown to a customer or printed on an invoice goes through here.
 */
export const HIRE_OCCASION_LABELS: Record<string, string> = {
  christmasEvent: "Christmas Event",
  eid: "Eid",
  birthdayPartyKid: "Birthday Party - Child",
  birthdayPartyAdult: "Birthday Party - Adult",
  community_event: "Community Event / Fayre",
  school_event: "School Fete",
  wedding: "Wedding",
  christening: "Christening",
  corporateFunday: "Corporate Funday",
};

/** The label for a stored occasion value; "" when none was chosen. */
export const hireOccasionLabel = (value?: string): string => {
  const key = String(value || "").trim();
  if (!key) return "";
  return HIRE_OCCASION_LABELS[key] || key;
};
