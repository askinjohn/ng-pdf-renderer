# ng-pdf-renderer

A standalone Angular PDF viewer powered by PDF.js, with navigation, selectable text, search, thumbnails, bookmarks, fillable forms, and password prompts.

[npm](https://www.npmjs.com/package/ng-pdf-renderer) · [Source](https://github.com/askinjohn/ng-pdf-renderer) · [Issues](https://github.com/askinjohn/ng-pdf-renderer/issues)

## Installation and compatibility

Version **3.0.1** supports Angular `^21.0.0 || ^22.0.0` and RxJS `^7.8.2`.

```bash
npm install ng-pdf-renderer@3.0.1
```

Version 2.0.0 requires Angular 22 and does not expose the setup provider or authenticated source object. See [Migrating from 2.0.0](#migrating-from-200) when upgrading.

Use current patched Angular releases in deployed applications. Rendering requires browser DOM and canvas APIs; SSR and hydration have not been verified.

## Zone.js compatibility

Version **3.0.1** handles Zone.js environments where `ZoneAwarePromise` lacks `Promise.try`, which PDF.js 6 uses. The library checks the current Promise constructor immediately before PDF document operations and adds the method only if absent. Native or existing implementations are preserved; no manual shim or switch to zoneless Angular is required with the fix. Version 3.0.0 does not contain this fix; upgrade to 3.0.1 if affected.

## Application setup

Configure the worker once using the [asset entry below](#worker-configuration), then register app-wide defaults:

```typescript
import { ApplicationConfig } from '@angular/core';
import { provideNgPdfRenderer } from 'ng-pdf-renderer';

export const appConfig: ApplicationConfig = {
  providers: [provideNgPdfRenderer({
    workerSrc: new URL('assets/pdfjs/pdf.worker.min.mjs', document.baseURI).href,
    defaults: {
      renderForms: false,
      showDownloadButton: false,
      showPrintButton: false,
    },
  })],
};
```

Each viewer inherits these defaults, including when no `[options]` binding is supplied. Its own `options` override the configured properties; omitted properties keep their application defaults. Explicit `false` values are preserved. Configure defaults before creating viewers.

For example, `[options]="{ renderForms: true }"` enables forms only for that viewer; the download and print buttons remain hidden under the configuration above. The option table below lists library defaults before application or viewer overrides.

The legacy `NgPdfRendererConfigService.setConfig()` setup API remains available. Application defaults are setup-time configuration, not a reactive settings store.

## Usage

```typescript
import { Component } from '@angular/core';
import { PdfViewerComponent, type PdfOptions, type PdfSource } from 'ng-pdf-renderer';

@Component({
  selector: 'app-document',
  imports: [PdfViewerComponent],
  template: `
    <ng-pdf-viewer
      [src]="source"
      [options]="options"
      (documentLoadError)="onError($event)"
    />
  `,
})
export class DocumentComponent {
  source: PdfSource = '/documents/example.pdf';
  options: PdfOptions = {
    height: '600px',
    showControls: true,
    showThumbnails: true,
    showOutline: true,
  };

  onError(error: unknown): void {
    console.error('Unable to display PDF:', error);
  }
}
```

Serve the PDF at the specified URL, pass its bytes as a `Uint8Array`, or use the authenticated URL object below. Cross-origin URLs must allow CORS. Replacing `src` loads a new document; replace the options object when changing settings. Each viewer maintains independent document and navigation state.

## Options

| Option | Default | Description |
| --- | --- | --- |
| `height` | `500px` | Viewer height |
| `width` | `100%` | Viewer width |
| `autoFit` | `true` | Fit the first page's width to the container |
| `initialZoom` | — | Initial scale; `1` means 100%. Disables auto-fit when set. |
| `initialPage` | `1` | Starting page, clamped to the document's range |
| `showControls` | `false` | Show the toolbar |
| `showNavigation` | `true` | Show page navigation in the toolbar |
| `showZoomControls` | `true` | Show zoom controls in the toolbar |
| `showRotationControls` | `true` | Show rotation controls in the toolbar |
| `showDownloadButton` | `true` | Show the download action in the toolbar |
| `showPrintButton` | `true` | Show the print action in the toolbar |
| `showSearchBar` | `true` | Show search in the toolbar |
| `showThumbnails` | `false` | Open the page preview panel |
| `showOutline` | `false` | Open the bookmark panel |
| `renderTextLayer` | `true` | Render the text layer |
| `enableTextSelection` | `true` | Enable selection; requires the text layer |
| `renderAnnotationLayer` | `true` | Render links and form annotations |
| `renderForms` | `true` | Enable interactive AcroForms; requires annotations |
| `workerSrc` | Required explicit URL | Override the PDF.js worker location |

Manual zoom disables auto-fit until the source or options change. Zoom supports 10–500%; auto-fit supports 10–300%.

## Events

| Event | Value |
| --- | --- |
| `documentLoaded` | Loaded PDF.js document proxy |
| `documentLoadError` | Load, navigation, rendering, or action error |
| `pageChange` | Current page number |

## Worker configuration

There is no automatic CDN fallback. An unconfigured worker produces `documentLoadError` before PDF.js starts loading the document. A worker URL explicitly supplied by another viewer is not reused as implicit configuration.

Append this exact entry to your application's `build.options.assets` array in `angular.json`:

```json
{
  "glob": "pdf.worker.min.mjs",
  "input": "node_modules/pdfjs-dist/build",
  "output": "assets/pdfjs"
}
```

Register `provideNgPdfRenderer()` as shown above, or set `options.workerSrc`. The worker must match the installed PDF.js version. Self-host it with an appropriate JavaScript MIME type. No global viewer stylesheet is required.

PDF.js worker configuration is global, so all viewers in one application should use the same worker version. Viewer `workerSrc` overrides take precedence over application configuration. A successful self-hosted setup avoids runtime worker requests to third-party CDNs; it does not by itself certify the application's entire CSP or offline behavior.

## Authenticated documents

Pass a URL string, `Uint8Array`, or an explicit `PdfUrlSource`:

```typescript
import { type PdfSource } from 'ng-pdf-renderer';

// Cookie-based authentication, including cross-origin credentials when allowed:
const source: PdfSource = {
  url: '/api/documents/123',
  withCredentials: true,
};

// Pass the current token supplied by your application's authentication layer:
function sourceWithToken(accessToken: string): PdfSource {
  return {
    url: '/api/documents/123',
    httpHeaders: { Authorization: `Bearer ${accessToken}` },
  };
}
```

Do not embed secrets in URLs or commit tokens. Cross-origin servers must explicitly allow the requesting origin, required headers and credentials. `withCredentials` defaults to `false`; browser same-origin cookie behavior still applies.

Requests use PDF.js, so Angular `HttpClient` interceptors do not apply automatically. If your app relies on interceptors, fetch an `ArrayBuffer` with its `HttpClient` and pass `new Uint8Array(buffer)` to the viewer instead. The URL source keeps PDF.js streaming/range behavior available when supported by the server.

For an interceptor-based app, call its configured `HttpClient` from an Angular injection context and convert the response:

```typescript
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map } from 'rxjs';

// The app must already provide HttpClient with its interceptors.
@Injectable({ providedIn: 'root' })
export class DocumentSource {
  private http = inject(HttpClient);
  readonly document$ = this.http.get('/api/documents/123', {
    responseType: 'arraybuffer',
  }).pipe(map(buffer => new Uint8Array(buffer)));
}
```

Bind the emitted bytes after they arrive, for example with Angular's `AsyncPipe` and `@if`. This path uses your app's interceptors and loads the full response before rendering.

Hiding Download/Print or disabling form editing only changes the viewer UI. These options are not document access control or DRM; authorization must be enforced by your server.

## Migrating from 2.0.0

1. Install the new package version and confirm the Angular peer dependencies.
2. Copy a matching worker with the [asset entry above](#worker-configuration), and register `provideNgPdfRenderer({ workerSrc })` before any viewer is created. Directly setting `GlobalWorkerOptions.workerSrc` alone is no longer treated as library configuration.
3. Move shared options into `defaults`. Keep local `[options]` bindings only where a viewer needs different behavior. The existing `NgPdfRendererConfigService.setConfig({ workerSrc })` and `options.workerSrc` paths continue to work.
4. Keep existing string URLs and `Uint8Array` sources, or use `{ url, httpHeaders, withCredentials }` for explicit authentication. Plain URLs do not automatically use Angular interceptors.
5. Check `documentLoadError`: missing worker configuration now fails clearly instead of contacting a CDN.

## Forms and passwords

Text fields, multiline fields, checkboxes, radio buttons, and choice fields are supported. Edits survive zoom, rotation, and panel changes, and are included in downloads and printing. Thumbnails refresh after edits. Set `renderForms: false` for a static view. Loading a different source clears the previous document's edits.

Encrypted documents prompt for a password, with retry and cancellation. Passwords are cleared on submission and are not persisted by the viewer.

## Limitations

- Search matches text within individual PDF text items. Cross-item matches, result counts, and next/previous result navigation are not supported.
- XFA, signature editing or verification, PDF JavaScript, push-button actions, and comment editing are not supported.
- Visited page canvases remain in memory, so very large documents may use substantial memory.
- Printing depends on the browser's PDF support. Automated browser coverage currently targets Chrome; other browsers, tagged-PDF reading order, and screen-reader accessibility need further validation.

For source setup, tests, and contribution guidance, see the [GitHub repository](https://github.com/askinjohn/ng-pdf-renderer).

## Troubleshooting

| Problem | Check |
| --- | --- |
| PDF does not load | Confirm the URL returns a PDF and the server permits CORS. Subscribe to `documentLoadError`. |
| Worker fails to load | Configure `workerSrc`; check the asset URL, Content Security Policy, and matching PDF.js version. |
| Toolbar is missing | Set `showControls: true`. |
| Options do not update | Assign a new `PdfOptions` object rather than mutating the existing object. |

Report issues with a minimal reproduction, Angular/package versions, and browser details. Remove private document content before sharing examples.

## License

MIT © [askinjohn](https://github.com/askinjohn)
