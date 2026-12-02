import { useEffect, useRef, useState } from 'react'

/**
 * Real-time WebGL volumetric light rays shader reproducing Figma node 7:42
 * (effect_1b4d04m: speed=0.19, lightSource={x:50, y:-30, radius:80, angle:90},
 * intensity=0.34, threshold=1, beamSoftness=0.42, color1=#ACACAC, color2=#3F3F3F,
 * colorBlend=0.06, spread=1, glow=1, density=0.75).
 *
 * The light source stays anchored at (50%, -30%) and never shifts position.
 * Hovering and moving the pointer refracts passing beams like liquid glass,
 * ignites crisp specular caustic filaments, leaves a luminous kinetic trail
 * wake through the volumetric haze, and adds subtle prismatic dispersion.
 */

const VERTEX_SHADER = `
  attribute vec2 a_position;
  varying vec2 v_uv;
  void main() {
    v_uv = a_position * 0.5 + 0.5;
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`

const FRAGMENT_SHADER = `
  precision highp float;

  varying vec2 v_uv;

  uniform vec2 u_resolution;
  uniform float u_time;
  uniform float u_intensityScale;
  uniform vec2 u_pointer;
  uniform vec2 u_pointerVel;
  uniform float u_pointerSpeed;
  uniform float u_pointerActive;
  uniform vec4 u_trail0; // xy = pos, z = energy, w = unused
  uniform vec4 u_trail1;
  uniform vec4 u_trail2;
  uniform vec4 u_trail3;
  uniform vec4 u_trail4;

  float hash(float n) {
    return fract(sin(n) * 43758.5453123);
  }

  float noise1D(float x) {
    float i = floor(x);
    float f = fract(x);
    float u = f * f * (3.0 - 2.0 * f);
    return mix(hash(i), hash(i + 1.0), u);
  }

  float dither(vec2 coord) {
    return fract(52.9829189 * fract(dot(coord, vec2(0.06711056, 0.00583715))));
  }

  float rayBand(float angle, float freq, float phase, float sharpness) {
    float wave = 0.5 + 0.5 * cos(angle * freq + phase);
    return pow(wave, sharpness);
  }

  float sampleBeams(float angle, float t, float phaseOffset) {
    float central = exp(-pow(angle * 4.8, 2.0));

    float primary =
      0.56 * rayBand(angle, 13.5, sin(t * 0.75) * 0.35 + phaseOffset, 3.2) +
      0.34 * rayBand(angle, 21.0, -t * 0.65 + 1.1 - phaseOffset * 0.72, 4.0) +
      0.22 * rayBand(angle, 8.5, t * 0.42 - 0.6 + phaseOffset * 0.48, 2.4);

    float fine =
      noise1D(angle * 9.0 + t * 1.1 + phaseOffset * 0.85) * 0.55 +
      noise1D(angle * 16.0 - t * 0.85 - phaseOffset * 0.65) * 0.45;

    float rays = mix(primary, primary * (0.72 + 0.56 * fine), 0.32);
    return max(rays, central * (0.88 + 0.12 * sin(t * 0.9)));
  }

  float trailContribution(vec2 uv, float aspect, vec4 pt, float spread) {
    vec2 d = uv - pt.xy;
    d.x *= aspect;
    return exp(-dot(d, d) * spread) * pt.z;
  }

  void main() {
    vec2 uv = vec2(v_uv.x, 1.0 - v_uv.y);
    float aspect = u_resolution.x / max(u_resolution.y, 1.0);

    // Anchored Figma lightSource: x=50%, y=-30% (never shifts)
    vec2 origin = vec2(0.5, -0.30);
    vec2 delta = uv - origin;
    delta.x *= aspect * 0.72;

    float dist = length(delta);
    float baseAngle = atan(delta.x, max(delta.y, 0.0001));

    // Pointer relative to anchored origin
    vec2 pDelta = u_pointer - origin;
    pDelta.x *= aspect * 0.72;
    float pointerAngle = atan(pDelta.x, max(pDelta.y, 0.0001));
    float pointerDistFromOrigin = length(pDelta);

    // Aspect-corrected vector from pointer to fragment
    vec2 toPointer = uv - u_pointer;
    toPointer.x *= aspect;
    float pointerDist = length(toPointer);

    // 1. Optical liquid-glass refraction around the pointer
    // Rays bend gently around the cursor as if passing through a clear lens
    float angleDiff = baseAngle - pointerAngle;
    float lensField = exp(-pow(pointerDist * 3.1, 2.0)) * u_pointerActive;
    float downstreamMask = smoothstep(pointerDistFromOrigin - 0.18, pointerDistFromOrigin + 0.22, dist);

    // Parting refraction (stronger right around cursor & slightly downstream along the beam)
    float refractStrength = (0.13 + 0.16 * u_pointerSpeed) * (lensField + 0.35 * downstreamMask * exp(-pow(angleDiff * 5.2, 2.0)) * u_pointerActive);
    float refractedAngle = baseAngle - angleDiff * refractStrength;

    // 2. Kinetic trail wake along the cursor's recent path
    float wake =
      trailContribution(uv, aspect, u_trail0, 14.0) * 1.0 +
      trailContribution(uv, aspect, u_trail1, 11.5) * 0.82 +
      trailContribution(uv, aspect, u_trail2, 9.5) * 0.65 +
      trailContribution(uv, aspect, u_trail3, 8.0) * 0.48 +
      trailContribution(uv, aspect, u_trail4, 6.5) * 0.32;
    wake *= u_pointerActive;

    // Swirling phase ripple driven by velocity & wake
    float velSwirl = dot(toPointer, u_pointerVel) * 4.5 * lensField;
    float phaseOffset = (u_pointerVel.x * 2.6 * lensField) + velSwirl + wake * 0.9;

    // Figma speed = 0.19
    float t = u_time * 0.19;

    // 3. Subtle chromatic dispersion on refracted beam edges (echoing Liquid Glass header)
    float dispersion = (0.007 + 0.011 * u_pointerSpeed) * (lensField + wake * 0.65);
    float beamR = sampleBeams(refractedAngle + dispersion, t, phaseOffset);
    float beamG = sampleBeams(refractedAngle, t, phaseOffset);
    float beamB = sampleBeams(refractedAngle - dispersion, t, phaseOffset);
    vec3 beamRGB = vec3(beamR, beamG, beamB);

    // 4. Focused beam corridor amplification + specular caustic rim
    float beamCorridor = exp(-pow(angleDiff * 4.6, 2.0)) * u_pointerActive;
    // Specular caustic ring right at the refracted boundary around the pointer
    float causticRing = exp(-pow((pointerDist - 0.11) * 14.0, 2.0)) * (0.28 + 0.55 * u_pointerSpeed) * u_pointerActive;
    // Fine shimmering caustic filaments aligned with the rays
    float causticFilaments =
      pow(0.5 + 0.5 * sin(refractedAngle * 42.0 - u_time * 2.4 + wake * 3.0), 6.0) *
      (beamCorridor * 0.35 + wake * 0.75);

    // Amplify aligned beam corridor & wake, with gentle chiaroscuro contrast outside
    float focusBoost = 1.0 + beamCorridor * (0.24 + 0.42 * lensField) + wake * 0.52;
    beamRGB *= focusBoost;

    // Angular envelope (spread = 1.0)
    float angularEnvelope = exp(-pow(baseAngle * 0.78, 2.0));

    // Radial attenuation: incandescent near top, tapering smoothly into #000000 abyss
    float verticalFade = pow(clamp(1.0 - uv.y * 1.04, 0.0, 1.0), 1.55);
    float radialFalloff = exp(-dist * 1.48) * 1.65;

    // Top halo glow (glow = 1.0, radius = 80)
    float topGlow = exp(-pow(delta.x * 1.65, 2.0) - pow(max(uv.y, 0.0) * 3.1, 2.0)) * 0.72;

    // Combine base energy per channel with caustics & wake scatter
    vec3 energyRGB = (beamRGB * angularEnvelope * radialFalloff + vec3(topGlow)) * verticalFade;

    float scatterEnergy = (
      causticRing * 0.45 +
      causticFilaments * 0.32 +
      wake * 0.22 * (0.35 + 0.65 * beamG)
    ) * (0.35 + 0.65 * verticalFade);

    energyRGB += vec3(scatterEnergy * 0.98, scatterEnergy, scatterEnergy * 1.04);

    float avgEnergy = (energyRGB.r + energyRGB.g + energyRGB.b) / 3.0;
    float hotspot = smoothstep(0.52, 1.25, avgEnergy) * exp(-uv.y * 3.4);

    // Figma color1 = #ACACAC, color2 = #3F3F3F, colorBlend = 0.06
    vec3 color1 = vec3(0.6745, 0.6745, 0.6745);
    vec3 color2 = vec3(0.2471, 0.2471, 0.2471);

    float blendFactor = clamp(avgEnergy * 1.15 - 0.06, 0.0, 1.0);
    vec3 rayTint = mix(color2, color1, blendFactor);

    vec3 finalColor = rayTint * energyRGB * 1.42 + vec3(1.0) * hotspot * 0.95;

    // Subtle atmospheric vignette toward bottom corners
    float vignette = 1.0 - smoothstep(0.65, 1.25, length((uv - vec2(0.5, 0.25)) * vec2(1.0, 1.15)));
    finalColor *= mix(0.72, 1.0, vignette);

    finalColor *= u_intensityScale;

    // Soft tone mapping
    finalColor = finalColor / (1.0 + finalColor * 0.18);
    finalColor = pow(clamp(finalColor, 0.0, 1.0), vec3(0.96));

    // Banding-free dithering
    finalColor += (dither(gl_FragCoord.xy) - 0.5) / 255.0;

    gl_FragColor = vec4(clamp(finalColor, 0.0, 1.0), 1.0);
  }
`

