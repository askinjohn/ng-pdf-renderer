import { ApplicationConfig } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideNgPdfRenderer } from 'ng-pdf-renderer';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes),
    provideNgPdfRenderer({ workerSrc: '/assets/pdfjs/pdf.worker.mjs' })
  ]
};
