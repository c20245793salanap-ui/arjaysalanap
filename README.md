# JAYJAY Portfolio

## Contact form email

The contact form is handled by the Astro server endpoint at `/api/contact`.
It uses the official Resend SDK and sends accepted messages to
`c20245793.salanap@csav.edu.ph`. The visitor's email is set as `replyTo`.

Configure these server-only environment variables:

- `RESEND_API_KEY`: an API key from Resend.
- `CONTACT_FROM_EMAIL`: a sender address on a domain verified in your Resend
  account.

Set both values in Vercel for **Production** and **Preview**, then redeploy.
Do not use `NEXT_PUBLIC_` or any other public variable prefix for the API key.
For local development, copy `.env.example` to `.env` and add the same values.
Never commit `.env`.

In Resend, verify the sender's domain and configure its DNS records before
using that address. The API key must have permission to send from the verified
domain. Resend accepting the request is what triggers the form's success
message; delivery to the inbox may also depend on recipient mail filtering.
For provider errors, use Vercel Function Logs. They record a safe category and
HTTP status (when available), without the API key, submitted message, or raw
provider response. Categories distinguish missing API key or verified sender,
invalid API key, unverified/unauthorized sender, invalid recipient, Resend
rejections, network failures, and provider/server errors.

The endpoint validates submissions server-side, includes a hidden honeypot,
rejects cross-origin browser submissions, limits request size, and applies a
per-server-instance request rate limit. For higher-volume abuse protection,
add a shared rate-limiting or CAPTCHA service.

## Commands

| Command | Action |
| :-- | :-- |
| `npm install` | Install dependencies |
| `npm run dev` | Start the Astro development server |
| `npm run build` | Build the site |
| `npm run preview` | Preview the production build |
