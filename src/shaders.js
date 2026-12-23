export const quadVert = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

/*
 * Trou noir de Schwarzschild. Unité : 1 = rayon de l'horizon.
 * Chaque pixel lance un rayon de lumière, courbé pas à pas par la gravité.
 */
export const holeFrag = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform vec3 uPos, uRight, uUp, uFwd;
uniform float uTan, uAspect, uTime, uDisc, uStars;
uniform vec2 uJit;

float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float hash3(vec3 p){ p = fract(p*0.3183099+.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float noise(vec3 x){
  vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x), mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x), mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z);
}

vec3 starLayer(vec3 d, float scale, float keep){
  vec3 q = d*scale, id = floor(q), f = fract(q)-0.5;
  float h = hash3(id+7.0);
  if(h < keep) return vec3(0.0);
  vec3 o = (vec3(hash3(id+1.3), hash3(id+4.7), hash3(id+9.1))-0.5)*0.55;
  float s = smoothstep(0.17, 0.0, length(f-o));
  float t = hash3(id+2.9);
  vec3 c = mix(vec3(0.68,0.80,1.0), vec3(1.0,0.86,0.70), t*t);
  return c*s*(0.5+5.0*pow((h-keep)/(1.0-keep),4.0));
}
vec3 sky(vec3 d){
  vec3 c = starLayer(d, 44.0, 0.90) + starLayer(d, 96.0, 0.88)*0.7;
  float band = exp(-pow(dot(d, normalize(vec3(0.35,0.86,-0.36)))*2.6, 2.0));
  float dust = noise(d*3.2)*0.6 + noise(d*8.0)*0.3 + noise(d*19.0)*0.14;
  c += band*pow(dust,3.4)*vec3(0.10,0.13,0.20);
  return c*uStars;
}

float streaks(float r, float a, float t){
  float w = 2.6*pow(r, -1.5);
  float v = 0.0;
  for(int k=0;k<2;k++){
    float ph = fract(t*0.045 + float(k)*0.5);
    float ang = a + w*(ph-0.5)*24.0;
    vec3 q = vec3(cos(ang), sin(ang), 0.0)*2.1;
    float n = noise(vec3(q.xy*1.2, r*4.2+float(k)*9.0))*0.55
            + noise(vec3(q.xy*2.6, r*11.0+float(k)*5.0))*0.33
            + noise(vec3(q.xy*4.0, r*27.0))*0.2;
    v += n*(1.0-abs(ph*2.0-1.0));
  }
  return v;
}

void main(){
  vec2 p = ((vUv+uJit)*2.0-1.0)*vec2(uAspect,1.0)*uTan;
  vec3 v = normalize(uFwd + p.x*uRight + p.y*uUp);
  vec3 o = uPos;
  float h2 = dot(cross(o,v), cross(o,v));
  vec3 col = vec3(0.0);
  float trans = 1.0;
  bool fell = false;
  float turns = 0.0;
  float jit = 0.85+0.3*hash(vUv*917.0);

  for(int i=0;i<STEPS;i++){
    float r = length(o);
    if(r < 1.0){ fell = true; break; }
    if(r > 13.0 && dot(o,v) > 0.0) break;
    float dt = r > 14.0 ? r*0.3 : max(0.035, (r-0.72)*0.13)*(i==0?jit:1.0);
    v += -1.5*h2*o/pow(r,5.0)*dt;
    vec3 n = o + v*dt;
    if(uDisc > 0.001 && o.y*n.y < 0.0){
      vec3 c = mix(o, n, o.y/(o.y-n.y));
      float cr = length(c.xz);
      if(cr > 2.4 && cr < 11.5){
        float edge = smoothstep(2.4,3.0,cr)*(1.0-smoothstep(6.0,11.5,cr));
        float s = streaks(cr, atan(c.z,c.x), uTime);
        float dens = edge*smoothstep(0.18,0.95,s+0.18);
        float heat = pow(2.9/cr, 1.5);
        vec3 tint = mix(vec3(1.0,0.34,0.08), vec3(1.0,0.74,0.40), smoothstep(0.12,0.6,heat));
        tint = mix(tint, vec3(1.0,0.95,0.87), smoothstep(0.55,1.0,heat));
        vec3 vel = normalize(vec3(-c.z,0.0,c.x))*sqrt(0.5/cr);
        float dop = pow(1.0/(1.0+dot(vel,normalize(v))*0.8), 3.0);
        // Les images d'ordre élevé sont plus fines qu'un pixel : on les adoucit.
        float soft = turns < 1.5 ? 1.0 : 0.42;
        turns += 1.0;
        col += trans*tint*dens*(0.12+2.3*heat)*dop*uDisc*soft;
        trans *= 1.0-dens*0.78*uDisc;
        if(trans < 0.02) break;
      }
    }
    o = n;
  }
  if(!fell) col += trans*sky(normalize(v));
  gl_FragColor = vec4(col,1.0);
}
`;

/* Lissage : chaque image, légèrement décalée, s'ajoute aux précédentes. */
export const smoothFrag = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uNow, uPast;
uniform float uMix;
void main(){
  vec3 n = min(texture2D(uNow, vUv).rgb, vec3(12.0));
  gl_FragColor = vec4(mix(texture2D(uPast, vUv).rgb, n, uMix), 1.0);
}
`;

