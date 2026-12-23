export const quadVert = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

// fundo: íris infinita com veias (ruído fractal em coordenadas polares)
export const voidFrag = /* glsl */ `
uniform float uTime, uDive, uAspect;
varying vec2 vUv;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+1.0), f.x), f.y);
}
float fbm(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<5;i++){ v+=a*noise(p); p=p*2.03+7.1; a*=0.5; } return v; }
void main(){
  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
  float r = length(p) + 0.001;
  vec2 dir = p / r;
  float depth = log(r) * 2.0 - uTime * 0.08 - uDive * 9.0;
  float n = fbm(dir * 3.0 + depth + fbm(dir * 6.0 - depth));
  float veins = pow(1.0 - abs(n * 2.0 - 1.0), 9.0);
  vec3 col = mix(vec3(0.09,0.0,0.01), vec3(0.0,0.07,0.025), smoothstep(0.6,1.0,uDive));
  col = col * n * n + veins * vec3(0.16,0.004,0.01) * smoothstep(0.05,0.7,r);
  gl_FragColor = vec4(col, 1.0);
}`;

// pós: aberração cromática, distorção, granulado e pálpebras
export const postFrag = /* glsl */ `
uniform sampler2D uMap;
uniform float uTime, uOpen, uSpeed, uDive, uAspect;
varying vec2 vUv;
void main(){
  vec2 c = vUv - 0.5;
  vec2 uv = vUv + c * dot(c,c) * (uSpeed * 0.5);
  uv.x += sin(uv.y * 40.0 + uTime * 6.0) * 0.006 * uSpeed;
  vec2 off = c * (0.006 + uSpeed * 0.05);
  vec3 col = vec3(texture2D(uMap, uv + off).r, texture2D(uMap, uv).g, texture2D(uMap, uv - off).b);
  col *= smoothstep(0.85, 0.2, length(c));
  float lid = uOpen * 0.8 * (1.0 - c.x * c.x * 2.4);
  col *= smoothstep(lid, lid - 0.08, abs(c.y)) * step(0.001, uOpen);
  col *= 1.0 - smoothstep(0.96, 1.0, uDive) * 0.7;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy + fract(uTime)*91.0, vec2(12.9898,78.233))) * 43758.5453) - 0.5) * 0.07;
}`;
