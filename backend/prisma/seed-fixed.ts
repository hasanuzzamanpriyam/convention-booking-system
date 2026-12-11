import 'dotenv/config';
import {
  PrismaClient,
  Shift,
  BookingStatus,
  PaymentMethod,
  Role,
  SubscriptionStatus,
  ExpenseCategory,
} from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

function toDateOnly(date: Date): Date {
  return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
}

function slotKey(hallId: string, eventDate: Date, shift: Shift): string {
  const iso = eventDate.toISOString().slice(0, 10);
  return `${hallId}_${iso}_${shift}`;
}

async function main() {
  console.log('Seeding Convention Center Booking database...');

  // Clean existing demo data in order
  await prisma.auditLog.deleteMany();
  await prisma.cashHandover.deleteMany();
  await prisma.bookingAdjustment.deleteMany();
  await prisma.eventExpense.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.eventPackage.deleteMany();
  await prisma.hall.deleteMany();
  await prisma.user.deleteMany();
  await prisma.organization.deleteMany();
  await prisma.subscriptionPlan.deleteMany();

  // 0. Create SaaS Subscription Plans
  const starterPlan = await prisma.subscriptionPlan.create({
    data: {
      name: 'Starter Plan',
      monthlyPrice: 2500,
      maxHalls: 2,
      smsEnabled: false,
      durationDays: 30,
    },
  });

  const proPlan = await prisma.subscriptionPlan.create({
    data: {
      name: 'Pro Plan',
      monthlyPrice: 5000,
      maxHalls: 10,
      smsEnabled: true,
      durationDays: 30,
    },
  });

  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 30);

  // 1. Create Convention Center Organization
  const org = await prisma.organization.create({
    data: {
      name: 'Royal Bengal Convention Center',
      slug: 'royal-bengal-convention-center',
      address: 'House 42, Road 11, Banani, Dhaka 1213, Bangladesh',
      phone: '+880 1711-000111',
      logo: '',
      subscriptionStatus: SubscriptionStatus.ACTIVE,
      planId: proPlan.id,
      subscriptionExpiresAt: expiresAt,
      isActive: true,
    },
  });

  // 2. Create Super Admin, Owner & Manager Users
  const passwordHash = await bcrypt.hash('password123', 10);

  await prisma.user.create({
    data: {
      organizationId: org.id,
      name: 'HallSync Super Admin',
      email: 'superadmin@hallsync.com',
      passwordHash,
      role: Role.SUPER_ADMIN,
    },
  });

  const owner = await prisma.user.create({
    data: {
      organizationId: org.id,
      name: 'Tariqul Islam',
      email: 'owner@royalbengal.com',
      passwordHash,
      role: Role.OWNER,
    },
  });

  const manager = await prisma.user.create({
    data: {
      organizationId: org.id,
      name: 'Nusrat Jahan',
      email: 'manager@royalbengal.com',
      passwordHash,
      role: Role.MANAGER,
    },
  });

  // 3. Create Combined Parent Hall & 2 Partition Halls
  const combinedFloor = await prisma.hall.create({
    data: {
      organizationId: org.id,
      name: 'Grand Banquet Floor (Combined)',
      capacity: 1200,
      basePrice: 185000,
      description: 'Full floor combining Hall A and Hall B for mega weddings and conventions.',
      photos: [],
    },
  });

  const grandHall = await prisma.hall.create({
    data: {
      organizationId: org.id,
      parentHallId: combinedFloor.id,
      name: 'Grand Ballroom (Hall A)',
      capacity: 800,
      basePrice: 120000,
      description: 'Pillarless luxury ballroom with central AC, LED stage wall, and VIP bridal suite.',
      photos: [],
    },
  });

  const emeraldHall = await prisma.hall.create({
    data: {
      organizationId: org.id,
      parentHallId: combinedFloor.id,
      name: 'Emerald Banquet (Hall B)',
      capacity: 400,
      basePrice: 75000,
      description: 'Modern banquet hall ideal for holud, corporate seminars, and family receptions.',
      photos: [],
    },
  });

  // 4. Create Event Packages
  const weddingPackage = await prisma.eventPackage.create({
    data: {
      organizationId: org.id,
      name: 'Royal Wedding Kacchi Buffet',
      pricePerPlate: 850,
      baseHallFee: 100000,
      description: 'Traditional Mutton Kacchi, Roast, Borhani, Jorda & Salad per plate.',
      isActive: true,
    },
  });

  await prisma.eventPackage.create({
    data: {
      organizationId: org.id,
      name: 'Corporate Seminar & Lunch',
      pricePerPlate: 550,
      baseHallFee: 60000,
      description: 'Morning tea, snacks, projector setup, and executive lunch box.',
      isActive: true,
    },
  });

  // 5. Create Sample Bookings (current month & upcoming 7 days)
  const today = new Date();
  const addDays = (days: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() + days);
    return toDateOnly(d);
  };

  const d1 = addDays(2);
  const d2 = addDays(4);
  const d3 = addDays(6);
  const d4 = addDays(10);
  const d5 = addDays(-2);

  const b1 = await prisma.booking.create({
    data: {
      organizationId: org.id,
      hallId: grandHall.id,
      packageId: weddingPackage.id,
      customerName: 'Mahmudul Hasan',
      customerPhone: '01712-345678',
      customerEmail: 'mahmudul@example.com',
      customerAddress: 'Gulshan-2, Dhaka',
      eventType: 'Wedding Reception',
      eventDate: d1,
      shift: Shift.NIGHT,
      guestCount: 650,
      hallFee: 100000,
      pricePerPlate: 850,
      otherCharges: 15000,
      totalAmount: 667500,
      discount: 17500,
      status: BookingStatus.CONFIRMED,
      notes: 'Stage floral decor + extra 50 chairs requested.',
      activeSlotKey: slotKey(grandHall.id, d1, Shift.NIGHT),
      payments: {
        create: [
          {
            amount: 200000,
            paymentMethod: PaymentMethod.BKASH,
            transactionId: 'BKX984210',
            paymentDate: new Date(),
            receivedBy: owner.name,
          },
          {
            amount: 150000,
            paymentMethod: PaymentMethod.CASH,
            paymentDate: new Date(),
            receivedBy: manager.name,
          },
        ],
      },
      expenses: {
        create: [
          {
            organizationId: org.id,
            category: ExpenseCategory.CATERING,
            amount: 320000,
            note: 'Bawarchi & Kacchi raw materials',
          },
          {
            organizationId: org.id,
            category: ExpenseCategory.DECOR,
            amount: 45000,
            note: 'Fresh flower stage decor',
          },
          {
            organizationId: org.id,
            category: ExpenseCategory.STAFF,
            amount: 25000,
            note: 'Waiters & security crew',
          },
        ],
      },
    },
  });

  const b2 = await prisma.booking.create({
    data: {
      organizationId: org.id,
      hallId: emeraldHall.id,
      customerName: 'Farhana Yasmin',
      customerPhone: '01819-223344',
      customerAddress: 'Dhanmondi 27, Dhaka',
      eventType: 'Gaye Holud',
      eventDate: d2,
      shift: Shift.DAY,
      guestCount: 300,
      hallFee: 75000,
      totalAmount: 75000,
      discount: 5000,
      status: BookingStatus.HOLD,
      notes: 'Awaiting final advance confirmation by tomorrow.',
      activeSlotKey: slotKey(emeraldHall.id, d2, Shift.DAY),
      payments: {
        create: [
          {
            amount: 20000,
            paymentMethod: PaymentMethod.CASH,
            paymentDate: new Date(),
            receivedBy: manager.name,
          },
        ],
      },
    },
  });

  const b3 = await prisma.booking.create({
    data: {
      organizationId: org.id,
      hallId: grandHall.id,
      customerName: 'TechNova Bangladesh Ltd.',
      customerPhone: '01911-556677',
      customerAddress: 'Kawran Bazar, Dhaka',
      eventType: 'Corporate AGM',
      eventDate: d3,
      shift: Shift.DAY,
      guestCount: 500,
      hallFee: 120000,
      totalAmount: 120000,
      discount: 0,
      status: BookingStatus.CONFIRMED,
      notes: 'Dual projector setup & podium mic required.',
      activeSlotKey: slotKey(grandHall.id, d3, Shift.DAY),
      payments: {
        create: [
          {
            amount: 120000,
            paymentMethod: PaymentMethod.BANK,
            transactionId: 'BEFTN-2026-8841',
            paymentDate: new Date(),
            receivedBy: owner.name,
          },
        ],
      },
      expenses: {
        create: [
          {
            organizationId: org.id,
            category: ExpenseCategory.UTILITY,
            amount: 18000,
            note: 'AC & generator fuel',
          },
        ],
      },
    },
  });

  const b4 = await prisma.booking.create({
    data: {
      organizationId: org.id,
      hallId: emeraldHall.id,
      customerName: 'Dr. Rafiqul Alam',
      customerPhone: '01615-778899',
      customerAddress: 'Uttara Sector 7, Dhaka',
      eventType: 'Akika & Dinner',
      eventDate: d4,
      shift: Shift.NIGHT,
      guestCount: 350,
      hallFee: 80000,
      totalAmount: 80000,
      discount: 5000,
      status: BookingStatus.CONFIRMED,
      notes: 'Traditional buffet setup.',
      activeSlotKey: slotKey(emeraldHall.id, d4, Shift.NIGHT),
      payments: {
        create: [
          {
            amount: 30000,
            paymentMethod: PaymentMethod.BKASH,
            transactionId: 'BKX774122',
            paymentDate: new Date(),
            receivedBy: manager.name,
          },
        ],
      },
    },
  });

  await prisma.booking.create({
    data: {
      organizationId: org.id,
      hallId: grandHall.id,
      customerName: 'Kamrul Ahsan',
      customerPhone: '01755-112233',
      customerAddress: 'Mirpur 10, Dhaka',
      eventType: 'Engagement',
      eventDate: d5,
      shift: Shift.DAY,
      guestCount: 400,
      hallFee: 110000,
      totalAmount: 110000,
      discount: 0,
      status: BookingStatus.CONFIRMED,
      notes: 'Completed event.',
      activeSlotKey: slotKey(grandHall.id, d5, Shift.DAY),
      payments: {
        create: [
          {
            amount: 110000,
            paymentMethod: PaymentMethod.CASH,
            paymentDate: d5,
            receivedBy: owner.name,
          },
        ],
      },
      expenses: {
        create: [
          {
            organizationId: org.id,
            category: ExpenseCategory.STAFF,
            amount: 15000,
            note: 'Event staff',
          },
        ],
      },
    },
  });

  console.log('Seed completed successfully!');
  console.log(`Plans: ${starterPlan.name}, ${proPlan.name}`);
  console.log(`Organization: ${org.name} (slug: ${org.slug})`);
  console.log(`Super Admin Login: superadmin@hallsync.com / password123`);
  console.log(`Owner Login: owner@royalbengal.com / password123`);
  console.log(`Manager Login: manager@royalbengal.com / password123`);
  console.log(`Halls: ${grandHall.name}, ${emeraldHall.name}`);
  console.log(`Bookings created: ${[b1.id, b2.id, b3.id, b4.id].length + 1}`);
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });