import {AnnotationMode, getDocument, GlobalWorkerOptions} from '../vendor/pdfjs/pdf.min.mjs';
import {EventBus, PDFLinkService, PDFViewer} from '../vendor/pdfjs/pdf_viewer.mjs';

const pdfjs = new URL('../vendor/pdfjs/', import.meta.url);
GlobalWorkerOptions.workerSrc = new URL('pdf.worker.min.mjs', pdfjs).href;
GlobalWorkerOptions.rendererSrc = new URL('pdf.renderer.min.mjs', pdfjs).href;

let stylesheet;
function loadStyles() {
  stylesheet ??= new Promise((resolve, reject) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = new URL('pdf_viewer.css', pdfjs).href;
    link.onload = resolve;
    link.onerror = () => {
      link.remove();
      stylesheet = undefined;
      reject(new Error('PDF.js viewer stylesheet unavailable'));
    };
    document.head.append(link);
  });
  return stylesheet;
}

function enableFullscreen(root, button, signal) {
  const dialog = root.nextElementSibling;

  function updateButton() {
    const expanded = document.fullscreenElement === root || dialog.open;
    button.textContent = expanded ? 'Выйти из полноэкранного режима' : 'На весь экран';
  }

  function openDialog() {
    if (signal.aborted) return;
    dialog.append(root);
    dialog.showModal();
    button.focus();
    updateButton();
  }

  button.addEventListener('click', () => {
    if (dialog.open) {
      dialog.close();
    } else if (document.fullscreenElement === root) {
      document.exitFullscreen();
    } else if (document.fullscreenEnabled && root.requestFullscreen) {
      root.requestFullscreen().catch(openDialog);
    } else {
      openDialog();
    }
  }, {signal});

  dialog.addEventListener('close', () => {
    dialog.before(root);
    updateButton();
    button.focus();
  }, {signal});
  document.addEventListener('fullscreenchange', updateButton, {signal});
  signal.addEventListener('abort', () => {
    if (dialog.open) dialog.close();
  }, {once: true});
}

export async function mountSlides(root, signal) {
  if (signal.aborted) return;
  const loading = getDocument({
    url: new URL(root.dataset.slidesPdf, document.baseURI).href,
    useWasm: false,
    disableAutoFetch: true
  });
  let destroyed;
  let unmount = () => {};
  const destroy = () => destroyed ??= loading.destroy().catch(() => {});
  signal.addEventListener('abort', () => {
    unmount();
    destroy();
  }, {once: true});

  let pdf;
  try {
    [pdf] = await Promise.all([loading.promise, loadStyles()]);
  } catch (error) {
    await destroy();
    throw error;
  }
  if (signal.aborted) return;

  const container = root.querySelector('.slides-scroll');
  const form = root.querySelector('form');
  const pageInput = form.querySelector('input');
  const count = root.querySelector('[data-slide-count]');
  const status = root.querySelector('.slides-status');
  const buttons = Object.fromEntries([...root.querySelectorAll('button[data-action]')]
    .map(button => [button.dataset.action, button]));

  const eventBus = new EventBus();
  const linkService = new PDFLinkService({eventBus, ignoreDestinationZoom: true});
  const viewer = new PDFViewer({
    container, eventBus, linkService, abortSignal: signal,
    annotationMode: AnnotationMode.ENABLE,
    removePageBorders: true,
    maxCanvasPixels: 12_000_000
  });
  linkService.setViewer(viewer);
  linkService.setDocument(pdf);

  let editingPage = false;
  function updatePage(pageNumber) {
    if (!editingPage) pageInput.value = pageNumber;
    buttons.previous.disabled = pageNumber === 1;
    buttons.next.disabled = pageNumber === pdf.numPages;
  }

  function goToInput() {
    const page = Number(pageInput.value);
    editingPage = false;
    if (Number.isInteger(page) && page >= 1 && page <= pdf.numPages) viewer.currentPageNumber = page;
    pageInput.value = viewer.currentPageNumber;
  }

  eventBus.on('pagesinit', () => {
    viewer.currentScaleValue = 'page-fit';
    count.textContent = `/ ${pdf.numPages}`;
    count.setAttribute('aria-label', `Всего слайдов: ${pdf.numPages}`);
    pageInput.disabled = false;
    for (const button of Object.values(buttons)) button.disabled = false;
    updatePage(viewer.currentPageNumber);
    status.hidden = true;
  }, {signal, once: true});
  eventBus.on('pagechanging', ({pageNumber}) => updatePage(pageNumber), {signal});

  form.addEventListener('submit', event => {
    event.preventDefault();
    goToInput();
  }, {signal});
  pageInput.addEventListener('input', () => { editingPage = true; }, {signal});
  pageInput.addEventListener('change', goToInput, {signal});
  buttons.previous.addEventListener('click', () => viewer.previousPage(), {signal});
  buttons.next.addEventListener('click', () => viewer.nextPage(), {signal});
  buttons.out.addEventListener('click', () => viewer.decreaseScale(), {signal});
  buttons.in.addEventListener('click', () => viewer.increaseScale(), {signal});
  buttons.fit.addEventListener('click', () => { viewer.currentScaleValue = 'page-fit'; }, {signal});
  enableFullscreen(root, buttons.fullscreen, signal);

  let width = container.clientWidth;
  let height = container.clientHeight;
  const resize = new ResizeObserver(() => {
    if (width === container.clientWidth && height === container.clientHeight) return;
    width = container.clientWidth;
    height = container.clientHeight;
    if (viewer.currentScaleValue === 'page-fit') viewer.currentScaleValue = 'page-fit';
  });
  resize.observe(container);
  unmount = () => {
    resize.disconnect();
    viewer.setDocument(null);
    linkService.setDocument(null);
  };

  viewer.setDocument(pdf);
  await viewer.pagesPromise;
}
