import { beforeAll, describe, expect, it, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import * as pdfjs from 'pdfjs-dist';
import { provideNgPdfRenderer, NgPdfRendererConfigService } from '../ng-pdf-renderer.config';
import { PdfViewerComponent } from './pdf-viewer.component';
import { PdfService } from '../services/pdf.service';
import { formPdf } from '../../testing/pdf-fixtures';

describe('Application setup and authenticated sources', () => {
  beforeAll(async () => {
    (globalThis as any).pdfjsWorker = await import('pdfjs-dist/build/pdf.worker.mjs');
  });

  it('fails clearly without explicit worker configuration even if a previous viewer set a worker', async () => {
    pdfjs.GlobalWorkerOptions.workerSrc = 'https://example.invalid/stale-worker.mjs';
    await expect(TestBed.inject(PdfService).loadDocument(formPdf())).rejects.toThrow('PDF worker is not configured');
  });

  it('reports a missing worker through the viewer error output without fetching', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch');
    const fixture = TestBed.createComponent(PdfViewerComponent);
    const errors: unknown[] = [];
    fixture.componentInstance.documentLoadError.subscribe(error => errors.push(error));
    fixture.componentRef.setInput('src', '/private-document.pdf');
    fixture.autoDetectChanges();
    try {
      await vi.waitFor(() => expect(errors.length).toBe(1));
      expect(String(errors[0])).toContain('PDF worker is not configured');
      expect(fetchMock).not.toHaveBeenCalled();
      expect(fixture.nativeElement.querySelector('canvas')).toBeNull();
    } finally { fixture.destroy(); fetchMock.mockRestore(); }
  });

  it('applies provider defaults without an options binding and lets a viewer override them', async () => {
    TestBed.configureTestingModule({ providers: [provideNgPdfRenderer({
      workerSrc: '/self-hosted-worker.mjs', defaults: {
        autoFit: false, showControls: true, renderForms: false,
        showDownloadButton: false, showPrintButton: false
      }
    })] });
    const fixture = TestBed.createComponent(PdfViewerComponent);
    fixture.componentRef.setInput('src', formPdf());
    fixture.autoDetectChanges();
    const root = fixture.nativeElement as HTMLElement;
    await vi.waitFor(() => expect(root.querySelector('canvas')).not.toBeNull());
    expect(root.querySelector('.pdf-form-layer')).toBeNull();
    expect(root.querySelector('ng-pdf-controls')?.textContent).not.toContain('Download');
    expect(root.querySelector('ng-pdf-controls')?.textContent).not.toContain('Print');
    fixture.componentRef.setInput('options', { renderForms: true, showDownloadButton: true });
    await fixture.whenStable();
    await vi.waitFor(() => expect(root.querySelector('input[aria-label="Full name"]')).not.toBeNull());
    expect(root.querySelector('ng-pdf-controls')?.textContent).toContain('Download');
    expect(root.querySelector('ng-pdf-controls')?.textContent).not.toContain('Print');
    expect(pdfjs.GlobalWorkerOptions.workerSrc).toBe('/self-hosted-worker.mjs');
    fixture.destroy();
  });

  it('uses a viewer worker override instead of the app worker', async () => {
    TestBed.configureTestingModule({ providers: [provideNgPdfRenderer({workerSrc:'/app-worker.mjs'})] });
    const service = TestBed.inject(PdfService);
    await service.loadDocument(formPdf(), '/viewer-worker.mjs');
    expect(pdfjs.GlobalWorkerOptions.workerSrc).toBe('/viewer-worker.mjs');
    await service.clearDocument();
  });

  it('passes explicit auth headers and credentials to PDF.js without changing the source', async () => {
    TestBed.inject(NgPdfRendererConfigService).setConfig({workerSrc:'/self-hosted-worker.mjs'});
    const bytes = formPdf();
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(new Uint8Array(bytes).buffer, {
      headers: {'Content-Type':'application/pdf', 'Content-Length':String(bytes.length)}
    }));
    const source = {url:new URL('/secure-fixture.pdf', location.href).href,
      httpHeaders:{Authorization:'Bearer test-only'}, withCredentials:true};
    try {
      const service = TestBed.inject(PdfService);
      const document = await service.loadDocument(source);
      expect(document.numPages).toBe(2);
      const init = fetchMock.mock.calls[0][1]!;
      expect(new Headers(init.headers).get('Authorization')).toBe('Bearer test-only');
      expect(init.credentials).toBe('include');
      expect(source.httpHeaders).toEqual({Authorization:'Bearer test-only'});
      await service.clearDocument();
    } finally { fetchMock.mockRestore(); }
  });
});
