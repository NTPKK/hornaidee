// Edit Profile only. The editor returns the cropped image after confirmation.
(function (root) {
  'use strict'
  const app = root.Hornaidee ||= {}

  app.cropAvatar = async function cropAvatar(file) {
    const dialog = document.getElementById('avatar-crop')
    const canvas = dialog.querySelector('canvas')
    const context = canvas.getContext('2d')
    if (!context) throw new Error('เปิดเครื่องมือครอปรูปไม่สำเร็จ')
    const zoom = dialog.querySelector('input[type="range"]')
    const zoomValue = dialog.querySelector('output')
    const image = new Image()
    const url = URL.createObjectURL(file)
    const listeners = new AbortController()
    const options = { signal: listeners.signal }
    let drag = null

    try {
      image.src = url
      try { await image.decode() } catch { throw new Error('เปิดรูปนี้ไม่สำเร็จ กรุณาเลือกไฟล์ใหม่') }
      const width = image.naturalWidth
      const height = image.naturalHeight
      if (!width || !height) throw new Error('เปิดรูปนี้ไม่สำเร็จ กรุณาเลือกไฟล์ใหม่')
      const shortSide = Math.min(width, height)
      const cropSize = () => shortSide * 100 / Number(zoom.value)
      let x = width / 2
      let y = height / 2
      zoom.value = zoom.defaultValue

      function draw() {
        const side = cropSize()
        const half = side / 2
        x = Math.min(width - half, Math.max(half, x))
        y = Math.min(height - half, Math.max(half, y))
        context.clearRect(0, 0, canvas.width, canvas.height)
        context.drawImage(image, x - half, y - half, side, side, 0, 0, canvas.width, canvas.height)
        zoomValue.textContent = zoom.value + '%'
        zoom.setAttribute('aria-valuetext', zoomValue.textContent)
      }
      function moveImage(dx, dy) {
        x -= dx
        y -= dy
        draw()
      }

      zoom.addEventListener('input', draw, options)
      canvas.addEventListener('pointerdown', event => {
        if (!event.isPrimary || event.button !== 0) return
        canvas.focus({ preventScroll: true })
        canvas.setPointerCapture(event.pointerId)
        drag = { id: event.pointerId, x: event.clientX, y: event.clientY }
        canvas.dataset.dragging = ''
      }, options)
      canvas.addEventListener('pointermove', event => {
        if (drag?.id !== event.pointerId) return
        const scale = cropSize() / canvas.clientWidth
        moveImage((event.clientX - drag.x) * scale, (event.clientY - drag.y) * scale)
        drag.x = event.clientX
        drag.y = event.clientY
      }, options)
      canvas.addEventListener('lostpointercapture', () => {
        drag = null
        delete canvas.dataset.dragging
      }, options)
      canvas.addEventListener('keydown', event => {
        const direction = {
          ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
        }[event.key]
        if (!direction) return
        event.preventDefault()
        const step = cropSize() / 40
        moveImage(direction[0] * step, direction[1] * step)
      }, options)

      draw()
      dialog.returnValue = ''
      dialog.showModal()
      await new Promise(resolve => dialog.addEventListener('close', resolve, { once: true }))
      if (dialog.returnValue !== 'apply') return null
      const blob = await new Promise(resolve => canvas.toBlob(resolve, file.type, 0.9))
      if (!blob) throw new Error('บันทึกรูปที่ครอปไม่สำเร็จ กรุณาลองใหม่')
      return blob
    } finally {
      listeners.abort()
      if (drag && canvas.hasPointerCapture(drag.id)) canvas.releasePointerCapture(drag.id)
      delete canvas.dataset.dragging
      context.clearRect(0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(url)
    }
  }
})(globalThis)
