# GridUnfurl

A free, static toolkit for spreadsheet and office automations. Tools process files in your browser and never upload them.

## Local development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Tests

```bash
npm test
```

## Cloudflare Pages

Use `npm run build` as the build command and `out` as the build output directory. The project uses Next.js static export and requires no server runtime.

Set `NEXT_PUBLIC_REQUEST_ENDPOINT` in the Cloudflare Pages environment to the deployed Google Apps Script web app URL. Deployment steps are in [apps-script/request-intake/README.md](./apps-script/request-intake/README.md). If unset, `/request` displays the email fallback.
