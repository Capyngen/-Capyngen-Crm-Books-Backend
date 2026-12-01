"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.emailService = void 0;
const nodemailer_1 = __importDefault(require("nodemailer"));
class EmailService {
    transporter = null;
    constructor() {
        this.initTransporter();
    }
    initTransporter() {
        const host = process.env.SMTP_HOST || 'smtpout.secureserver.net';
        const port = Number(process.env.SMTP_PORT || 465);
        const secure = process.env.SMTP_SECURE === 'true' || port === 465;
        const user = process.env.SMTP_USER || 'leads@orinite.com';
        const pass = process.env.SMTP_PASS || 'Oriniteleads@26';
        try {
            this.transporter = nodemailer_1.default.createTransport({
                host,
                port,
                secure,
                auth: { user, pass }
            });
        }
        catch (err) {
            console.error('[EmailService] Failed to initialize nodemailer transporter:', err);
        }
    }
    async sendInvoiceEmail(opts) {
        if (!this.transporter) {
            this.initTransporter();
        }
        if (!this.transporter) {
            return { success: false, error: 'Email transporter not initialized' };
        }
        const fromAddress = process.env.SMTP_FROM || `Enterprise Invoicing <${process.env.SMTP_USER || 'leads@orinite.com'}>`;
        const currency = opts.currency || 'INR';
        const currencySymbol = currency === 'INR' ? '₹' : '$';
        const formattedTotal = `${currencySymbol}${opts.totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
        const formattedBalance = `${currencySymbol}${opts.balanceDue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
        const formattedDate = opts.invoiceDate ? new Date(opts.invoiceDate).toLocaleDateString('en-IN') : 'N/A';
        const formattedDue = opts.dueDate ? new Date(opts.dueDate).toLocaleDateString('en-IN') : 'Due on receipt';
        const org = opts.orgName || 'Enterprise ERP';
        const subject = `Invoice ${opts.invoiceNumber} from ${org}`;
        const itemsHtml = (opts.items || []).map(i => `
      <tr>
        <td style="padding: 8px 12px; border-bottom: 1px solid #e2e8f0; font-size: 13px; color: #1e293b;">${i.name}</td>
        <td style="padding: 8px 12px; border-bottom: 1px solid #e2e8f0; font-size: 13px; color: #475569; text-align: center;">${i.quantity}</td>
        <td style="padding: 8px 12px; border-bottom: 1px solid #e2e8f0; font-size: 13px; color: #475569; text-align: right;">${currencySymbol}${Number(i.rate).toFixed(2)}</td>
        <td style="padding: 8px 12px; border-bottom: 1px solid #e2e8f0; font-size: 13px; color: #0f172a; text-align: right; font-weight: 600;">${currencySymbol}${Number(i.amount).toFixed(2)}</td>
      </tr>
    `).join('');
        const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; margin: 0; padding: 0; background-color: #f8fafc; color: #1e293b; }
          .container { max-width: 600px; margin: 24px auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05); }
          .header { background: linear-gradient(135deg, #1e3a8a, #2563eb); padding: 32px 28px; color: #ffffff; }
          .content { padding: 28px; }
          .badge { display: inline-block; padding: 4px 10px; border-radius: 9999px; font-size: 11px; font-weight: 700; text-transform: uppercase; background: #e0f2fe; color: #0369a1; }
          .card { background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 20px; margin: 20px 0; }
          .btn { display: inline-block; background-color: #2563eb; color: #ffffff !important; text-decoration: none; padding: 12px 28px; font-weight: 600; font-size: 14px; border-radius: 8px; margin: 16px 0; }
          .footer { padding: 20px 28px; background-color: #f1f5f9; font-size: 12px; color: #64748b; text-align: center; border-top: 1px solid #e2e8f0; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1 style="margin: 0; font-size: 22px; font-weight: 700;">${org}</h1>
            <p style="margin: 6px 0 0 0; font-size: 14px; opacity: 0.9;">Tax Invoice #${opts.invoiceNumber}</p>
          </div>
          
          <div class="content">
            <p style="font-size: 15px; margin-top: 0;">Dear <strong>${opts.customerName}</strong>,</p>
            <p style="font-size: 14px; color: #475569; line-height: 1.5;">
              Thank you for your business. Please find attached the tax invoice details for your recent transaction with <strong>${org}</strong>.
            </p>

            <div class="card">
              <table style="width: 100%; border-collapse: collapse;">
                <tr>
                  <td style="padding: 6px 0; font-size: 13px; color: #64748b;">Invoice Number:</td>
                  <td style="padding: 6px 0; font-size: 13px; font-weight: 700; text-align: right; color: #0f172a;">${opts.invoiceNumber}</td>
                </tr>
                <tr>
                  <td style="padding: 6px 0; font-size: 13px; color: #64748b;">Invoice Date:</td>
                  <td style="padding: 6px 0; font-size: 13px; font-weight: 600; text-align: right; color: #334155;">${formattedDate}</td>
                </tr>
                <tr>
                  <td style="padding: 6px 0; font-size: 13px; color: #64748b;">Payment Due Date:</td>
                  <td style="padding: 6px 0; font-size: 13px; font-weight: 600; text-align: right; color: #334155;">${formattedDue}</td>
                </tr>
                <tr style="border-top: 1px solid #cbd5e1;">
                  <td style="padding: 10px 0 4px 0; font-size: 15px; font-weight: 700; color: #0f172a;">Total Invoice Amount:</td>
                  <td style="padding: 10px 0 4px 0; font-size: 16px; font-weight: 800; text-align: right; color: #1e3a8a;">${formattedTotal}</td>
                </tr>
                <tr>
                  <td style="padding: 4px 0; font-size: 14px; font-weight: 700; color: #b91c1c;">Balance Outstanding:</td>
                  <td style="padding: 4px 0; font-size: 15px; font-weight: 800; text-align: right; color: #b91c1c;">${formattedBalance}</td>
                </tr>
              </table>
            </div>

            ${opts.items && opts.items.length > 0 ? `
              <h3 style="font-size: 14px; font-weight: 700; margin: 20px 0 8px 0; color: #334155;">Order Items Summary</h3>
              <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
                <thead>
                  <tr style="background: #f1f5f9; text-align: left;">
                    <th style="padding: 8px 12px; font-size: 11px; text-transform: uppercase; color: #475569;">Item</th>
                    <th style="padding: 8px 12px; font-size: 11px; text-transform: uppercase; color: #475569; text-align: center;">Qty</th>
                    <th style="padding: 8px 12px; font-size: 11px; text-transform: uppercase; color: #475569; text-align: right;">Rate</th>
                    <th style="padding: 8px 12px; font-size: 11px; text-transform: uppercase; color: #475569; text-align: right;">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  ${itemsHtml}
                </tbody>
              </table>
            ` : ''}

            ${opts.portalUrl ? `
              <div style="text-align: center; margin: 24px 0;">
                <a href="${opts.portalUrl}" class="btn" target="_blank">
                  View & Pay Invoice Online ↗
                </a>
                <p style="font-size: 12px; color: #64748b; margin: 6px 0 0 0;">
                  Secure digital payment link powered by Enterprise ERP Customer Portal.
                </p>
              </div>
            ` : ''}

            <p style="font-size: 13px; color: #64748b; line-height: 1.5; margin-top: 24px;">
              If you have any questions regarding this invoice, please reply directly to this email.
            </p>
          </div>

          <div class="footer">
            <p style="margin: 0;">This is an automated tax invoice notification from ${org}.</p>
            <p style="margin: 4px 0 0 0;">© ${new Date().getFullYear()} ${org}. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `;
        try {
            const info = await this.transporter.sendMail({
                from: fromAddress,
                to: opts.to,
                subject,
                html,
                text: `Invoice #${opts.invoiceNumber} from ${org}\nTotal: ${formattedTotal}\nBalance Due: ${formattedBalance}\nDue Date: ${formattedDue}\nPay Online: ${opts.portalUrl || 'N/A'}`
            });
            console.log(`[EmailService] Invoice #${opts.invoiceNumber} email dispatched to ${opts.to}. MessageId: ${info.messageId}`);
            return { success: true, messageId: info.messageId };
        }
        catch (err) {
            console.error(`[EmailService] Failed to send email to ${opts.to}:`, err.message || err);
            return { success: false, error: err.message || 'SMTP dispatch error' };
        }
    }
}
exports.emailService = new EmailService();
