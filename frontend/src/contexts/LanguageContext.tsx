import { createContext, useContext, useState, ReactNode } from 'react';

export type Language = 'en' | 'bn';

const translations = {
  en: {
    appName: 'HallSync',
    dashboard: 'Dashboard',
    halls: 'Halls',
    bookings: 'Bookings',
    logout: 'Logout',
    // Summary cards
    totalBookingsThisMonth: 'Total Bookings This Month',
    upcomingEvents7Days: 'Upcoming Events (Next 7 Days)',
    totalRevenue: 'Total Revenue',
    totalDueAmount: 'Total Due Amount',
    // Quick Availability Checker
    quickAvailability: 'Quick Availability Checker',
    pickDate: 'Select Date',
    checkAvailability: 'Check Availability',
    dayShift: 'Day Shift',
    nightShift: 'Night Shift',
    available: 'Available',
    confirmed: 'Confirmed',
    hold: 'Hold',
    cancelled: 'Cancelled',
    capacity: 'Capacity',
    guests: 'Guests',
    // Calendar
    bookingCalendar: 'Booking Calendar',
    allHalls: 'All Halls',
    filterByHall: 'Filter by Hall',
    newBooking: 'New Booking',
    // Booking Modal & Drawer
    createNewBooking: 'Create New Booking',
    bookingDetails: 'Booking Details',
    hall: 'Hall',
    selectHall: 'Select a hall',
    customerName: 'Customer Name',
    customerPhone: 'Customer Phone',
    customerAddress: 'Customer Address',
    eventType: 'Event Type',
    eventDate: 'Event Date',
    shift: 'Shift',
    guestCount: 'Guest Count',
    totalAmount: 'Total Amount',
    discount: 'Discount',
    netAmount: 'Net Payable',
    paidAmount: 'Paid Amount',
    dueAmount: 'Due Balance',
    advancePayment: 'Advance Payment',
    paymentMethod: 'Payment Method',
    transactionId: 'Transaction ID',
    notes: 'Notes',
    status: 'Status',
    saveBooking: 'Save Booking',
    cancel: 'Cancel',
    confirmBooking: 'Confirm Booking',
    cancelBooking: 'Cancel Booking',
    // Payments & Invoice
    paymentHistory: 'Payment History',
    addPayment: 'Record Payment',
    amount: 'Amount',
    receivedBy: 'Received By',
    paymentDate: 'Date',
    noPayments: 'No payments recorded yet.',
    printReceipt: 'Print Money Receipt',
    // Invoice / Receipt specific
    moneyReceipt: 'MONEY RECEIPT / INVOICE',
    bookingId: 'Booking ID',
    customerDetails: 'Customer Details',
    eventDetails: 'Event Details',
    paymentBreakdown: 'Payment Breakdown',
    description: 'Description',
    hallRentPackage: 'Hall Rent & Package Total',
    lessDiscount: 'Less: Discount',
    totalPaid: 'Total Paid',
    balanceDue: 'Balance Due',
    customerSignature: 'Customer Signature',
    authorizedSignature: 'Authorized Signature',
    thankYouNote: 'Thank you for choosing our convention center!',
    // Halls Page
    manageHalls: 'Manage Halls',
    addHall: 'Add New Hall',
    hallName: 'Hall Name',
    basePrice: 'Base Price',
    actions: 'Actions',
  },
  bn: {
    appName: 'হলসিংক (HallSync)',
    dashboard: 'ড্যাশবোর্ড',
    halls: 'হল সমূহ',
    bookings: 'বুকিং তালিকা',
    logout: 'লগ আউট',
    // Summary cards
    totalBookingsThisMonth: 'এই মাসের মোট বুকিং',
    upcomingEvents7Days: 'আসন্ন ইভেন্ট (আগামী ৭ দিন)',
    totalRevenue: 'মোট আয় (সংগৃহীত)',
    totalDueAmount: 'মোট বকেয়া',
    // Quick Availability Checker
    quickAvailability: 'দ্রুত তারিখ ও হল যাচাই',
    pickDate: 'তারিখ নির্বাচন করুন',
    checkAvailability: 'খালি আছে কিনা দেখুন',
    dayShift: 'দিন শিফট',
    nightShift: 'রাত শিফট',
    available: 'খালি আছে',
    confirmed: 'নিশ্চিত',
    hold: 'হোল্ড',
    cancelled: 'বাতিল',
    capacity: 'ধারণক্ষমতা',
    guests: 'অতিথি',
    // Calendar
    bookingCalendar: 'বুকিং ক্যালেন্ডার',
    allHalls: 'সকল হল',
    filterByHall: 'হল অনুযায়ী ফিল্টার',
    newBooking: 'নতুন বুকিং',
    // Booking Modal & Drawer
    createNewBooking: 'নতুন বুকিং তৈরি করুন',
    bookingDetails: 'বুকিং বিস্তারিত',
    hall: 'হল',
    selectHall: 'হল নির্বাচন করুন',
    customerName: 'গ্রাহকের নাম',
    customerPhone: 'মোবাইল নম্বর',
    customerAddress: 'ঠিকানা',
    eventType: 'অনুষ্ঠানের ধরন',
    eventDate: 'অনুষ্ঠানের তারিখ',
    shift: 'শিফট',
    guestCount: 'অতিথি সংখ্যা',
    totalAmount: 'মোট ভাড়া',
    discount: 'ছাড় (ডিসকাউন্ট)',
    netAmount: 'সর্বমোট প্রদেয়',
    paidAmount: 'জমা (পরিশোধিত)',
    dueAmount: 'বকেয়া',
    advancePayment: 'অগ্রিম জমা',
    paymentMethod: 'পেমেন্ট মাধ্যম',
    transactionId: 'ট্রানজেকশন আইডি',
    notes: 'মন্তব্য / নোট',
    status: 'অবস্থা',
    saveBooking: 'বুকিং সংরক্ষণ করুন',
    cancel: 'বাতিল',
    confirmBooking: 'বুকিং নিশ্চিত করুন',
    cancelBooking: 'বুকিং বাতিল করুন',
    // Payments & Invoice
    paymentHistory: 'পেমেন্ট ইতিহাস',
    addPayment: 'পেমেন্ট জমা নিন',
    amount: 'টাকার পরিমাণ',
    receivedBy: 'গ্রহণকারী',
    paymentDate: 'তারিখ',
    noPayments: 'এখনো কোনো পেমেন্ট জমা হয়নি।',
    printReceipt: 'মানি রিসিট প্রিন্ট করুন',
    // Invoice / Receipt specific
    moneyReceipt: 'মানি রিসিট / ইনভয়েস',
    bookingId: 'বুকিং আইডি',
    customerDetails: 'গ্রাহকের তথ্য',
    eventDetails: 'অনুষ্ঠানের তথ্য',
    paymentBreakdown: 'হিসাবের বিবরণ',
    description: 'বিবরণ',
    hallRentPackage: 'হল ভাড়া ও প্যাকেজ মোট',
    lessDiscount: 'বাদ: ছাড় (ডিসকাউন্ট)',
    totalPaid: 'মোট পরিশোধিত',
    balanceDue: 'বকেয়া পরিমাণ',
    customerSignature: 'গ্রাহকের স্বাক্ষর',
    authorizedSignature: 'কর্তৃপক্ষের স্বাক্ষর',
    thankYouNote: 'আমাদের কনভেনশন সেন্টার বেছে নেওয়ার জন্য ধন্যবাদ!',
    // Halls Page
    manageHalls: 'হল ব্যবস্থাপনা',
    addHall: 'নতুন হল যোগ করুন',
    hallName: 'হলের নাম',
    basePrice: 'মূল ভাড়া',
    actions: 'অ্যাকশন',
  },
} as const;

export type TranslationKeys = keyof typeof translations.en;

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  t: (key: TranslationKeys) => string;
}

const LanguageContext = createContext<LanguageContextType | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(() => {
    const saved = localStorage.getItem('app_language');
    return saved === 'bn' ? 'bn' : 'en';
  });

  const handleSetLanguage = (lang: Language) => {
    setLanguage(lang);
    localStorage.setItem('app_language', lang);
  };

  const toggleLanguage = () => {
    handleSetLanguage(language === 'en' ? 'bn' : 'en');
  };

  const t = (key: TranslationKeys): string => {
    return translations[language][key] || translations.en[key];
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage: handleSetLanguage, toggleLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within LanguageProvider');
  }
  return ctx;
}
