import nodemailer from 'nodemailer';
import mongoose from 'mongoose';

export interface InvoiceEmailOptions {
  to: string;
  customerName: string;
  invoiceNumber: string;
  invoiceDate: string | Date;
  dueDate?: string | Date;
  totalAmount: number;
  balanceDue: number;
  currency?: string;
  orgName?: string;
  orgId?: string;
  portalUrl?: string;
  items?: Array<{ name: string; quantity: number; rate: number; amount: number }>;
}

export interface DocumentEmailOptions {
  to: string;
  cc?: string;
  recipientName?: string;
  docTitle: string; // e.g. 'Quote', 'Purchase Order', 'Sales Order', 'Tax Invoice', 'Payment Receipt'
  docNumber: string;
  docDate?: string | Date;
  dueDate?: string | Date;
  statusLabel?: string;
  totalAmount?: number;
  balanceDue?: number;
  currency?: string;
  orgName?: string;
  orgId?: string;
  subject?: string;
  customNote?: string;
  portalUrl?: string;
  actionLabel?: string;
  extraFields?: Array<{ label: string; value: string }>;
  items?: Array<{ name: string; quantity?: number; rate?: number; amount?: number }>;
}

export interface AdminNotificationEmailOptions {
  to: string;
  orgName?: string;
  orgId?: string;
  subject: string;
  heading: string;
  summary: string;
  details?: Array<{ label: string; value: string }>;
}

const escapeHtml = (v: unknown): string =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

class EmailService {
  private transporter: any = null;

  constructor() {
    this.initTransporter();
  }

  public initTransporter() {
    const host = process.env.SMTP_HOST || 'smtpout.secureserver.net';
    const port = Number(process.env.SMTP_PORT || 465);
    const secure = process.env.SMTP_SECURE === 'true' || port === 465;
    const user = process.env.SMTP_USER || '';
    const pass = process.env.SMTP_PASS || '';

    if (!user || !pass) {
      this.transporter = null;
      return;
    }

    try {
      this.transporter = nodemailer.createTransport({
        host,
        port,
        secure,
        auth: { user, pass },
      });
    } catch (err) {
      console.error('[EmailService] Failed to initialize nodemailer transporter:', err);
      this.transporter = null;
    }
  }

  public setTransporter(customTransporter: any) {
    this.transporter = customTransporter;
  }

  private async resolveOrgName(orgId?: string, explicitName?: string): Promise<string> {
    if (explicitName && explicitName.trim()) return explicitName.trim();
    if (!orgId) return 'Orinite ERP';
    try {
      const objId = mongoose.Types.ObjectId.isValid(orgId) ? new mongoose.Types.ObjectId(orgId) : null;
      const comp: any = await mongoose.connection.collection('companyprofiles').findOne({
        $or: [...(objId ? [{ _id: objId }] : []), { _id: orgId as any }],
      });
      if (comp?.companyName) return String(comp.companyName);
    } catch {}
    return 'Orinite ERP';
  }

  private getCurrencySymbol(currency?: string): string {
    const c = (currency || 'INR').toUpperCase();
    if (c === 'INR') return '₹';
    if (c === 'EUR') return '€';
    if (c === 'GBP') return '£';
    return '$';
  }

