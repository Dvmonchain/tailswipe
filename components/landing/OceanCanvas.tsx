"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/*
 * A sunset ocean, rendered live with a small WebGL fragment shader (no
 * libraries). Original shader: each pixel below the horizon intersects a flat
 * sea plane, then a sum of sharp-crested directional waves gives the surface
 * normal. The colour mixes the deep-water body with the reflected sky (Fresnel),
 * adds sun glitter and fades into the horizon haze.
 *
 * Cheap by design: no ray marching, capped pixel ratio, renders only while
 * on screen and the tab is visible, and one still frame for reduced motion.
 */

const VERT = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uHorizon; // horizon height from the bottom, 0..1

const float CAM_H = 1.5;
const float FOCAL = 2.1;

vec3 sunDir() { return normalize(vec3(0.0, 0.034, 1.0)); }

vec3 sky(vec3 rd) {
  float y = max(rd.y, 0.0);
  vec3 top = vec3(0.031, 0.031, 0.043);
  vec3 haze = vec3(0.19, 0.14, 0.24);
  vec3 col = mix(haze, top, pow(smoothstep(0.0, 0.22, y), 0.6));
  float s = max(dot(rd, sunDir()), 0.0);
  // Low band of warm light along the horizon, strongest under the sun.
  col += vec3(0.55, 0.28, 0.16) * pow(s, 60.0) * exp(-y * 18.0) * 0.8;
  col += vec3(1.0, 0.62, 0.32) * pow(s, 420.0) * 0.8;
  col += vec3(1.0, 0.86, 0.62) * pow(s, 2200.0) * 5.0;
  return col;
}

// Height (x) and gradient (yz) of the sea surface.
vec3 sea(vec2 p, float t) {
  float h = 0.0;
  vec2 g = vec2(0.0);
  float amp = 0.7;
  float freq = 0.085;
  float speed = 1.1;
  float ang = 1.35;
  for (int i = 0; i < 16; i++) {
    vec2 d = vec2(cos(ang), sin(ang));
    float x = dot(d, p) * freq + t * speed;
    float e = exp(sin(x) - 1.0);        // sharp crests, wide troughs
    h += amp * e;
    g += amp * e * cos(x) * freq * d;
    amp *= 0.80;
    freq *= 1.33;
    speed *= 1.09;
    ang += 2.39996;                      // golden angle spreads the directions
  }
  return vec3(h, g);
}

