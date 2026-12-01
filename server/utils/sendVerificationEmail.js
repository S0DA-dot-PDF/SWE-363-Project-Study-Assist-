import nodemailer from "nodemailer";

export async function sendVerificationEmail(recipient, verificationUrl) {
  const { EMAIL_USER, EMAIL_APP_PASSWORD } = process.env;

  if (!EMAIL_USER || !EMAIL_APP_PASSWORD) {
    throw new Error("Verification email settings are missing.");
  }

  const mailer = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: EMAIL_USER,
      pass: EMAIL_APP_PASSWORD,
    },
  });

  return mailer.sendMail({
    from: EMAIL_USER,
    to: recipient,
    subject: "Verify your Study Assist email",
    text: `To verify your Study Assist email, open this link:\n\n${verificationUrl}`,
  });
}