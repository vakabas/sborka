# PDF.js 6.5.438

Legacy browser build from `pdfjs-dist@6.5.438`, used by the read-only slide viewer.
Upstream files are included under the accompanying Apache 2.0 license.

`pdf_viewer.mjs` has a local cancellation guard for page loads that finish after
the site switches routes and closes the PDF document.
