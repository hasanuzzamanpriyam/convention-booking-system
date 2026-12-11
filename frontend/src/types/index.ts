export type Role = 'SUPER_ADMIN' | 'OWNER' | 'MANAGER';
export type Shift = 'DAY' | 'NIGHT';
export type BookingStatus = 'CONFIRMED' | 'HOLD' | 'CANCELLED';
export type PaymentMethod = 'CASH' | 'BKASH' | 'BANK';
export type ExpenseCategory = 'CATERING' | 'DECOR' | 'STAFF' | 'UTILITY' | 'OTHER';
export type AdjustmentType = 'EXTRA_CHARGE' | 'DISCOUNT_ADJ' | 'REFUND' | 'FORFEITURE' | 'RESCHEDULE_FEE';
export type AuditAction = 'CREATE' | 'UPDATE' | 'DELETE' | 'STATUS_CHANGE' | 'PAYMENT' | 'RESCHEDULE' | 'CANCEL';

export interface SubscriptionPlan {
  id: string;
  name: string;
  monthlyPrice: number;
  maxHalls: number;
  smsEnabled: boolean;
  durationDays: number;
  _count?: { organizations: number };
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  address?: string | null;
  city?: string | null;
  phone?: string | null;
  description?: string | null;
  logo?: string | null;
  subscriptionStatus: 'TRIAL' | 'ACTIVE' | 'PAST_DUE' | 'CANCELLED';
  planId?: string | null;
  plan?: SubscriptionPlan | null;
  subscriptionExpiresAt?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface User {
  id: string;
  organizationId: string;
  name: string;
  email: string;
  role: Role;
}

export interface Hall {
  id: string;
  organizationId: string;
  parentHallId?: string | null;
  parentHall?: { id: string; name: string } | null;
  childHalls?: Array<{ id: string; name: string }>;
  name: string;
  capacity: number;
  basePrice: number;
  description?: string | null;
  photos?: string[];
  createdAt?: string;
}

export interface EventPackage {
  id: string;
  organizationId: string;
  name: string;
  pricePerPlate: number;
  baseHallFee: number;
  description?: string | null;
  isActive: boolean;
  createdAt?: string;
}

export interface Payment {
  id: string;
  bookingId: string;
  amount: number;
  paymentMethod: PaymentMethod;
  transactionId?: string | null;
  paymentDate: string;
  receivedBy: string;
  createdAt?: string;
}

export interface EventExpense {
  id: string;
  organizationId: string;
  bookingId: string;
  category: ExpenseCategory;
  amount: number;
  note?: string | null;
  expenseDate: string;
}

export interface BookingAdjustment {
  id: string;
  organizationId: string;
  bookingId: string;
  type: AdjustmentType;
  amount: number;
  note?: string | null;
  createdBy: string;
  createdAt: string;
}

export interface Booking {
  id: string;
  organizationId: string;
  hallId: string;
  packageId?: string | null;
  customerName: string;
  customerPhone: string;
  customerEmail?: string | null;
  customerAddress?: string | null;
  eventType: string;
  eventDate: string;
  shift: Shift;
  guestCount: number;
  hallFee: number;
  pricePerPlate: number;
  otherCharges: number;
  totalAmount: number;
  discount: number;
  netAmount: number;
  paidAmount: number;
  dueAmount: number;
  totalExpenses?: number;
  netProfit?: number;
  refundedAmount?: number;
  forfeitedAmount?: number;
  refundableBalance?: number;
  status: BookingStatus;
  rescheduledFromId?: string | null;
  cancellationReason?: string | null;
  holdExpiresAt?: string | null;
  notes?: string | null;
  hall?: Hall;
  eventPackage?: EventPackage | null;
  payments?: Payment[];
  expenses?: EventExpense[];
  adjustments?: BookingAdjustment[];
  organization?: Organization;
  createdAt?: string;
}

export interface DashboardSummary {
  totalBookingsThisMonth: number;
  upcomingEventsNext7Days: number;
  totalRevenue: number;
  totalDueAmount: number;
}

export interface HallAvailabilityItem {
  id: string;
  name: string;
  capacity: number;
  basePrice: number;
  description?: string | null;
  dayAvailable: boolean;
  nightAvailable: boolean;
  dayStatus: 'AVAILABLE' | 'CONFIRMED' | 'HOLD';
  nightStatus: 'AVAILABLE' | 'CONFIRMED' | 'HOLD';
  dayConflictReason?: string | null;
  nightConflictReason?: string | null;
  dayBooking: Booking | null;
  nightBooking: Booking | null;
}

export interface AuditLog {
  id: string;
  organizationId: string;
  userId?: string | null;
  action: AuditAction;
  entityType: string;
  entityId: string;
  beforeJson?: unknown;
  afterJson?: unknown;
  createdAt: string;
  organization?: { id: string; name: string };
}

export interface CashHandover {
  id: string;
  organizationId: string;
  handedOverBy: string;
  receivedBy: string;
  handoverDate: string;
  cashAmount: number;
  digitalAmount: number;
  note?: string | null;
  createdAt: string;
}

export interface CashHandoverSummary {
  todayCashCollected: number;
  todayDigitalCollected: number;
  totalCashCollected: number;
  totalDigitalCollected: number;
  totalHandedOverCash: number;
  unhandedCashBalance: number;
  handovers: CashHandover[];
}

export interface AvailabilityCheckResponse {
  date: string;
  shift: Shift | null;
  halls: HallAvailabilityItem[];
  freeHalls: HallAvailabilityItem[];
}

export interface EventPnLItem {
  bookingId: string;
  customerName: string;
  eventType: string;
  eventDate: string;
  shift: Shift;
  status: BookingStatus;
  hallName: string;
  packageName: string | null;
  guestCount: number;
  grossAmount: number;
  discount: number;
  revenue: number;
  paidAmount: number;
  totalExpenses: number;
  netProfit: number;
  expensesByCategory: Record<string, number>;
}

export interface EventPnLReport {
  summary: {
    totalEvents: number;
    totalRevenue: number;
    totalCollected: number;
    totalExpenses: number;
    totalNetProfit: number;
  };
  events: EventPnLItem[];
}

export interface ApiErrorPayload {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

export interface PublicHall {
  id: string;
  name: string;
  capacity: number;
  basePrice: number;
  description?: string | null;
  photos?: string[];
  dayAvailable?: boolean;
  nightAvailable?: boolean;
  isAvailable?: boolean;
}

export interface PublicVenue {
  id: string;
  name: string;
  slug: string;
  address?: string | null;
  city?: string | null;
  phone?: string | null;
  description?: string | null;
  logo?: string | null;
  halls: PublicHall[];
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: ApiErrorPayload;
  meta?: {
    timestamp?: string;
    pagination?: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  };
}
