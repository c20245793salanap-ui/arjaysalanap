import { Resend } from "resend";
import {
    RESEND_API_KEY,
    CONTACT_TO_EMAIL,
    CONTACT_FROM_EMAIL,
} from "astro:env/server";

export const prerender = false;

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
    const subject = String(formData.get("subject") ?? "").trim();
    const message = String(formData.get("message") ?? "").trim();
    const emailLooksValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

    if (
        !name ||
        !subject ||
        !emailLooksValid ||
        !message ||
        name.length > 100 ||
        subject.length > 150 ||
        message.length > 2000
    ) {
        return respond(
            { request, redirect },
            {
                ok: false,
                status: 400,
                message:
                    "Please enter your name, a valid email address, a subject, and a message of 2,000 characters or fewer.",
            },
            "/error?reason=validation",
        );
    }

    if (!RESEND_API_KEY || !CONTACT_TO_EMAIL || !CONTACT_FROM_EMAIL) {
        console.error(
            "Missing RESEND_API_KEY, CONTACT_TO_EMAIL, or CONTACT_FROM_EMAIL",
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

    const resend = new Resend(RESEND_API_KEY);
    const escapedName = escapeHtml(name);
    const escapedEmail = escapeHtml(email);
    const escapedSubject = escapeHtml(subject);
    const replyUrl = `mailto:${encodeURIComponent(email).replace(/%40/gi, "@")}`;
    const escapedReplyUrl = escapeHtml(replyUrl);
    const escapedMessage = escapeHtml(message).replace(/\r\n?|\n/g, "<br>");

    let sendResult;
    try {
        sendResult = await resend.emails.send({
            from: CONTACT_FROM_EMAIL,
            to: CONTACT_TO_EMAIL,
            replyTo: email,
            subject: `Website contact: ${subject}`,
            text: `Subject: ${subject}\nName: ${name}\nEmail: ${email}\n\n${message}\n\nReply directly to this email to get back in touch.`,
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
                                            <p style="margin:0 0 6px;color:#93c5fd;font-size:10px;font-weight:bold;letter-spacing:1.2px;">SUBJECT</p>
                                            <p style="margin:0 0 20px;color:#eff6ff;font-size:15px;line-height:1.5;">${escapedSubject}</p>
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
                    "Your message couldn't be sent. Check the email address and try again later.",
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
                message:
                    "Your message couldn't be sent. Please try again later.",
            },
            "/error?reason=delivery",
        );
    }

    return respond(
        { request, redirect },
        {
            ok: true,
            status: 200,
            message: "Your message has been sent. Thank you!",
        },
        "/thanks",
    );
}
