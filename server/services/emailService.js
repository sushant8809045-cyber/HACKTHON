const nodemailer = require('nodemailer');

/**
 * Creates and configures the Nodemailer transporter using credentials from .env
 */
const transporter = nodemailer.createTransport({
  service: 'gmail', // Standard configuration for Gmail
  auth: {
    user: process.env.Email || process.env.EMAIL_USER,
    pass: process.env.Email_pass || process.env.EMAIL_PASS,
  },
});

/**
 * Sends an email notification.
 * @param {string} to - Recipient email address
 * @param {string} subject - Email subject
 * @param {string} text - Plain text email body
 * @param {string} html - HTML email body (optional)
 * @returns {Promise} - Resolves when email is sent
 */
async function sendEmail(to, subject, text, html) {
  try {
    if (!to) {
      console.warn('⚠️ No recipient email provided. Skipping email send.');
      return;
    }

    const mailOptions = {
      from: `"Annadarpan Public Distribution System" <${process.env.Email || 'no-reply@annadarpan.com'}>`,
      to,
      subject,
      text,
      html,
    };

    const info = await transporter.sendMail(mailOptions);
    console.log(`✉️ Email sent successfully to ${to} (Message ID: ${info.messageId})`);
    return info;
  } catch (error) {
    console.error(`❌ Failed to send email to ${to}:`, error.message);
    // We don't want email failures to completely break the API response
  }
}

module.exports = {
  sendEmail,
};
