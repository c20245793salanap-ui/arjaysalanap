# Astro Starter Kit: Minimal

```sh
npm create astro@latest -- --template minimal
```

> 🧑‍🚀 **Seasoned astronaut?** Delete this file. Have fun!

## 🚀 Project Structure

Inside of your Astro project, you'll see the following folders and files:

```text
/
├── public/
├── src/
│   └── pages/
│       └── index.astro
└── package.json
```

Astro looks for `.astro` or `.md` files in the `src/pages/` directory. Each page is exposed as a route based on its file name.

There's nothing special about `src/components/`, but that's where we like to put any Astro/React/Vue/Svelte/Preact components.

Any static assets, like images, can be placed in the `public/` directory.

## 🧞 Commands

All commands are run from the root of the project, from a terminal:

| Command                   | Action                                           |
| :------------------------ | :----------------------------------------------- |
| `npm install`             | Installs dependencies                            |
| `npm run dev`             | Starts local dev server at `localhost:4321`      |
| `npm run build`           | Build your production site to `./dist/`          |
| `npm run preview`         | Preview your build locally, before deploying     |
| `npm run astro ...`       | Run CLI commands like `astro add`, `astro check` |
| `npm run astro -- --help` | Get help using the Astro CLI                     |

## Contact form email

Configure these environment variables for the deployment:

- `RESEND_API_KEY`: your Resend API key.
- `CONTACT_TO_EMAIL`: the inbox that should receive contact messages.
- `CONTACT_FROM_EMAIL`: a sender address on a domain verified in Resend, for example `JAYJAY | Digital Studio <contact@your-domain.com>`.

For Vercel, add them to the Production environment and redeploy the site.
`CONTACT_FROM_EMAIL` must be an address on a domain verified in Resend. The
Resend test sender (`onboarding@resend.dev`) is limited to test recipients; use
a verified domain to deliver messages to your regular inbox. If sending fails,
check the Vercel Function logs for the Resend error.

## 👀 Want to learn more?

Feel free to check [our documentation](https://docs.astro.build) or jump into our [Discord server](https://astro.build/chat).
