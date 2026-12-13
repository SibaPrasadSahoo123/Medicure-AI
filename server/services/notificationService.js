import { Notification } from "../models/Notification.js";

/**
 * Create in-app notifications. Email/SMS integration can be added here later.
 */
export const notificationService = {
  /**
   * Send a notification to a single user.
   */
  async send({ userId, type, title, message, link, meta }) {
    return Notification.create({ userId, type, title, message, link, meta });
  },

  /**
   * Send the same notification to multiple users at once.
   */
  async sendBulk(userIds, { type, title, message, link, meta }) {
    const docs = userIds.map((userId) => ({ userId, type, title, message, link, meta }));
    return Notification.insertMany(docs);
  },

  /**
   * Pre-built notification: dispensing complete.
   * Notifies the patient that their medicines have been dispensed.
   */
  async dispensingComplete({ patientId, invoiceId, invoiceNumber, totalAmount }) {
    return this.send({
      userId: patientId,
      type: "pharmacy.dispensed",
      title: "Medicines Dispensed",
      message: `Your medicines have been dispensed. Invoice ${invoiceNumber} · ₹${totalAmount.toLocaleString("en-IN")} has been generated.`,
      link: `/app/patient/bills`,
      meta: { invoiceId, invoiceNumber, totalAmount },
    });
  },

  /**
   * Pre-built notification: invoice generated.
   */
  async invoiceGenerated({ patientId, invoiceId, invoiceNumber, totalAmount }) {
    return this.send({
      userId: patientId,
      type: "invoice.generated",
      title: "Invoice Generated",
      message: `Invoice ${invoiceNumber} for ₹${totalAmount.toLocaleString("en-IN")} has been generated.`,
      link: `/app/patient/bills`,
      meta: { invoiceId, invoiceNumber, totalAmount },
    });
  },
};
