/** one place to ask whether this browser can draw the room at all */

export function hasWebGL(): boolean {
  if (typeof document === 'undefined') return false
  try {
    const canvas = document.createElement('canvas')
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'))
  } catch {
    return false
  }
}

let softwareCache: boolean | null = null

/** true when WebGL is backed by a CPU renderer such as SwiftShader or llvmpipe */
export function isSoftwareRenderer(): boolean {
  if (softwareCache !== null) return softwareCache
  if (typeof document === 'undefined') return false
  try {
    const canvas = document.createElement('canvas')
    const gl = (canvas.getContext('webgl2') || canvas.getContext('webgl')) as WebGLRenderingContext | null
    if (!gl) return false
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    const name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || '')
    softwareCache = !name || /swiftshader|llvmpipe|software|basic render/i.test(name)
    return softwareCache
  } catch {
    return false
  }
}
