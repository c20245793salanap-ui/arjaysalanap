import { Resend } from "resend";
import { RESEND_API_KEY, CONTACT_FROM_EMAIL } from "astro:env/server";
import {
    getResendErrorCategory,
    getResendStatusCode,
} from "../../lib/resend-error-category.js";

export const prerender = false;

const resendApiKey = (
    process.env.RESEND_API_KEY ||
    RESEND_API_KEY ||
    ""
).trim();
const contactFromEmail = (
    process.env.CONTACT_FROM_EMAIL ||
    CONTACT_FROM_EMAIL ||
    ""
).trim();
const contactToEmail = "c20245793.salanap@csav.edu.ph";
const maximumRequestsPerWindow = 5;
const rateLimitWindowMs = 10 * 60 * 1000;
const requestsByAddress = new Map();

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

function isRateLimited(address, now) {
    for (const [key, request] of requestsByAddress) {
        if (now - request.windowStartedAt >= rateLimitWindowMs) {
            requestsByAddress.delete(key);
        }
    }

    const request = requestsByAddress.get(address);
    if (!request || now - request.windowStartedAt >= rateLimitWindowMs) {
        requestsByAddress.set(address, { windowStartedAt: now, count: 1 });
        return false;
    }

    request.count += 1;
    return request.count > maximumRequestsPerWindow;
}

function getClientAddress(request) {
    const forwardedFor = request.headers.get("x-forwarded-for");
    return forwardedFor?.split(",")[0]?.trim() || "unknown";
}

function failure({ request, redirect }, status) {
    return respond(
        { request, redirect },
        {
            ok: false,
            status,
            message: "Unable to send your message. Please try again later.",
        },
        "/error?reason=delivery",
    );
}

function getSafeErrorName(error) {
    const name = error instanceof Error ? error.name : "";
    const safeNames = new Set([
        "Error",
        "TypeError",
        "RangeError",
        "ReferenceError",
        "SyntaxError",
        "URIError",
        "AbortError",
    ]);

    return safeNames.has(name) ? name : "UnknownError";
}

async function handleContact({ request, redirect }) {
    const origin = request.headers.get("origin");
    if (origin && origin !== new URL(request.url).origin) {
        return failure({ request, redirect }, 403);
    }

    if (request.headers.get("sec-fetch-site") === "cross-site") {
        return failure({ request, redirect }, 403);
    }

    const contentLength = Number(request.headers.get("content-length") || 0);
    if (contentLength > 12_000) {
        return failure({ request, redirect }, 413);
    }

    let formData;
    try {
        formData = await request.formData();
    } catch (error) {
        console.warn("Contact API request rejected", {
            category: "INVALID_FORM_BODY",
            errorName: getSafeErrorName(error),
        });
        return failure({ request, redirect }, 400);
    }

    if (formData.get("website")) {
        return failure({ request, redirect }, 400);
    }

    const getTextField = (fieldName) => {
        const value = formData.get(fieldName);
        return typeof value === "string" ? value.trim() : "";
    };
    const name = getTextField("name");
    const email = getTextField("email");
    const message = getTextField("message").replace(/\r\n?/g, "\n");
    const emailLooksValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    const hasUnsafeCharacters = /[\u0000-\u001f\u007f]/;
    const hasUnsafeMessageCharacters =
        /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;

    if (
        !name ||
        name.length > 100 ||
        hasUnsafeCharacters.test(name) ||
        !emailLooksValid ||
        email.length > 254 ||
        hasUnsafeCharacters.test(email) ||
        !message ||
        message.trim().length === 0 ||
        message.length > 2000 ||
        hasUnsafeMessageCharacters.test(message)
    ) {
        return failure({ request, redirect }, 400);
    }

    const now = Date.now();
    if (isRateLimited(getClientAddress(request), now)) {
        return failure({ request, redirect }, 429);
    }

    const missingSettings = [
        ["RESEND_API_KEY", resendApiKey],
        ["CONTACT_FROM_EMAIL", contactFromEmail],
    ]
        .filter(([, value]) => !value)
        .map(([name]) => name);

    if (missingSettings.length > 0) {
        console.error("Contact email configuration missing", {
            category: "CONFIGURATION_MISSING",
            causes: missingSettings.map((setting) =>
                setting === "RESEND_API_KEY"
                    ? "MISSING_API_KEY"
                    : "MISSING_VERIFIED_SENDER",
            ),
            missingSettings,
        });
        return failure({ request, redirect }, 503);
    }

    const resend = new Resend(resendApiKey);
    const escapedName = escapeHtml(name);
    const escapedEmail = escapeHtml(email);
    const submittedAt = new Date(now).toISOString();
    const replyUrl = `mailto:${encodeURIComponent(email).replace(/%40/gi, "@")}`;
    const escapedReplyUrl = escapeHtml(replyUrl);
    const escapedMessage = escapeHtml(message).replace(/\n/g, "<br>");

    let sendResult;
    try {
        sendResult = await resend.emails.send({
            from: contactFromEmail,
            to: contactToEmail,
            replyTo: email,
            subject: "New Message from JAYJAY Portfolio",
            text: `Name: ${name}\nEmail: ${email}\nSubmitted at (UTC): ${submittedAt}\n\n${message}\n\nReply directly to this email to get back in touch.`,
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
                                            <p style="margin:0 0 20px;color:#b8c5df;font-size:12px;line-height:1.5;">Submitted at (UTC): ${submittedAt}</p>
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
        console.error("Contact email provider request failed", {
            category: getResendErrorCategory(error),
            httpStatus: getResendStatusCode(error),
            errorName: getSafeErrorName(error),
        });
        return failure({ request, redirect }, 502);
    }

    if (sendResult.error) {
        console.error("Resend rejected contact email", {
            category: getResendErrorCategory(sendResult.error),
            httpStatus: getResendStatusCode(sendResult.error),
        });
        return failure({ request, redirect }, 502);
    }

    if (!sendResult.data?.id) {
        console.error("Resend returned no acceptance ID", {
            category: "RESEND_ACCEPTANCE_UNCONFIRMED",
        });
        return failure({ request, redirect }, 502);
    }

    console.info("Resend accepted contact email", {
        category: "RESEND_ACCEPTED",
        httpStatus: 200,
        emailId: sendResult.data.id,
    });

    return respond(
        { request, redirect },
        {
            ok: true,
            status: 200,
            message:
                "Your message has been sent successfully! Thank you for contacting me.",
        },
        "/thanks",
    );
}

export async function POST(context) {
    try {
        return await handleContact(context);
    } catch (error) {
        console.error("Contact API route failed", {
            category: "API_ROUTE_ERROR",
            errorName: getSafeErrorName(error),
        });
        return failure(context, 500);
    }
}