void main() {
  vec2 uv = (gl_FragCoord.xy - vec2(0.5 * uRes.x, uHorizon * uRes.y)) / uRes.y;
  vec3 rd = normalize(vec3(uv.x, uv.y, FOCAL));
  vec3 col;

  if (rd.y >= 0.0) {
    col = sky(rd);
  } else {
    float dist = CAM_H / -rd.y;
    vec3 p = vec3(0.0, CAM_H, 0.0) + rd * dist;
    // The camera glides forward over the water.
    vec2 q = p.xz + vec2(uTime * 0.35, uTime * 2.4);
    vec3 w = sea(q, uTime * 0.9);
    float detail = exp(-dist * 0.012);   // calm the far water (no shimmer)
    vec3 n = normalize(vec3(-w.y * detail, 1.0, -w.z * detail));

    vec3 r = reflect(rd, n);
    r.y = abs(r.y);
    float fres = 0.03 + 0.97 * pow(1.0 - max(dot(n, -rd), 0.0), 5.0);

    vec3 deep = vec3(0.022, 0.045, 0.125);
    vec3 body = deep + vec3(0.05, 0.08, 0.20) * clamp(w.x * 0.55, 0.0, 1.0) * detail;
    // Scattered light under the crests near the sun line.
    float sunSide = pow(max(dot(normalize(vec3(rd.x, 0.0, rd.z)), sunDir()), 0.0), 40.0);
    body += vec3(0.35, 0.20, 0.12) * sunSide * clamp(w.x - 0.4, 0.0, 1.0) * 0.4;

    // Reflections pick up a deep-blue zenith so wave faces read as glossy navy.
    vec3 refl = sky(r) + vec3(0.08, 0.14, 0.34) * smoothstep(0.02, 0.6, r.y);
    col = mix(body, refl, fres);

    // Sun glitter on wave faces.
    float spec = pow(max(dot(r, sunDir()), 0.0), 420.0);
    col += vec3(1.0, 0.80, 0.55) * spec * 3.2;

    // Horizon haze.
    float fog = 1.0 - exp(-dist * 0.008);
    col = mix(col, sky(normalize(vec3(rd.x, 0.0, rd.z))), fog);
  }

  // Filmic-ish tone map and a soft vignette.
  col = col / (1.0 + col);
  col = pow(col, vec3(0.80));
  vec2 v = gl_FragCoord.xy / uRes;
  col *= 0.75 + 0.25 * smoothstep(0.0, 0.35, v.x) * smoothstep(1.0, 0.65, v.x);
  gl_FragColor = vec4(col, 1.0);
}
`;

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

export function OceanCanvas({ horizon = 0.55, className }: { horizon?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let gl: WebGLRenderingContext | null = null;
    let raf = 0;
    let visible = false;
    let started = false;
    let uRes: WebGLUniformLocation | null = null;
    let uTime: WebGLUniformLocation | null = null;
    const t0 = performance.now();

    const setup = () => {
      gl = canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
      if (!gl) return false;
      const vs = compile(gl, gl.VERTEX_SHADER, VERT);
      const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
      const prog = gl.createProgram();
      if (!vs || !fs || !prog) return false;
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
      gl.useProgram(prog);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, "aPos");
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      uRes = gl.getUniformLocation(prog, "uRes");
      uTime = gl.getUniformLocation(prog, "uTime");
      gl.uniform1f(gl.getUniformLocation(prog, "uHorizon"), horizon);
      return true;
    };

    const resize = () => {
      if (!gl) return;
      const scale = Math.min(window.devicePixelRatio || 1, 1.5) * 0.85;
      const w = Math.max(1, Math.round(canvas.clientWidth * scale));
      const h = Math.max(1, Math.round(canvas.clientHeight * scale));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
      gl.uniform2f(uRes, w, h);
    };

    const draw = (time: number) => {
      if (!gl) return;
      resize();
      gl.uniform1f(uTime, time);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const loop = () => {
      draw((performance.now() - t0) / 1000 + 8);
      if (visible && !document.hidden) raf = requestAnimationFrame(loop);
    };

    const start = () => {
      if (!started) {
        started = true;
        if (!setup()) return; // CSS fallback stays visible
        setReady(true);
      }
      if (!gl) return;
      cancelAnimationFrame(raf);
      if (reduced) draw(14);
      else raf = requestAnimationFrame(loop);
    };

    const io = new IntersectionObserver(
      ([e]) => {
        visible = Boolean(e?.isIntersecting);
        if (visible) start();
        else cancelAnimationFrame(raf);
      },
      { rootMargin: "200px" },
    );
    io.observe(canvas);
    const onVis = () => {
      if (!document.hidden && visible) start();
    };
    document.addEventListener("visibilitychange", onVis);
    const ro = new ResizeObserver(() => {
      if (reduced && gl) draw(14);
    });
    ro.observe(canvas);

    return () => {
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      cancelAnimationFrame(raf);
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, [horizon]);

  return (
    <div className={cn("absolute inset-0", className)} aria-hidden>
      {/* Fallback (no WebGL) and the first moment before the shader paints */}
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(28% 22% at 50% ${100 - horizon * 100}%, rgba(255,200,130,0.55), transparent 70%),
            linear-gradient(180deg, #08080b 0%, #120f17 ${(1 - horizon) * 55}%, #4a3650 ${(1 - horizon) * 100}%, #1a2448 ${(1 - horizon) * 100 + 4}%, #060b1c 100%)`,
        }}
      />
      <canvas
        ref={ref}
        className={cn(
          "absolute inset-0 size-full transition-opacity duration-1000",
          ready ? "opacity-100" : "opacity-0",
        )}
      />
    </div>
  );
}
