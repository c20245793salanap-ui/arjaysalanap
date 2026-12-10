import { Resend } from "resend";
import {
    RESEND_API_KEY,
    CONTACT_TO_EMAIL,
    CONTACT_FROM_EMAIL,
} from "astro:env/server";

export const prerender = false;

const resendApiKey = (RESEND_API_KEY || process.env.RESEND_API_KEY || "").trim();
const contactToEmail = (CONTACT_TO_EMAIL || process.env.CONTACT_TO_EMAIL || "").trim();
const contactFromEmail = (CONTACT_FROM_EMAIL || process.env.CONTACT_FROM_EMAIL || "").trim();

function escapeHtml(value) {
    const entities = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
    };

    return value.replace(/[&<>"']/g, (character) => entities[character]);
}

function respond({ request, redirect }, { ok, status, message }, fallbackPath) {
    if (request.headers.get("accept")?.includes("application/json")) {
        return new Response(JSON.stringify({ ok, message }), {
            status,
            headers: {
                "Content-Type": "application/json; charset=utf-8",
                "Cache-Control": "no-store",
            },
        });
    }

    return redirect(fallbackPath, 303);
}

function getResendFailureMessage(error) {
    const statusCode = Number(error?.statusCode ?? error?.status);

    if (statusCode === 401) {
        return "The email service rejected its API key. Check RESEND_API_KEY in Vercel's Production environment and redeploy.";
    }

    if (statusCode === 403 || statusCode === 422) {
        return "The email service rejected the sender or recipient. Verify CONTACT_FROM_EMAIL uses a Resend-verified domain and CONTACT_TO_EMAIL is permitted for your account.";
    }

    if (statusCode === 429) {
        return "The email service is receiving too many requests. Please wait a moment and try again.";
    }

    return "The email service rejected this message. Check the Resend error in Vercel Function Logs.";
}

export async function POST({ request, redirect }) {
    let formData;
    try {
        formData = await request.formData();
    } catch (error) {
        console.error("Could not read contact form submission:", error);
        return respond(
            { request, redirect },
            {
                ok: false,
                status: 400,
                message: "We couldn't read your message. Please try again.",
            },
            "/error?reason=validation",
        );
    }

    if (formData.get("website")) {
        return respond(
            { request, redirect },
            {
                ok: true,
                status: 200,
                message: "Thank you. Your message has been received.",
            },
            "/thanks",
        );
    }

    const name = String(formData.get("name") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    const message = String(formData.get("message") ?? "").trim();
    const emailLooksValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    const validationErrors = [];

    if (!name) validationErrors.push("Name is required.");
    if (name.length > 100) {
        validationErrors.push("Name must be 100 characters or fewer.");
    }
    if (!emailLooksValid || email.length > 254) {
        validationErrors.push("Enter a valid email address.");
    }
    if (!message) validationErrors.push("Message is required.");
    if (message.length > 2000) {
        validationErrors.push("Message must be 2,000 characters or fewer.");
    }

    if (validationErrors.length > 0) {
        return respond(
            { request, redirect },
            {
                ok: false,
                status: 400,
                message: validationErrors.join(" "),
            },
            "/error?reason=validation",
        );
    }

    const missingSettings = [
        ["RESEND_API_KEY", resendApiKey],
        ["CONTACT_TO_EMAIL", contactToEmail],
        ["CONTACT_FROM_EMAIL", contactFromEmail],
    ]
        .filter(([, value]) => !value)
        .map(([name]) => name);

    if (missingSettings.length > 0) {
        console.error(
            `Contact email configuration missing: ${missingSettings.join(", ")}`,
        );
        return respond(
            { request, redirect },
            {
                ok: false,
                status: 503,
                message:
                    "The contact email service is not configured. Please try again later.",
            },
            "/error?reason=configuration",
        );
    }

    const resend = new Resend(resendApiKey);
    const escapedName = escapeHtml(name);
    const escapedEmail = escapeHtml(email);
    const replyUrl = `mailto:${encodeURIComponent(email).replace(/%40/gi, "@")}`;
    const escapedReplyUrl = escapeHtml(replyUrl);
    const escapedMessage = escapeHtml(message).replace(/\r\n?|\n/g, "<br>");

    let sendResult;
    try {
        sendResult = await resend.emails.send({
            from: contactFromEmail,
            to: contactToEmail,
            replyTo: email,
            subject: "New website contact message",
            text: `Name: ${name}\nEmail: ${email}\n\n${message}\n\nReply directly to this email to get back in touch.`,
            html: `
            <!doctype html>
            <html lang="en">
                <body style="margin:0;padding:24px 12px;background-color:#0c1735;font-family:Arial,Helvetica,sans-serif;color:#eff6ff;">
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
                        <tr>
                            <td align="center">
                                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px;border:1px solid #3b4e75;border-radius:12px;background-color:#172554;border-collapse:separate;border-spacing:0;overflow:hidden;">
                                    <tr>
                                        <td height="4" style="height:4px;background-color:#1d4ed8;font-size:0;line-height:4px;">&nbsp;</td>
                                    </tr>
                                    <tr>
                                        <td style="padding:26px 28px 20px;">
                                            <p style="margin:0 0 8px;color:#93c5fd;font-size:11px;font-weight:bold;letter-spacing:1.5px;text-transform:uppercase;">JAYJAY | DIGITAL STUDIO</p>
                                            <h1 style="margin:0;color:#eff6ff;font-size:22px;line-height:1.35;">You have a new message</h1>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td style="padding:0 28px 24px;">
                                            <p style="margin:0 0 18px;color:#c1cde3;font-size:14px;line-height:1.6;">Someone sent a message through your website contact form.</p>
                                            <p style="margin:0 0 6px;color:#93c5fd;font-size:10px;font-weight:bold;letter-spacing:1.2px;">FROM</p>
                                            <p style="margin:0 0 3px;color:#eff6ff;font-size:15px;font-weight:bold;line-height:1.5;">${escapedName}</p>
                                            <p style="margin:0 0 20px;font-size:13px;line-height:1.5;"><a href="${escapedReplyUrl}" style="color:#93c5fd;text-decoration:underline;">${escapedEmail}</a></p>
                                            <p style="margin:0 0 8px;color:#93c5fd;font-size:10px;font-weight:bold;letter-spacing:1.2px;">MESSAGE</p>
                                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
                                                <tr>
                                                    <td style="padding:14px 16px;background-color:#0c1735;">
                                                        <p style="margin:0;color:#eff6ff;font-size:14px;line-height:1.7;">${escapedMessage}</p>
                                                    </td>
                                                </tr>
                                            </table>
                                            <p style="margin:20px 0 0;">
                                                <a href="${escapedReplyUrl}" style="display:inline-block;padding:10px 16px;border-radius:6px;background-color:#1d4ed8;color:#ffffff;font-size:13px;font-weight:bold;text-decoration:none;">Reply to message</a>
                                            </p>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td style="padding:14px 28px 18px;border-top:1px solid #3b4e75;">
                                            <p style="margin:0;color:#b8c5df;font-size:12px;line-height:1.5;">You can also reply directly to this email.</p>
                                        </td>
                                    </tr>
                                </table>
                            </td>
                        </tr>
                    </table>
                </body>
            </html>
        `,
        });
    } catch (error) {
        console.error("Failed to send contact email:", error);
        return respond(
            { request, redirect },
            {
                ok: false,
                status: 502,
                message:
                    "The email service couldn't complete the request. Check the Vercel Function Logs and try again.",
            },
            "/error?reason=delivery",
        );
    }

    if (sendResult.error) {
        console.error("Resend rejected contact email:", sendResult.error);
        return respond(
            { request, redirect },
            {
                ok: false,
                status: 502,
                message: getResendFailureMessage(sendResult.error),
            },
            "/error?reason=delivery",
        );
    }

    return respond(
        { request, redirect },
        {
            ok: true,
            status: 200,
            message: "Your message has been sent successfully!",
        },
        "/thanks",
    );
}
