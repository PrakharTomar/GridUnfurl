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

Set `NEXT_PUBLIC_GOOGLE_FORM_URL` in the Cloudflare Pages environment to embed your Google Form on `/request`. If unset, the page displays a configuration note instead.