  private formatMoney(val: number | undefined, currency?: string): string {
    const sym = this.getCurrencySymbol(currency);
    const num = Number(val || 0);
    return `${sym}${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  public async sendDocumentEmail(
    opts: DocumentEmailOptions
  ): Promise<{ success: boolean; messageId?: string; error?: string }> {
    if (!this.transporter) {
      this.initTransporter();
    }
    if (!this.transporter) {
      return { success: false, error: 'SMTP email transporter is not configured' };
    }

    const org = await this.resolveOrgName(opts.orgId, opts.orgName);
    const fromAddress =
      process.env.SMTP_FROM || `${org} <${process.env.SMTP_USER || 'no-reply@orinite.com'}>`;
    const subject = opts.subject?.trim() || `${opts.docTitle} #${opts.docNumber} from ${org}`;
    const recipientName = opts.recipientName?.trim() || 'Valued Partner';
    const docDateText = opts.docDate ? new Date(opts.docDate).toLocaleDateString('en-IN') : 'N/A';
    const dueDateText = opts.dueDate ? new Date(opts.dueDate).toLocaleDateString('en-IN') : '';

    const summaryRows: Array<{ label: string; value: string; highlight?: boolean }> = [
      { label: `${opts.docTitle} #`, value: opts.docNumber },
      { label: 'Date', value: docDateText },
    ];
    if (dueDateText) {
      summaryRows.push({ label: 'Due / Valid Until', value: dueDateText });
    }
    if (opts.statusLabel) {
      summaryRows.push({ label: 'Status', value: opts.statusLabel });
    }
    for (const extra of opts.extraFields || []) {
      if (extra?.label && extra?.value !== undefined) {
        summaryRows.push({ label: extra.label, value: String(extra.value) });
      }
    }
    if (opts.totalAmount !== undefined) {
      summaryRows.push({
        label: 'Total Amount',
        value: this.formatMoney(opts.totalAmount, opts.currency),
        highlight: true,
      });
    }
    if (opts.balanceDue !== undefined) {
      summaryRows.push({
        label: 'Balance Due',
        value: this.formatMoney(opts.balanceDue, opts.currency),
        highlight: true,
      });
    }

    const summaryHtml = summaryRows
      .map(
        (r) => `
        <tr>
          <td style="padding: 6px 0; font-size: 13px; color: #64748b;">${escapeHtml(r.label)}:</td>
          <td style="padding: 6px 0; font-size: ${r.highlight ? '15px' : '13px'}; font-weight: ${
          r.highlight ? '800' : '600'
        }; text-align: right; color: ${r.highlight ? '#1e3a8a' : '#0f172a'};">${escapeHtml(r.value)}</td>
        </tr>`
      )
      .join('');

    const itemsHtml = (opts.items || [])
      .map(
        (i) => `
        <tr>
          <td style="padding: 8px 12px; border-bottom: 1px solid #e2e8f0; font-size: 13px; color: #1e293b;">${escapeHtml(
            i.name || 'Line Item'
          )}</td>
          <td style="padding: 8px 12px; border-bottom: 1px solid #e2e8f0; font-size: 13px; color: #475569; text-align: center;">${Number(
            i.quantity ?? 1
          )}</td>
          <td style="padding: 8px 12px; border-bottom: 1px solid #e2e8f0; font-size: 13px; color: #475569; text-align: right;">${escapeHtml(
            this.formatMoney(i.rate ?? 0, opts.currency)
          )}</td>
          <td style="padding: 8px 12px; border-bottom: 1px solid #e2e8f0; font-size: 13px; color: #0f172a; text-align: right; font-weight: 600;">${escapeHtml(
            this.formatMoney(i.amount ?? 0, opts.currency)
          )}</td>
        </tr>`
      )
      .join('');

    const html = `
      <!DOCTYPE html>
      <html>
      <head><meta charset="utf-8"></head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; margin: 0; padding: 0; background-color: #f8fafc; color: #1e293b;">
        <div style="max-width: 600px; margin: 24px auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e2e8f0;">
          <div style="background: linear-gradient(135deg, #1e3a8a, #2563eb); padding: 28px; color: #ffffff;">
            <h1 style="margin: 0; font-size: 20px; font-weight: 700;">${escapeHtml(org)}</h1>
            <p style="margin: 6px 0 0 0; font-size: 14px; opacity: 0.9;">${escapeHtml(opts.docTitle)} #${escapeHtml(opts.docNumber)}</p>
          </div>
          <div style="padding: 28px;">
            <p style="font-size: 15px; margin-top: 0;">Dear <strong>${escapeHtml(recipientName)}</strong>,</p>
            <p style="font-size: 14px; color: #475569; line-height: 1.5;">
              ${
                opts.customNote?.trim()
                  ? escapeHtml(opts.customNote.trim())
                  : `Please find the ${escapeHtml(opts.docTitle.toLowerCase())} summary from <strong>${escapeHtml(org)}</strong> below.`
              }
            </p>
            <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 18px; margin: 18px 0;">
              <table style="width: 100%; border-collapse: collapse;">${summaryHtml}</table>
            </div>
            ${
              itemsHtml
                ? `<h3 style="font-size: 14px; font-weight: 700; margin: 18px 0 8px 0; color: #334155;">Line Items Summary</h3>
                   <table style="width: 100%; border-collapse: collapse; margin-bottom: 18px;">
                     <thead>
                       <tr style="background: #f1f5f9; text-align: left;">
                         <th style="padding: 8px 12px; font-size: 11px; text-transform: uppercase; color: #475569;">Item</th>
                         <th style="padding: 8px 12px; font-size: 11px; text-transform: uppercase; color: #475569; text-align: center;">Qty</th>
                         <th style="padding: 8px 12px; font-size: 11px; text-transform: uppercase; color: #475569; text-align: right;">Rate</th>
                         <th style="padding: 8px 12px; font-size: 11px; text-transform: uppercase; color: #475569; text-align: right;">Amount</th>
                       </tr>
                     </thead>
                     <tbody>${itemsHtml}</tbody>
                   </table>`
                : ''
            }
            ${
              opts.portalUrl
                ? `<div style="text-align: center; margin: 22px 0;">
                     <a href="${escapeHtml(opts.portalUrl)}" target="_blank" style="display: inline-block; background-color: #2563eb; color: #ffffff; text-decoration: none; padding: 12px 26px; font-weight: 600; font-size: 14px; border-radius: 8px;">
                       ${escapeHtml(opts.actionLabel || 'View Document Online')}
                     </a>
                   </div>`
                : ''
            }
            <p style="font-size: 12px; color: #64748b; margin-top: 20px;">
              If you have any questions, please reply directly to this email.
            </p>
          </div>
          <div style="padding: 16px 28px; background-color: #f1f5f9; font-size: 12px; color: #64748b; text-align: center; border-top: 1px solid #e2e8f0;">
            <p style="margin: 0;">Automated communication from ${escapeHtml(org)}.</p>
          </div>
        </div>
      </body>
      </html>
    `;

    try {
      const info = await this.transporter.sendMail({
        from: fromAddress,
        to: opts.to,
        ...(opts.cc ? { cc: opts.cc } : {}),
        subject,
        html,
        text: `${opts.docTitle} #${opts.docNumber} from ${org}\nDate: ${docDateText}${
          opts.totalAmount !== undefined ? `\nTotal: ${this.formatMoney(opts.totalAmount, opts.currency)}` : ''
        }${opts.portalUrl ? `\nView: ${opts.portalUrl}` : ''}`,
      });
      console.log(`[EmailService] ${opts.docTitle} #${opts.docNumber} dispatched to ${opts.to}. MessageId: ${info.messageId}`);
      return { success: true, messageId: info.messageId };
    } catch (err: any) {
      console.error(`[EmailService] Failed to send ${opts.docTitle} email to ${opts.to}:`, err?.message || err);
      return { success: false, error: err?.message || 'SMTP dispatch error' };
    }
  }

