import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST,
  port: Number(process.env.EMAIL_PORT),
  secure: Number(process.env.EMAIL_PORT) === 465,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

export const sendVerificationEmail = async (email, verificationUrl) => {
  await transporter.sendMail({
    from: `"Study Assist" <${process.env.EMAIL_USER}>`,
    to: email,
    subject: "Verify your Study Assist account",
    text: `Verify your account by opening this link: ${verificationUrl}`,
    html: `
      <h2>Verify your Study Assist account</h2>
      <p>Click the link below to verify your email address:</p>
      <p><a href="${verificationUrl}">Verify Email</a></p>
      <p>If you did not create this account, you can ignore this email.</p>
    `,
  });
};

export const sendPasswordResetEmail = async (email, resetUrl) => {
  await transporter.sendMail({
    from: `"Study Assist" <${process.env.EMAIL_USER}>`,
    to: email,
    subject: "Reset your Study Assist password",
    text: `Reset your password by opening this link: ${resetUrl}`,
    html: `
      <h2>Reset your Study Assist password</h2>
      <p>Click the link below to choose a new password:</p>
      <p><a href="${resetUrl}">Reset Password</a></p>
      <p>This link expires in 30 minutes.</p>
      <p>If you did not request a password reset, you can ignore this email.</p>
    `,
  });
};

export async function sendAccountStatusEmail(email, status) {
  const messages = {
    suspended: {
      subject: "Your Study Assist account was suspended",
      text: "We are sorry to inform you that your Study Assist account has been suspended. For more information send us your questions at this email address.",
    },
    active: {
      subject: "Your Study Assist account was reactivated",
      text: "Congratulations, your Study Assist account has been activated. You can now sign in again.",
    },
  };

  const message = messages[status];
  if (!message) throw new Error("Unsupported account status.");

  await transporter.sendMail({
    from: `"Study Assist" <${process.env.EMAIL_USER}>`,
    to: email,
    ...message,
  });
}