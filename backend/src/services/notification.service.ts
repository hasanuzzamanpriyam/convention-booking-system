import nodemailer from 'nodemailer';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export interface EmailPayload {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface SmsPayload {
  to: string;
  message: string;
}

interface BookingNotificationContext {
  bookingId: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string | null;
  eventType: string;
  eventDate: Date;
  shift: string;
  status: string;
  totalAmount: number;
  discount: number;
  paidAmount: number;
  dueAmount: number;
  hallName: string;
  organizationName: string;
  organizationPhone?: string | null;
}

interface StaffRecipient {
  name: string;
  email: string;
  role: string;
}

class NotificationService {
  private getTransporter() {
    const host = process.env.SMTP_HOST;
    const port = Number(process.env.SMTP_PORT || 587);
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;

    if (!host || !user || !pass) {
      return null;
    }

    return nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });
  }

  async sendEmail(payload: EmailPayload): Promise<void> {
    const transporter = this.getTransporter();
    if (!transporter) {
      console.log(
        `[Notification:Email:Fallback] To=${payload.to} | Subject="${payload.subject}" | Body="${payload.text}"`
      );
      return;
    }

    try {
      await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: payload.to,
        subject: payload.subject,
        text: payload.text,
        html: payload.html,
      });
      console.log(`[Notification:Email:Sent] To=${payload.to}`);
    } catch (error) {
      console.error('[Notification:Email:Error]', error);
    }
  }

  async sendSms(payload: SmsPayload): Promise<void> {
    const smsApiUrl = process.env.SMS_API_URL;
    const smsApiKey = process.env.SMS_API_KEY;

    if (!smsApiUrl || !smsApiKey) {
      console.log(
        `[Notification:SMS:Fallback] To=${payload.to} | Message="${payload.message}"`
      );
      return;
    }

    try {
      const response = await fetch(smsApiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${smsApiKey}`,
          'x-api-key': smsApiKey,
        },
        body: JSON.stringify({
          to: payload.to,
          message: payload.message,
          api_key: smsApiKey,
        }),
      });

      if (!response.ok) {
        const errText = await response.text();
        console.error(`[Notification:SMS:Error] Status=${response.status} Body=${errText}`);
        return;
      }

      console.log(`[Notification:SMS:Sent] To=${payload.to}`);
    } catch (error) {
      console.error('[Notification:SMS:Error]', error);
    }
  }

  private formatDate(date: Date): string {
    return date.toISOString().slice(0, 10);
  }

  private formatRef(bookingId: string): string {
    return `HS-${bookingId.slice(-8).toUpperCase()}`;
  }

  async notifyPublicBookingRequest(
    ctx: BookingNotificationContext,
    staffRecipients: StaffRecipient[]
  ): Promise<void> {
    const dateStr = this.formatDate(ctx.eventDate);
    const refCode = this.formatRef(ctx.bookingId);

    // 1. Alert Venue Owner & Managers via Email
    for (const staff of staffRecipients) {
      await this.sendEmail({
        to: staff.email,
        subject: `[HallSync] New Booking Request (${refCode}) - ${ctx.hallName}`,
        text: `Hello ${staff.name},\n\nA new HOLD booking request (${refCode}) has been submitted for ${ctx.organizationName}.\n\nHall: ${ctx.hallName}\nDate: ${dateStr} (${ctx.shift} shift)\nEvent: ${ctx.eventType}\nCustomer: ${escapeHtml(ctx.customerName)} (${escapeHtml(ctx.customerPhone)})\n\nPlease log in to HallSync to review and confirm.`,
      });
    }

    // 2. Alert Venue Phone via SMS if configured
    if (ctx.organizationPhone) {
      await this.sendSms({
        to: ctx.organizationPhone,
        message: `[HallSync] New booking request ${refCode} for ${ctx.hallName} on ${dateStr} (${ctx.shift}) by ${escapeHtml(ctx.customerName)} (${escapeHtml(ctx.customerPhone)}).`,
      });
    }

    // 3. Send Request Received Confirmation to Customer (Email & SMS)
    if (ctx.customerEmail) {
      await this.sendEmail({
        to: ctx.customerEmail,
        subject: `Booking Request Received (${refCode}) - ${ctx.organizationName}`,
        text: `Dear ${escapeHtml(ctx.customerName)},\n\nWe have received your booking request (${refCode}) at ${ctx.organizationName}.\n\nHall: ${ctx.hallName}\nDate: ${dateStr} (${ctx.shift} shift)\nStatus: HOLD (Pending Confirmation)\n\nOur team will contact you shortly.`,
      });
    }

    await this.sendSms({
      to: ctx.customerPhone,
      message: `${ctx.organizationName}: Your booking request (${refCode}) for ${ctx.hallName} on ${dateStr} (${ctx.shift}) is on HOLD. We will confirm shortly.`,
    });
  }

  async notifyBookingStatusChange(ctx: BookingNotificationContext): Promise<void> {
    if (ctx.status !== 'CONFIRMED' && ctx.status !== 'CANCELLED') {
      return;
    }

    const dateStr = this.formatDate(ctx.eventDate);
    const refCode = this.formatRef(ctx.bookingId);
    const statusLabel = ctx.status === 'CONFIRMED' ? 'CONFIRMED' : 'CANCELLED';

    const summaryText =
      `Hall: ${ctx.hallName}\n` +
      `Date: ${dateStr} (${ctx.shift} shift)\n` +
      `Total: BDT ${ctx.totalAmount.toLocaleString()} | Discount: BDT ${ctx.discount.toLocaleString()}\n` +
      `Paid: BDT ${ctx.paidAmount.toLocaleString()} | Due: BDT ${ctx.dueAmount.toLocaleString()}`;

    if (ctx.customerEmail) {
      await this.sendEmail({
        to: ctx.customerEmail,
        subject: `[${ctx.organizationName}] Booking ${statusLabel} (${refCode})`,
        text: `Dear ${escapeHtml(ctx.customerName)},\n\nYour booking (${refCode}) at ${ctx.organizationName} has been ${statusLabel}.\n\n${summaryText}\n\nThank you.`,
      });
    }

    await this.sendSms({
      to: ctx.customerPhone,
      message: `${ctx.organizationName}: Booking ${refCode} (${ctx.hallName}, ${dateStr} ${ctx.shift}) is ${statusLabel}. Paid: BDT ${ctx.paidAmount}, Due: BDT ${ctx.dueAmount}.`,
    });
  }

  async sendPasswordResetEmail(params: {
    to: string;
    name: string;
    resetUrl: string;
  }): Promise<void> {
    const { to, name, resetUrl } = params;
    await this.sendEmail({
      to,
      subject: 'Password Reset Request',
      text: `Hello ${name},\n\nYou requested a password reset. Click the link below to reset your password:\n\n${resetUrl}\n\nThis link will expire in 1 hour.\n\nIf you didn't request this, please ignore this email.`,
      html: `
        <p>Hello ${name},</p>
        <p>You requested a password reset. Click the link below to reset your password:</p>
        <p><a href="${resetUrl}">${resetUrl}</a></p>
        <p>This link will expire in 1 hour.</p>
        <p>If you didn't request this, please ignore this email.</p>
      `,
    });
  }
}

export const notificationService = new NotificationService();
