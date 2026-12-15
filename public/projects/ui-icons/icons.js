/* global uiIconGroups, standaloneSVG */
(() => {
  const $ = selector => document.querySelector(selector)
  const catalog = $('#catalog')
  const search = $('#query')
  const index = $('#categories')
  const preview = $('#inspector')
  const copyButton = $('#copy-code')
  const saveLink = $('#save-svg')
  const sourceField = $('#manual-copy')
  const toolbar = $('.toolbar')
  const params = new URLSearchParams(location.search)
  const normalize = text => text.toLowerCase().replace(/[^\p{L}\d]+/gu, ' ').trim()
  const measureColumns = () => Number(getComputedStyle(document.documentElement).getPropertyValue('--columns'))
  const icons = new Map()
  let columnCount = measureColumns()
  let compact = params.get('view') !== 'list'
  let selected
  let copyTimer
  let downloadUrl

  function element(tag, className, text) {
    const el = document.createElement(tag)
    if (className) el.className = className
    if (text) el.textContent = text
    return el
  }

  function glyph(icon, lazy) {
    const frame = element('span', icon.offset ? 'glyph cursor' : 'glyph')
    frame.dataset.icon = icon.id
    if (icon.rotate) frame.style.rotate = icon.rotate + 'deg'
    const image = new Image()
    if (icon.offset) {
      image.style.left = icon.offset[0] + 'px'
      image.style.top = icon.offset[1] + 'px'
    }
    image.alt = ''
    image.decoding = 'async'
    if (lazy) image.loading = 'lazy'
    image.src = 'icons/' + (icon.asset || icon.id) + '.svg'
    frame.append(image)
    return frame
  }

  function makeGroup(group) {
    const section = element('section', group.line === 26 ? 'category tall' : 'category')
    const title = element('h2', '', group.title)
    const collection = element('div', 'collection')
    const slug = normalize(group.title).replaceAll(' ', '-')
    section.classList.add(slug)
    section.dataset.nodeId = '101:' + group.id
    title.id = slug + '-title'
    title.tabIndex = -1
    section.setAttribute('aria-labelledby', title.id)
    section.append(title, collection)
    catalog.append(section)

    const jump = element('a')
    jump.href = '#' + slug
    jump.append(glyph(group.icons[0]), element('span', '', group.title), element('small', '', String(group.icons.length)))
    $('#jump').append(jump)
    jump.addEventListener('click', event => {
      event.preventDefault()
      index.close()
      if (search.value) {
        search.value = ''
        render()
      }
      updateAddress(slug)
      title.focus({ preventScroll: true })
      title.scrollIntoView({ block: 'start' })
    })

    const entries = group.icons.map(icon => {
      const button = element('button', 'entry')
      button.dataset.nodeId = '101:' + icon.id
      button.setAttribute('aria-label', icon.name)
      button.setAttribute('aria-haspopup', 'dialog')
      button.append(glyph(icon, true), element('span', 'name', icon.name))
      const keywords = normalize([icon.name, icon.alias, group.title].join(' '))
      const entry = { icon, button, group, keywords, section, slug }
      icons.set(icon.id, entry)
      button.addEventListener('click', () => {
        if (location.protocol !== 'file:') history.pushState({ preview: true }, '', '#icon-' + icon.id)
        inspect(entry)
      })
      return entry
    })
    return { group, entries, collection, section, jump, title, slug }
  }

  const groups = uiIconGroups.map(makeGroup)
  $('#jump').style.gridTemplateRows = 'repeat(' + Math.ceil(groups.length / 2) + ', auto)'

  // Reflow by column so the reading and keyboard orders stay the same as in Figma.
  // Reuse each image/button when changing the layout or narrowing the results.
  function render() {
    const query = normalize(search.value)
    const terms = query.split(' ')
    const fullLayout = !compact && columnCount === 5 && !query
    document.body.classList.toggle('compact', compact)
    document.body.classList.toggle('searching', !!query)
    $('#grid').setAttribute('aria-pressed', String(compact))
    $('#list').setAttribute('aria-pressed', String(!compact))
    $('#clear').hidden = !search.value
    let count = 0
    for (const { section, collection, entries, group } of groups) {
      const matches = query ? entries.filter(entry => terms.every(term => entry.keywords.includes(term))) : entries
      section.hidden = !matches.length
      count += matches.length
      if (!matches.length) continue
      const columns = compact ? 1 : Math.min(matches.length, columnCount)
      const sizes = fullLayout ? group.columns : Array.from({ length: columns }, (_, i) =>
        Math.floor(matches.length / columns) + Number(i < matches.length % columns))
      collection.style.setProperty('--tracks', fullLayout && group.widths ? group.widths.map(w => w + 'px').join(' ') : '')
      let offset = 0
      collection.replaceChildren(...sizes.map(size => {
        const stack = element('div', 'stack')
        for (const { button, icon } of matches.slice(offset, offset + size)) {
          if (compact) button.title = icon.name
          else button.removeAttribute('title')
          stack.append(button)
        }
        offset += size
        return stack
      }))
    }
    $('#status').textContent = query ? count + (count === 1 ? ' icon' : ' icons') : ''
    $('.empty').hidden = count > 0
  }

  function updateAddress(hash = '') {
    if (location.protocol === 'file:') return
    const url = new URL(location.href)
    url.hash = hash
    if (search.value.trim()) url.searchParams.set('q', search.value.trim())
    else url.searchParams.delete('q')
    if (compact) url.searchParams.delete('view')
    else url.searchParams.set('view', 'list')
    history.replaceState(null, '', url)
  }

  function currentGroup() {
    const cutoff = toolbar.getBoundingClientRect().bottom + 48
    return groups.find(item => !item.section.hidden && item.section.getBoundingClientRect().bottom > cutoff)
  }

  function changeView(grid) {
    if (compact === grid) return
    // Preserve the page edges and visible heading, then fall back to the
    // first icon in view for a reader partway through a long category.
    const atTop = scrollY <= $('.byline').offsetHeight
    const atEnd = !atTop && scrollY + innerHeight >= document.documentElement.scrollHeight - 1
    const active = !atTop && !atEnd && currentGroup()
    const top = toolbar.getBoundingClientRect().bottom
    const anchor = active ? [active.title, ...active.collection.querySelectorAll('button')]
      .find(node => node.getBoundingClientRect().top >= top) : null
    const before = anchor?.getBoundingClientRect().top
    compact = grid
    render()
    updateAddress(location.hash)
    if (atEnd) window.scrollTo(0, document.documentElement.scrollHeight)
    // When the grid is shorter than the old scroll distance the browser
    // clamps that distance. Scroll to the new absolute page coordinate.
    else if (anchor && before < innerHeight) window.scrollTo(0, anchor.offsetTop - before)
  }

  function filter() {
    render()
    updateAddress()
    window.scrollTo(0, Math.min(window.scrollY, $('.byline').offsetHeight))
  }

  function clear() {
    search.value = ''
    filter()
    search.focus({ preventScroll: true })
  }

  function resetCopy() {
    clearTimeout(copyTimer)
    copyButton.textContent = 'Copy code'
    sourceField.hidden = true
    $('#copied').textContent = ''
  }

  function releaseDownload() {
    if (downloadUrl) URL.revokeObjectURL(downloadUrl)
    downloadUrl = null
  }

  // Prepare the text when the preview opens so copying can run directly in
  // the click event, including browsers that require a live user gesture.
  async function prepareSource(entry, size) {
    releaseDownload()
    resetCopy()
    sourceField.value = ''
    copyButton.disabled = true
    const image = $('#specimen img')
    saveLink.download = entry.icon.name + '.svg'
    saveLink.href = image.src
    try {
      const response = await fetch(image.src)
      if (!response.ok) throw new Error('SVG unavailable')
      const original = await response.text()
      if (selected !== entry || !preview.open) return
      const code = standaloneSVG(original, entry.icon, size)
      sourceField.value = code
      if (code !== original) {
        downloadUrl = URL.createObjectURL(new Blob([code], { type: 'image/svg+xml' }))
        saveLink.href = downloadUrl
      }
      copyButton.disabled = false
    } catch {
      if (selected !== entry || !preview.open) return
      copyButton.textContent = 'Retry'
      copyButton.disabled = false
      $('#copied').textContent = 'Could not load SVG code. Try again.'
    }
  }

  function inspect(entry) {
    selected = entry
    const { group, icon } = entry
    const size = group.id === 5432 ? 20 : 24
    const specimen = $('#specimen')
    specimen.style.setProperty('--slot', size + 'px')
    specimen.style.width = specimen.style.height = size * 6 + 'px'
    specimen.replaceChildren(glyph(icon, false))
    $('#meta').textContent = group.title + '  ·  ' + size + ' × ' + size + ' px'
    $('#icon-title').textContent = icon.name
    preview.showModal()
    prepareSource(entry, size)
  }

  async function copyCode() {
    const entry = selected
    if (!sourceField.value) {
      prepareSource(entry, entry.group.id === 5432 ? 20 : 24)
      return
    }
    resetCopy()
    try {
      await navigator.clipboard.writeText(sourceField.value)
      if (selected !== entry || !preview.open) return
      copyButton.textContent = 'Copied'
      $('#copied').textContent = 'SVG code copied to clipboard'
      copyTimer = setTimeout(resetCopy, 1800)
    } catch {
      if (selected !== entry || !preview.open) return
      sourceField.hidden = false
      sourceField.focus()
      sourceField.select()
      $('#copied').textContent = 'SVG code selected. Copy the selected text.'
    }
  }

  function restoreAddress(initial = false) {
    const hash = location.hash.slice(1)
    const entry = icons.get(Number(hash.match(/^icon-(\d+)$/)?.[1]))
    if (entry) {
      if (!entry.button.isConnected || entry.section.hidden) {
        search.value = ''
        render()
      }
      entry.button.scrollIntoView({ block: 'center' })
      inspect(entry)
    } else if (preview.open) {
      preview.close()
    } else if (initial && hash) {
      groups.find(item => item.slug === hash)?.title.scrollIntoView()
    }
  }

  for (const dialog of [index, preview]) {
    dialog.querySelector('.dismiss').addEventListener('click', () => dialog.close())
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return
      const box = dialog.getBoundingClientRect()
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close()
    })
  }
  preview.addEventListener('close', () => {
    releaseDownload()
    if (history.state?.preview && location.hash.startsWith('#icon-')) history.back()
    else if (location.hash.startsWith('#icon-')) updateAddress(selected.slug)
    selected?.button.focus({ preventScroll: true })
  })
  $('#guides').addEventListener('click', () => {
    $('#guides').setAttribute('aria-pressed', String($('.stage').classList.toggle('guided')))
  })
  copyButton.addEventListener('click', copyCode)
  $('#browse').addEventListener('click', () => {
    const current = currentGroup()
    for (const item of groups) {
      if (current === item) item.jump.setAttribute('aria-current', 'location')
      else item.jump.removeAttribute('aria-current')
    }
    index.showModal()
    index.scrollTop = 0
  })
  $('#list').addEventListener('click', () => changeView(false))
  $('#grid').addEventListener('click', () => changeView(true))
  search.addEventListener('input', filter)
  $('#clear').addEventListener('click', clear)
  $('#reset').addEventListener('click', clear)
  $('#top').addEventListener('click', () => {
    updateAddress()
    window.scrollTo(0, 0)
    $('#back-to-work').focus({ preventScroll: true })
  })
  document.addEventListener('keydown', event => {
    if (index.open || preview.open || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return
    if (event.key === '/' && event.target !== search) {
      event.preventDefault()
      search.focus({ preventScroll: true })
    } else if (event.target === search && event.key === 'Escape') {
      event.preventDefault()
      if (search.value) clear()
      else search.blur()
    }
  })
  window.addEventListener('resize', () => {
    const next = measureColumns()
    if (columnCount === next) return
    columnCount = next
    if (!compact) render()
  })
  // Only the initial deep link should scroll to a heading. Back from a preview
  // must preserve the reader's exact position, even mid-way through a category.
  window.addEventListener('popstate', () => restoreAddress())
  search.value = params.get('q') || ''
  render()
  restoreAddress(true)
})()
