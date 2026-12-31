// Finds a face in the camera picture, entirely in the browser: no frame ever leaves
// the device until the person presses "Send". The models (270 KB) is served from
// /models on this site, and the library is only downloaded when the camera opens.
let loading = null

function realGraphics() {
  try {
    const gl = document.createElement('canvas').getContext('webgl')
    if (!gl) return false
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    const name = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '')
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return !/swiftshader|llvmpipe|software|basic render/i.test(name)
  } catch {
    return false
  }
}

export function loadFaceDetector() {
  loading ??= (async () => {
    const faceapi = await import('@vladmandic/face-api')
    const { tf } = faceapi
    tf.setWasmPaths?.('/models/')
    // The graphics chip is fastest on most phones. Without a real one (old laptops, some
    // cheap phones) the processor is much faster: use it there, or when a test run is slow.
    const use = async (name) => (await tf.setBackend(name).catch(() => false)) && (await tf.ready(), true)
    const start = [realGraphics() && 'webgl', 'wasm', 'cpu'].filter(Boolean)
    for (const name of start) if (await use(name)) break
    await faceapi.nets.tinyFaceDetector.loadFromUri('/models')
    await faceapi.nets.faceLandmark68TinyNet.loadFromUri('/models')
    const options = new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.5 })
    if (tf.getBackend() === 'webgl') {
      const blank = Object.assign(document.createElement('canvas'), { width: 224, height: 224 })
      blank.getContext('2d').fillRect(0, 0, 224, 224)
      await faceapi.detectSingleFace(blank, options) // the first run also prepares the chip
      const t = performance.now()
      await faceapi.detectSingleFace(blank, options)
      if (performance.now() - t > 250 && !(await use('wasm'))) await use('webgl')
    }
    // Returns { x, y, width, height } as fractions of the picture, or null. With `turned`,
    // also where the nose sits between the two sides of the jaw: 0.5 is straight on,
    // more than that is a head turned to the person's own left.
    return async (video, { turned = false } = {}) => {
      const r = turned ? await faceapi.detectSingleFace(video, options).withFaceLandmarks(true) : await faceapi.detectSingleFace(video, options)
      if (!r) return null
      const found = r.detection ?? r
      const p = r.landmarks?.positions
      const { x, y, width, height } = found.box
      const w = video.videoWidth || video.width
      const h = video.videoHeight || video.height
      return { x: x / w, y: y / h, width: width / w, height: height / h, score: found.score, turn: p ? (p[30].x - p[0].x) / (p[16].x - p[0].x) : null }
    }
  })().catch((e) => {
    loading = null
    throw e
  })
  return loading
}
