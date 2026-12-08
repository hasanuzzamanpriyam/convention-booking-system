export type Role = 'SUPER_ADMIN' | 'OWNER' | 'MANAGER';
export type Shift = 'DAY' | 'NIGHT';
export type BookingStatus = 'CONFIRMED' | 'HOLD' | 'CANCELLED';
export type PaymentMethod = 'CASH' | 'BKASH' | 'BANK';

export interface Organization {
  id: string;
  name: string;
  address?: string | null;
  phone?: string | null;
  logo?: string | null;
  subscriptionStatus: 'TRIAL' | 'ACTIVE' | 'PAST_DUE' | 'CANCELLED';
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

export interface Booking {
  id: string;
  organizationId: string;
  hallId: string;
  customerName: string;
  customerPhone: string;
  customerAddress?: string | null;
  eventType: string;
  eventDate: string;
  shift: Shift;
  guestCount: number;
  totalAmount: number;
  discount: number;
  netAmount: number;
  paidAmount: number;
  dueAmount: number;
  status: BookingStatus;
  notes?: string | null;
  hall?: Hall;
  payments?: Payment[];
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
