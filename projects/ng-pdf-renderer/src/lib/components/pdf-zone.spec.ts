import 'zone.js';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { provideZoneChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideNgPdfRenderer } from '../ng-pdf-renderer.config';
import { PdfViewerComponent } from './pdf-viewer.component';
import { formPdf } from '../../testing/pdf-fixtures';

describe('Zone.js PDF loading', () => {
  beforeAll(async () => {
    (globalThis as any).pdfjsWorker = await import('pdfjs-dist/build/pdf.worker.mjs');
  });

  it('renders PDF text and forms when the current ZoneAwarePromise has no Promise.try', async () => {
    const descriptor = Object.getOwnPropertyDescriptor(Promise, 'try');
    Object.defineProperty(Promise, 'try', { value: undefined, configurable: true, writable: true });
    expect(Promise.name).toBe('ZoneAwarePromise');
    TestBed.configureTestingModule({ providers: [
      provideZoneChangeDetection(),
      provideNgPdfRenderer({ workerSrc: '/test-worker.mjs', defaults: { autoFit: false } })
    ] });
    const fixture = TestBed.createComponent(PdfViewerComponent);
    const errors: unknown[] = [];
    fixture.componentInstance.documentLoadError.subscribe(error => errors.push(error));
    fixture.componentRef.setInput('src', formPdf());
    fixture.autoDetectChanges();
    try {
      await vi.waitFor(() => expect(fixture.nativeElement.querySelector('.textLayer')?.textContent).toContain('Registration form'), { timeout: 10000 });
      await vi.waitFor(() => expect(fixture.nativeElement.querySelector('input[aria-label="Full name"]')).not.toBeNull());
      expect(errors).toEqual([]);
      expect(Promise.name).toBe('ZoneAwarePromise');
      fixture.componentInstance.onRotationChange(90);
      await vi.waitFor(() => expect(fixture.nativeElement.querySelector('.pdf-form-layer')?.getAttribute('data-main-rotation')).toBe('90'));
    } finally {
      fixture.destroy();
      // Do not remove the shim while PDF.js teardown messages may still be queued.
      // The test iframe is isolated; other tests retain their own Promise constructor.
      if (descriptor?.value) Object.defineProperty(Promise, 'try', descriptor);
    }
  }, 15000);
});