function createShader(gl, type, source) {
  const shader = gl.createShader(type)
  if (!shader) return null
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader)
    return null
  }
  return shader
}

export default function LightRaysCanvas({ intensityScale = 1, className = '' }) {
  const canvasRef = useRef(null)
  const intensityRef = useRef(intensityScale)
  const [webglReady, setWebglReady] = useState(false)

  useEffect(() => {
    intensityRef.current = intensityScale
  }, [intensityScale])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
    })

    if (!gl) return undefined

    const vs = createShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER)
    const fs = createShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER)
    if (!vs || !fs) return undefined

    const program = gl.createProgram()
    if (!program) return undefined
    gl.attachShader(program, vs)
    gl.attachShader(program, fs)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program)
      return undefined
    }

    const positionLocation = gl.getAttribLocation(program, 'a_position')
    const resolutionLocation = gl.getUniformLocation(program, 'u_resolution')
    const timeLocation = gl.getUniformLocation(program, 'u_time')
    const intensityLocation = gl.getUniformLocation(program, 'u_intensityScale')
    const pointerLocation = gl.getUniformLocation(program, 'u_pointer')
    const pointerVelLocation = gl.getUniformLocation(program, 'u_pointerVel')
    const pointerSpeedLocation = gl.getUniformLocation(program, 'u_pointerSpeed')
    const pointerActiveLocation = gl.getUniformLocation(program, 'u_pointerActive')
    const trailLocations = [
      gl.getUniformLocation(program, 'u_trail0'),
      gl.getUniformLocation(program, 'u_trail1'),
      gl.getUniformLocation(program, 'u_trail2'),
      gl.getUniformLocation(program, 'u_trail3'),
      gl.getUniformLocation(program, 'u_trail4'),
    ]

    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW,
    )

    const pointerTarget = { x: 0.5, y: 0.35 }
    const pointerCurrent = { x: 0.5, y: 0.35 }
    const pointerVel = { x: 0, y: 0 }
    const trail = Array.from({ length: 5 }, () => ({ x: 0.5, y: 0.35, energy: 0 }))
    let pointerSpeed = 0
    let pointerActiveTarget = 0
    let pointerActive = 0
    let lastPointerTime = performance.now()
    let currentIntensity = intensityRef.current

    const handlePointerMove = (event) => {
      if (reducedMotion) return
      const now = performance.now()
      const dt = Math.max(8, now - lastPointerTime)
      lastPointerTime = now

      const nx = Math.min(1, Math.max(0, event.clientX / Math.max(window.innerWidth, 1)))
      const ny = Math.min(1, Math.max(0, event.clientY / Math.max(window.innerHeight, 1)))

      if (pointerActiveTarget === 0) {
        pointerCurrent.x = nx
        pointerCurrent.y = ny
        for (let i = 0; i < trail.length; i += 1) {
          trail[i].x = nx
          trail[i].y = ny
          trail[i].energy = 0
        }
      } else {
        const vx = ((nx - pointerTarget.x) / dt) * 16.67
        const vy = ((ny - pointerTarget.y) / dt) * 16.67
        pointerVel.x = Math.max(-1.4, Math.min(1.4, pointerVel.x * 0.55 + vx * 5.0))
        pointerVel.y = Math.max(-1.4, Math.min(1.4, pointerVel.y * 0.55 + vy * 5.0))
        const instantSpeed = Math.min(1.4, Math.hypot(vx, vy) * 22.0)
        pointerSpeed = Math.max(pointerSpeed, instantSpeed)
      }

      pointerTarget.x = nx
      pointerTarget.y = ny
      pointerActiveTarget = 1
    }

    const handlePointerLeave = () => {
      pointerActiveTarget = 0
    }

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const width = Math.max(1, Math.floor(canvas.clientWidth * dpr))
      const height = Math.max(1, Math.floor(canvas.clientHeight * dpr))
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
        gl.viewport(0, 0, width, height)
      }
    }

    resize()
    window.addEventListener('resize', resize)
    window.addEventListener('pointermove', handlePointerMove, { passive: true })
    document.addEventListener('pointerleave', handlePointerLeave)
    window.addEventListener('blur', handlePointerLeave)

    let rafId = 0
    const startTime = performance.now()
    let hasPainted = false

    const render = (now) => {
      resize()

      const elapsed = reducedMotion ? 1.8 : (now - startTime) * 0.001
      pointerCurrent.x += (pointerTarget.x - pointerCurrent.x) * 0.18
      pointerCurrent.y += (pointerTarget.y - pointerCurrent.y) * 0.18
      pointerActive += (pointerActiveTarget - pointerActive) * 0.08
      pointerVel.x *= 0.90
      pointerVel.y *= 0.90
      pointerSpeed *= 0.92
      currentIntensity += (intensityRef.current - currentIntensity) * 0.06

      // Update cascading kinetic trail nodes
      trail[0].x += (pointerCurrent.x - trail[0].x) * 0.35
      trail[0].y += (pointerCurrent.y - trail[0].y) * 0.35
      trail[0].energy = Math.max(trail[0].energy * 0.92, pointerSpeed * 0.9)

      for (let i = 1; i < trail.length; i += 1) {
        const lead = trail[i - 1]
        const node = trail[i]
        node.x += (lead.x - node.x) * 0.24
        node.y += (lead.y - node.y) * 0.24
        node.energy += (lead.energy * 0.88 - node.energy) * 0.22
      }

      gl.useProgram(program)
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
      gl.enableVertexAttribArray(positionLocation)
      gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0)

      gl.uniform2f(resolutionLocation, canvas.width, canvas.height)
      gl.uniform1f(timeLocation, elapsed)
      gl.uniform1f(intensityLocation, currentIntensity)
      gl.uniform2f(pointerLocation, pointerCurrent.x, pointerCurrent.y)
      gl.uniform2f(pointerVelLocation, pointerVel.x, pointerVel.y)
      gl.uniform1f(pointerSpeedLocation, pointerSpeed)
      gl.uniform1f(pointerActiveLocation, pointerActive)

      for (let i = 0; i < trail.length; i += 1) {
        gl.uniform4f(trailLocations[i], trail[i].x, trail[i].y, trail[i].energy, 0)
      }

      gl.drawArrays(gl.TRIANGLES, 0, 6)

      if (!hasPainted) {
        hasPainted = true
        setWebglReady(true)
      }

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(render)
      }
    }

    rafId = window.requestAnimationFrame(render)

    return () => {
      window.cancelAnimationFrame(rafId)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', handlePointerMove)
      document.removeEventListener('pointerleave', handlePointerLeave)
      window.removeEventListener('blur', handlePointerLeave)
      gl.deleteBuffer(buffer)
      gl.deleteProgram(program)
      gl.deleteShader(vs)
      gl.deleteShader(fs)
    }
  }, [])

  return (
    <div className={`rays-backdrop ${className}`.trim()} aria-hidden="true">
      {/* Exported Figma asset from node 7:42 serves as instant poster & reduced-motion/no-WebGL fallback */}
      <img
        className={`rays-backdrop__fallback${webglReady ? ' is-hidden' : ''}`}
        src="/assets/countdown-rays.png"
        alt=""
        style={{ opacity: webglReady ? 0 : intensityScale }}
      />
      <canvas
        ref={canvasRef}
        className={`rays-backdrop__canvas${webglReady ? ' is-ready' : ''}`}
      />
    </div>
  )
}
