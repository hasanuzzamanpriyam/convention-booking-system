import { PrismaClient, Shift, BookingStatus, PaymentMethod, Role, SubscriptionStatus } from '@prisma/client';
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
  await prisma.payment.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.hall.deleteMany();
  await prisma.user.deleteMany();
  await prisma.organization.deleteMany();

  // 1. Create Convention Center Organization
  const org = await prisma.organization.create({
    data: {
      name: 'Royal Bengal Convention Center',
      address: 'House 42, Road 11, Banani, Dhaka 1213, Bangladesh',
      phone: '+880 1711-000111',
      logo: '',
      subscriptionStatus: SubscriptionStatus.ACTIVE,
    },
  });

  // 2. Create Owner & Manager Users
  const passwordHash = await bcrypt.hash('password123', 10);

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

  // 3. Create 2 Halls
  const grandHall = await prisma.hall.create({
    data: {
      organizationId: org.id,
      name: 'Grand Ballroom (Hall A)',
      capacity: 800,
      basePrice: 120000,
      description: 'Pillarless luxury ballroom with central AC, LED stage wall, and VIP bridal suite.',
    },
  });

  const emeraldHall = await prisma.hall.create({
    data: {
      organizationId: org.id,
      name: 'Emerald Banquet (Hall B)',
      capacity: 400,
      basePrice: 75000,
      description: 'Modern banquet hall ideal for holud, corporate seminars, and family receptions.',
    },
  });

  // 4. Create Sample Bookings (current month & upcoming 7 days)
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
      customerName: 'Mahmudul Hasan',
      customerPhone: '01712-345678',
      customerAddress: 'Gulshan-2, Dhaka',
      eventType: 'Wedding Reception',
      eventDate: d1,
      shift: Shift.NIGHT,
      guestCount: 650,
      totalAmount: 135000,
      discount: 10000,
      status: BookingStatus.CONFIRMED,
      notes: 'Stage floral decor + extra 50 chairs requested.',
      activeSlotKey: slotKey(grandHall.id, d1, Shift.NIGHT),
      payments: {
        create: [
          {
            amount: 50000,
            paymentMethod: PaymentMethod.BKASH,
            transactionId: 'BKX984210',
            paymentDate: new Date(),
            receivedBy: owner.name,
          },
          {
            amount: 25000,
            paymentMethod: PaymentMethod.CASH,
            paymentDate: new Date(),
            receivedBy: manager.name,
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
    },
  });

  console.log('Seed completed successfully!');
  console.log(`Organization: ${org.name}`);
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
