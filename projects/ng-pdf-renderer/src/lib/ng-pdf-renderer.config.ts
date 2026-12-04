import { EnvironmentProviders, Injectable, InjectionToken, inject, makeEnvironmentProviders } from '@angular/core';
import { PdfOptions } from './models/pdf-options.model';

/** Application-wide settings. Configure before creating a viewer. */
export interface NgPdfRendererConfig {
  /** Explicit URL to a self-hosted worker matching the installed PDF.js version. */
  workerSrc?: string;
  /** Viewer options; each viewer's options take precedence. */
  defaults?: PdfOptions;
}

const NG_PDF_RENDERER_CONFIG = new InjectionToken<NgPdfRendererConfig>('NG_PDF_RENDERER_CONFIG', {
  providedIn: 'root', factory: () => ({})
});

/** Configure the library in application providers without an initializer. */
export function provideNgPdfRenderer(config: NgPdfRendererConfig): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: NG_PDF_RENDERER_CONFIG, useValue: { ...config, defaults: { ...config.defaults } } }
  ]);
}

@Injectable({ providedIn: 'root' })
export class NgPdfRendererConfigService {
  private _config = inject(NG_PDF_RENDERER_CONFIG);

  get config(): NgPdfRendererConfig { return this._config; }

  /** Legacy setup API; call before creating a viewer. */
  setConfig(config: NgPdfRendererConfig): void {
    this._config = { ...this._config, ...config, defaults: { ...this._config.defaults, ...config.defaults } };
  }
}
