export type Role = 'SUPER_ADMIN' | 'OWNER' | 'MANAGER';
export type Shift = 'DAY' | 'NIGHT';
export type BookingStatus = 'CONFIRMED' | 'HOLD' | 'CANCELLED';
export type PaymentMethod = 'CASH' | 'BKASH' | 'BANK';
export type ExpenseCategory = 'CATERING' | 'DECOR' | 'STAFF' | 'UTILITY' | 'OTHER';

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
  phone?: string | null;
  logo?: string | null;
  subscriptionStatus: 'TRIAL' | 'ACTIVE' | 'PAST_DUE' | 'CANCELLED';
  planId?: string | null;
  plan?: SubscriptionPlan | null;
  subscriptionExpiresAt?: string | null;
  isActive: boolean;
  createdAt: string;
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
  name: string;
  capacity: number;
  basePrice: number;
  description?: string | null;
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
  status: BookingStatus;
  notes?: string | null;
  hall?: Hall;
  eventPackage?: EventPackage | null;
  payments?: Payment[];
  expenses?: EventExpense[];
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
  dayBooking: Booking | null;
  nightBooking: Booking | null;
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
