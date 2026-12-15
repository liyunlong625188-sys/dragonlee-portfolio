// The captured application owns its React mount and all native interactions.
// Keep the original filename: the Mercury essay imports its named exports.
import './portfolio-media.css';
const runtimeURL = '/assets/index-CtCmjgre.js';
import(/* @vite-ignore */ runtimeURL).then(() => {
  // Restore direct project links after the application lays out the Work grid.
  const { workReturn, ...state } = history.state || {};
  for (const slug of ['ui-icons', 'search-results-consistency']) {
    const card = document.querySelector(`#grid a[href="/projects/${slug}/index.html"]`);
    if (!card) continue;
    card.addEventListener('click', event => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      history.replaceState({ ...history.state, workReturn: { y: scrollY, width: innerWidth } }, '', '#' + slug);
    });
    if (location.hash !== '#' + slug) continue;
    if (workReturn) history.replaceState(state, '');

    // The About animation transforms the gallery. Layout offsets stay stable.
    let top = 0;
    for (let node = card; node; node = node.offsetParent) top += node.offsetTop;
    const centered = top + (card.offsetHeight - innerHeight) / 2;
    const y = workReturn?.width === innerWidth && workReturn.y > 0 ? workReturn.y : centered;
    window.scrollTo({ top: y, behavior: 'instant' });
    card.focus({ preventScroll: true });
  }
});
