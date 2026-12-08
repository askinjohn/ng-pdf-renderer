# ng-pdf-renderer

A standalone Angular PDF viewer powered by PDF.js. Display documents with selectable text, navigation, search, thumbnails, bookmarks, and fillable forms.

[npm](https://www.npmjs.com/package/ng-pdf-renderer) · [API reference](./projects/ng-pdf-renderer/README.md) · [Changelog](./projects/ng-pdf-renderer/CHANGELOG.md) · [Issues](https://github.com/askinjohn/ng-pdf-renderer/issues)

## Features

- Responsive page fitting, zoom, and rotation
- Text selection, search, and document links
- Page thumbnails and nested bookmarks
- AcroForm fields with edits preserved in downloads
- Password prompts for encrypted PDFs
- Download and browser printing

## Installation and compatibility

| Version | Angular | Status |
| --- | --- | --- |
| `2.0.0` | `^22.2.1` | Published on npm |
| `3.0.0` | `^21.0.0 \|\| ^22.0.0` | Current stable API |

The examples below use version 3.0.0. Install it in your Angular application:

```bash
npm install ng-pdf-renderer@3.0.0
```

Upgrading from 2.0.0? Follow the [migration guide](./projects/ng-pdf-renderer/README.md#migrating-from-200) to configure a self-hosted worker.

## Quick start

### 1. Copy the worker

Append this object to your app's `build.options.assets` array in `angular.json`:

```json
{
  "glob": "pdf.worker.min.mjs",
  "input": "node_modules/pdfjs-dist/build",
  "output": "assets/pdfjs"
}
```

### 2. Configure the application

Add the provider to your existing `app.config.ts`, alongside routing or other app providers:

```typescript
import { ApplicationConfig } from '@angular/core';
import { provideNgPdfRenderer } from 'ng-pdf-renderer';

export const appConfig: ApplicationConfig = {
  providers: [provideNgPdfRenderer({
    workerSrc: new URL('assets/pdfjs/pdf.worker.min.mjs', document.baseURI).href,
    defaults: {
      height: '600px',
      showControls: true,
      renderForms: false,
      showDownloadButton: false,
      showPrintButton: false,
    },
  })],
};
```

The worker must match your installed PDF.js version. Version 3 has no automatic CDN fallback.

### 3. Display a document

```typescript
import { Component } from '@angular/core';
import { PdfViewerComponent } from 'ng-pdf-renderer';

@Component({
  selector: 'app-document',
  imports: [PdfViewerComponent],
  template: `<ng-pdf-viewer [src]="source" />`,
})
export class DocumentComponent {
  source = '/documents/example.pdf';
}
```

Serve your PDF at the specified URL. Cross-origin documents must allow CORS. You can also pass a `Uint8Array` or an [authenticated URL source](./projects/ng-pdf-renderer/README.md#authenticated-documents). No global viewer stylesheet is required.

Individual viewers can override application defaults through `[options]`. Hiding download/print controls is a UI preference, not access control; enforce document authorization on your server.

## Zone.js compatibility

The development source includes a fix planned for **3.0.1** for `Promise.try is not a function` during PDF loading with Zone.js. It adds the missing method to the current Promise constructor immediately before document operations, preserving existing implementations. No app-level shim is needed with the fix. Published 3.0.0 does not include it.

## Documentation

See the [configuration reference](./projects/ng-pdf-renderer/README.md) for options, events, worker setup, and supported PDF features.

## Development

Use a supported Node version: `^22.22.3 || ^24.15.0 || >=26.0.0`.

```bash
npm ci
npm start
```

Open [localhost:4200/features](http://localhost:4200/features) to try forms, bookmarks, and encrypted PDFs. The encrypted sample password is `viewer-test`. Startup builds the local library and serves the demo with a local worker.

The workspace uses an Angular 21 compiler baseline. To run both production builds and the browser tests:

```bash
npx playwright install chromium
npm run check
```

You can set `CHROME_BIN` to an installed Chrome executable instead of downloading Chromium. For library changes, run `npm run watch` in a separate terminal; restart the demo if a rebuild interrupts package resolution.

To check the built tarball in independent Angular consumers:

```bash
npm run check:consumer -- 21.0.0
npm run check:consumer -- 22.0.0
```

To build a Zone-based consumer, supply a supported Zone.js version as the second argument, for example `npm run check:consumer -- 22.0.0 0.16.3`. CI builds zoneless consumers and consumers with Zone.js 0.15.1/0.16.0/0.16.3. A browser regression test covers PDF loading when the Zone-aware Promise lacks `try`.

These compatibility checks use minimum versions; use current patched Angular releases in deployed applications.

See the [contributor guide](./AGENTS.md) for development guidance and the [configuration reference](./projects/ng-pdf-renderer/README.md#limitations) for current limitations.

## Support

Found a problem? [Open an issue](https://github.com/askinjohn/ng-pdf-renderer/issues) with your Angular and package versions, browser, worker setup, and a minimal reproduction. Share only PDFs you have permission to make public.

## Release provenance

The [release workflow](./.github/workflows/release.yml) builds and tests from the release tag and publishes with npm provenance. It uses npm trusted publishing for repository `askinjohn/ng-pdf-renderer`, workflow `release.yml`, and environment `npm`. Publishing is triggered only by a published GitHub release whose tag matches the package version; prereleases use the `next` tag. Existing `2.0.0` was published manually and is not retroactively attested.

## License

MIT © [askinjohn](https://github.com/askinjohn)
