export interface User {
  id: string;
  tenantId: string;
  email: string;
  name: string | null;
  role: 'ADMIN' | 'MANAGER' | 'STAFF' | 'VIEWER';
  avatarUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Session {
  id: string;
  userId: string;
  expiresAt: string;
}

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  domain: string | null;
  settings: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface Room {
  id: string;
  tenantId: string;
  name: string;
  description: string | null;
  capacity: number;
  floor: number | null;
  roomType: RoomType;
  amenities: string[];
  basePrice: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type RoomType = 'MEETING_ROOM' | 'BALLROOM' | 'CONFERENCE_HALL' | 'BREAKOUT_ROOM' | 'EXHIBITION_HALL' | 'OTHER';

export interface Booking {
  id: string;
  tenantId: string;
  roomId: string;
  userId: string;
  title: string;
  description: string | null;
  startTime: string;
  endTime: string;
  status: BookingStatus;
  totalAmount: number;
  createdAt: string;
  updatedAt: string;
  room?: Room;
  user?: Pick<User, 'id' | 'name' | 'email' | 'avatarUrl'>;
  resources?: BookingResource[];
  event?: Event;
  invoice?: Invoice;
}

export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'COMPLETED';

export interface BookingResource {
  id: string;
  bookingId: string;
  resourceId: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  resource?: Resource;
}

export interface Event {
  id: string;
  tenantId: string;
  bookingId: string;
  name: string;
  description: string | null;
  startDate: string;
  endDate: string;
  timezone: string;
  status: EventStatus;
  settings: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  agenda?: EventAgenda[];
  speakers?: Speaker[];
  attendees?: Attendee[];
}

export type EventStatus = 'DRAFT' | 'PUBLISHED' | 'ONGOING' | 'COMPLETED' | 'CANCELLED';

export interface EventAgenda {
  id: string;
  eventId: string;
  title: string;
  description: string | null;
  startTime: string;
  endTime: string;
  location: string | null;
  speakerId: string | null;
  track: string | null;
  createdAt: string;
  updatedAt: string;
  speaker?: Speaker;
}

export interface Speaker {
  id: string;
  tenantId: string;
  name: string;
  email: string | null;
  bio: string | null;
  avatarUrl: string | null;
  socialLinks: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

export interface Attendee {
  id: string;
  eventId: string;
  firstName: string;
  lastName: string;
  email: string;
  company: string | null;
  ticketType: string | null;
  checkedIn: boolean;
  checkedInAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Resource {
  id: string;
  tenantId: string;
  name: string;
  description: string | null;
  category: ResourceCategory;
  quantity: number;
  pricePerUnit: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ResourceCategory = 'AV' | 'CATERING' | 'FURNITURE' | 'DECOR' | 'OTHER';

export interface Invoice {
  id: string;
  tenantId: string;
  bookingId: string;
  invoiceNumber: string;
  status: InvoiceStatus;
  items: InvoiceItem[];
  subtotal: number;
  tax: number;
  total: number;
  dueDate: string;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type InvoiceStatus = 'DRAFT' | 'SENT' | 'PAID' | 'OVERDUE' | 'CANCELLED';

export interface InvoiceItem {
  description: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  meta: {
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  };
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
  meta?: {
    pagination?: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  };
}

export interface CalendarEvent {
  id: string;
  title: string;
  start: string;
  end: string;
  status: BookingStatus;
  roomId: string;
  roomName: string;
  userId: string;
  userName: string;
  backgroundColor: string;
  borderColor: string;
  extendedProps: {
    description: string | null;
    userEmail: string;
  };
}

export interface BookingEventPayload {
  bookingId: string;
  roomId: string;
  startTime: string;
  endTime: string;
  status: string;
  userId: string;
}

export interface RoomAvailabilityPayload {
  roomId: string;
  date: string;
  availableSlots: Array<{ start: string; end: string }>;
}

export interface NotificationPayload {
  id: string;
  type: 'booking' | 'resource' | 'event' | 'system';
  title: string;
  message: string;
  userId: string;
  read: boolean;
  createdAt: string;
}