/* Composition : halo (mipmaps), exposition, grain, fondu vers la lumière */
export const composeFrag = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uPx;
uniform float uLight, uGlow, uTime, uDim, uShade;
float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
// Agrandissement bicubique : pas de pixels visibles, même quand le calcul est réduit.
vec3 fine(vec2 uv){
  vec2 q = uv/uPx-0.5, f = fract(q); q -= f;
  vec2 f2 = f*f, f3 = f2*f;
  vec2 w0 = (1.0-3.0*f+3.0*f2-f3)/6.0, w1 = (4.0-6.0*f2+3.0*f3)/6.0, w3 = f3/6.0, w2 = 1.0-w0-w1-w3;
  vec2 g0 = w0+w1, g1 = w2+w3;
  vec2 a = (q-0.5+w1/g0)*uPx, b = (q+1.5+w3/g1)*uPx;
  return (textureLod(uTex,a,0.0).rgb*g0.x + textureLod(uTex,vec2(b.x,a.y),0.0).rgb*g1.x)*g0.y
       + (textureLod(uTex,vec2(a.x,b.y),0.0).rgb*g0.x + textureLod(uTex,b,0.0).rgb*g1.x)*g1.y;
}
vec3 blur(float lod, float rad){
  vec3 s = vec3(0.0); vec2 e = uPx*exp2(lod)*rad;
  for(int i=0;i<8;i++){ float a = float(i)*0.785398; s += textureLod(uTex, vUv+vec2(cos(a),sin(a))*e, lod).rgb; }
  return s/8.0;
}
void main(){
  vec3 c = mix(fine(vUv), textureLod(uTex, vUv, 0.0).rgb, 0.35);
  c += (blur(2.0,1.1)*0.20 + blur(4.0,1.1)*0.17 + blur(5.0,1.2)*0.12)*uGlow;
  c = 1.0-exp(-c*1.25);
  c *= 1.0-uDim;
  c *= 1.0 - uShade*(1.0-smoothstep(0.0,0.62,vUv.x));
  float g = hash(vUv*vec2(1271.0,773.0)+fract(uTime)*13.0)-0.5;
  c += g*0.022;
  vec3 paper = mix(vec3(0.835,0.862,0.900), vec3(0.948,0.957,0.970), smoothstep(-0.1,0.95,vUv.y));
  paper += g*0.014;
  gl_FragColor = vec4(mix(max(c,0.0), paper, uLight), 1.0);
}
`;

/* Une seule matière : les mêmes grains deviennent anneau, réseau, tunnel, treillis, neurones, horizon. */
export const formsGLSL = /* glsl */ `
uniform float uTime, uSpin, uTunnel, uShade;
float calm(vec4 g){ return 1.0-uShade*0.9*(1.0-smoothstep(-0.35,0.25,g.x/max(g.w,0.001))); }
uniform vec3 uCam;
vec3 ringForm(vec4 s, float lag){
  float r = 9.0 + pow(s.x,1.5)*34.0;
  float a = s.y*6.28318 + (uTime*0.5+uSpin)*7.0*pow(r,-1.5)*3.0 - lag*(10.0/r);
  float y = (s.z-0.5)*(0.25+r*0.045) + sin(a*2.0+r*0.35)*r*0.012;
  return vec3(cos(a)*r, y, sin(a)*r);
}
vec3 tunnelForm(vec4 s, float lag){
  float a = s.y*6.28318 + s.x*2.0;
  float z = mod(s.x*60.0 + uTunnel + lag*(4.0), 60.0);
  float r = 1.4 + s.z*5.0;
  return vec3(cos(a)*r, sin(a)*r, -z);
}
float hidden(vec3 p){
  vec3 d = p-uCam; float L = length(d); d /= L;
  float t = clamp(-dot(uCam,d), 0.0, L);
  float b = length(uCam+d*t);
  return t < L-0.5 ? smoothstep(2.5,2.9,b) : 1.0;
}
`;

export const grainVert = /* glsl */ `
${formsGLSL}
attribute vec4 seed;
attribute vec3 aNet, aNeuron;
attribute vec4 aLattice, aSeal;
uniform mat4 uTurn4; uniform mat3 uTurn; uniform vec3 uTouch;
uniform float wRing, wNet, wTunnel, wLattice, wNeuron, wWave, wSeal;
uniform float uSize, uPxr, uAlpha, uAspect;
uniform vec3 uNetC, uTunC;
varying float vA, vHot;
void main(){
  vec3 ring = ringForm(seed, 0.0);
  float br = 1.0+0.02*sin(uTime*0.7+seed.w*40.0);
  vec3 net = uTurn*aNet*br + uNetC;
  vec3 tun = tunnelForm(seed, 0.0) + uTunC;
  float gx = (seed.x-0.5)*70.0, gz = (seed.y-0.5)*60.0;
  vec3 wave = vec3(gx, -3.4 + sin(gx*0.22+uTime*0.35)*0.8 + cos(gz*0.3+uTime*0.28)*0.7, gz-14.0);
  // Vrai cube à quatre dimensions : tourné en 4D, puis projeté dans notre espace.
  vec4 q4 = uTurn4*aLattice;
  vec3 cube = q4.xyz*16.4/(3.0-q4.w) + (seed.xyz-0.5)*0.3;
  vec3 p = ring*wRing + net*wNet + tun*wTunnel + cube*wLattice + uTurn*aNeuron*wNeuron + wave*wWave;
  // La médaille : elle se balance doucement, comme pendue à son ruban.
  float sw = sin(uTime*0.55)*0.42, cs = cos(sw), sn = sin(sw);
  p += uTurn*vec3(aSeal.x*cs + aSeal.z*sn, aSeal.y, aSeal.z*cs - aSeal.x*sn)*wSeal;
  float mixing = 1.0 - max(max(max(wRing,wNet),max(wTunnel,wLattice)),max(max(wNeuron,wSeal),wWave));
  p += (vec3(sin(seed.w*91.0+uTime*0.4), cos(seed.x*77.0+uTime*0.3), sin(seed.y*63.0))) * mixing * 5.0;
  vec4 mv = viewMatrix*vec4(p,1.0);
  gl_Position = projectionMatrix*mv;
  // Les grains s'écartent sous le curseur.
  vec2 away = gl_Position.xy/gl_Position.w-uTouch.xy; away.x *= uAspect;
  vec2 shove = away/(length(away)+0.02)*exp(-dot(away,away)*38.0)*uTouch.z*(0.4+seed.w); shove.x /= uAspect;
  gl_Position.xy += shove*gl_Position.w;
  float d = max(-mv.z, 0.1);
  gl_PointSize = clamp(uSize*uPxr*(0.5+seed.w*seed.w*1.6)*(16.0/d), 1.0, 9.0*uPxr);
  float h = wRing > 0.02 ? hidden(p) : 1.0;
  vA = uAlpha*h*smoothstep(0.4,3.0,d)*(1.0-smoothstep(45.0,85.0,d))*(0.35+0.65*seed.w)*calm(gl_Position);
  vHot = clamp(wNet*step(0.86,seed.z) + wRing*(1.0-smoothstep(9.0,18.0,length(p.xz)))*0.7 + wSeal*aSeal.w,0.0,1.0);
}
`;
export const grainFrag = /* glsl */ `
precision highp float;
uniform vec3 uCool, uWarm;
varying float vA, vHot;
void main(){
  float d = length(gl_PointCoord-0.5);
  float a = smoothstep(0.5,0.12,d)*vA;
  if(a < 0.004) discard;
  gl_FragColor = vec4(mix(uCool,uWarm,vHot), a);
}
`;

export const trailVert = /* glsl */ `
${formsGLSL}
attribute vec4 seed; attribute float along;
uniform float wRing, wTunnel, uLen, uAlpha;
uniform vec3 uTunC;
varying float vA, vHot;
void main(){
  vec3 p = ringForm(seed, along*uLen)*wRing + (tunnelForm(seed, 0.0)+vec3(0.0,0.0,-along*uLen*5.0)+uTunC)*wTunnel;
  gl_Position = projectionMatrix*viewMatrix*vec4(p,1.0);
  float r = length(p.xz);
  vA = uAlpha*(1.0-along)*(wRing > 0.02 ? hidden(p) : 1.0)*(0.15+0.85*seed.w*seed.w)*calm(gl_Position);
  vHot = wRing*(1.0-smoothstep(9.0,20.0,r));
}
`;
export const lineFrag = /* glsl */ `
precision highp float;
uniform vec3 uCool, uWarm;
varying float vA, vHot;
void main(){ gl_FragColor = vec4(mix(uCool,uWarm,vHot), vA); }
`;
export const linkVert = /* glsl */ `
attribute float along; attribute float aSeed;
uniform float uTime, uAlpha, uShade; uniform vec3 uOff; uniform mat3 uTurn; uniform float uFree;
varying float vA, vHot;
void main(){
  gl_Position = projectionMatrix*viewMatrix*vec4((uFree > 0.5 ? uTurn*position : position)+uOff,1.0);
  float pulse = smoothstep(0.16,0.0,abs(fract(uTime*0.22+aSeed)-along));
  float text = 1.0-uFree*uShade*0.9*(1.0-smoothstep(-0.35,0.25,gl_Position.x/max(gl_Position.w,0.001)));
  vA = uAlpha*(0.22+pulse*0.9)*text; vHot = pulse;
}
`;
