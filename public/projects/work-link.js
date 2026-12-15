// Return to the original gallery entry when arriving from Work. A shared
// project URL also works on its own via the link's regular hash destination.
for (const link of document.querySelectorAll('[data-back-to-work]')) {
  link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || !document.referrer) return
    const from = new URL(document.referrer)
    if (from.origin === location.origin && ['/', '/index.html'].includes(from.pathname) && history.length > 1) {
      event.preventDefault()
      history.back()
    }
  })
}