  public async sendInvoiceEmail(
    opts: InvoiceEmailOptions
  ): Promise<{ success: boolean; messageId?: string; error?: string }> {
    return this.sendDocumentEmail({
      to: opts.to,
      recipientName: opts.customerName,
      docTitle: 'Tax Invoice',
      docNumber: opts.invoiceNumber,
      docDate: opts.invoiceDate,
      dueDate: opts.dueDate,
      totalAmount: opts.totalAmount,
      balanceDue: opts.balanceDue,
      currency: opts.currency,
      orgName: opts.orgName,
      orgId: opts.orgId,
      subject: undefined,
      portalUrl: opts.portalUrl,
      actionLabel: 'View Statement & Invoice Details',
      items: opts.items,
    });
  }

  public async sendNotificationEmail(
    opts: AdminNotificationEmailOptions
  ): Promise<{ success: boolean; messageId?: string; error?: string }> {
    if (!this.transporter) {
      this.initTransporter();
    }
    if (!this.transporter) {
      return { success: false, error: 'SMTP email transporter not configured' };
    }

    const org = await this.resolveOrgName(opts.orgId, opts.orgName);
    const fromAddress =
      process.env.SMTP_FROM || `${org} Alerts <${process.env.SMTP_USER || 'no-reply@orinite.com'}>`;

    const detailsHtml = (opts.details || [])
      .map(
        (d) =>
          `<tr><td style="padding: 5px 0; font-size: 13px; color: #64748b;">${escapeHtml(d.label)}:</td><td style="padding: 5px 0; font-size: 13px; font-weight: 600; text-align: right; color: #0f172a;">${escapeHtml(d.value)}</td></tr>`
      )
      .join('');

    const html = `
      <!DOCTYPE html>
      <html>
      <head><meta charset="utf-8"></head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; margin: 0; padding: 0; background-color: #f8fafc; color: #1e293b;">
        <div style="max-width: 560px; margin: 24px auto; background: #ffffff; border-radius: 12px; border: 1px solid #e2e8f0; overflow: hidden;">
          <div style="background: #0f172a; color: #ffffff; padding: 20px 24px;">
            <p style="margin: 0; font-size: 11px; letter-spacing: 0.08em; text-transform: uppercase; opacity: 0.8;">${escapeHtml(org)} — Notification</p>
            <h2 style="margin: 6px 0 0 0; font-size: 18px;">${escapeHtml(opts.heading)}</h2>
          </div>
          <div style="padding: 24px;">
            <p style="font-size: 14px; color: #334155; line-height: 1.5; margin-top: 0;">${escapeHtml(opts.summary)}</p>
            ${
              detailsHtml
                ? `<div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px 16px; margin-top: 16px;">
                     <table style="width: 100%; border-collapse: collapse;">${detailsHtml}</table>
                   </div>`
                : ''
            }
          </div>
          <div style="padding: 14px 24px; background: #f1f5f9; font-size: 12px; color: #64748b; text-align: center;">
            Log in to your Orinite ERP workspace to review and take action.
          </div>
        </div>
      </body>
      </html>
    `;

    try {
      const info = await this.transporter.sendMail({
        from: fromAddress,
        to: opts.to,
        subject: opts.subject,
        html,
        text: `${opts.heading}\n\n${opts.summary}\n${(opts.details || []).map((d) => `${d.label}: ${d.value}`).join('\n')}`,
      });
      return { success: true, messageId: info.messageId };
    } catch (err: any) {
      return { success: false, error: err?.message || 'SMTP alert dispatch failed' };
    }
  }
}

export const emailService = new EmailService();
