import nodemailer from "nodemailer";
import { env } from "../config/env";

/**
 * Email is behind this interface because the email provider is still an open
 * decision. MAIL_DRIVER=console prints emails in the API terminal (development);
 * MAIL_DRIVER=smtp sends through SMTP_URL, which nearly every provider offers
 * (Amazon SES, Resend, Brevo, Zoho, Google Workspace...).
 */
export interface Mail {
  to: string[];
  subject: string;
  text: string;
  html: string;
  /** The visitor's email, so the owner can just press Reply. */
  replyTo?: string;
}

export interface Mailer {
  send(mail: Mail): Promise<void>;
}

class ConsoleMailer implements Mailer {
  async send(mail: Mail) {
    console.log(
      [
        "",
        "──── Email (MAIL_DRIVER=console, not sent) ────",
        `To:       ${mail.to.join(", ")}`,
        `Subject:  ${mail.subject}`,
        ...(mail.replyTo ? [`Reply-To: ${mail.replyTo}`] : []),
        "",
        mail.text,
        "───────────────────────────────────────────────",
      ].join("\n"),
    );
  }
}

class SmtpMailer implements Mailer {
  private transport;

  constructor(url: string, private from: string) {
    this.transport = nodemailer.createTransport(url, {
      // Never let message content make the server read files or fetch URLs.
      disableFileAccess: true,
      disableUrlAccess: true,
    });
  }

  async send(mail: Mail) {
    await this.transport.sendMail({ from: this.from, to: mail.to, subject: mail.subject, text: mail.text, html: mail.html, replyTo: mail.replyTo });
  }
}

function fromEnv(): Mailer {
  if (env.MAIL_DRIVER === "smtp") {
    if (!env.SMTP_URL || !env.MAIL_FROM) throw new Error("MAIL_DRIVER=smtp needs SMTP_URL and MAIL_FROM");
    return new SmtpMailer(env.SMTP_URL, env.MAIL_FROM);
  }
  return new ConsoleMailer();
}

let mailer: Mailer = fromEnv();

export const getMailer = () => mailer;

/** Tests swap in a mailer that records what was sent. */
export function setMailer(next: Mailer) {
  mailer = next;
}
