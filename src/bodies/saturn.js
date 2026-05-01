import * as THREE from 'three';
import { getScene, onTick } from '../scene.js';
import { PLANET_POSITIONS } from '../camera-path.js';

const noiseGLSL = `
  vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
  vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
  vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
  vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
  float snoise(vec3 v){
    const vec2 C=vec2(1.0/6.0,1.0/3.0);const vec4 D=vec4(0,0.5,1,2);
    vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);
    vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.0-g;
    vec3 i1=min(g,l.zxy);vec3 i2=max(g,l.zxy);
    vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;
    i=mod289(i);
    vec4 p=permute(permute(permute(i.z+vec4(0,i1.z,i2.z,1))+i.y+vec4(0,i1.y,i2.y,1))+i.x+vec4(0,i1.x,i2.x,1));
    float n_=0.142857142857;vec3 ns=n_*D.wyz-D.xzx;
    vec4 j=p-49.0*floor(p*ns.z*ns.z);
    vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.0*x_);
    vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;
    vec4 h=1.0-abs(x)-abs(y);vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
    vec4 s0=floor(b0)*2.0+1.0;vec4 s1=floor(b1)*2.0+1.0;
    vec4 sh=-step(h,vec4(0));
    vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
    vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);
    vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
    vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
    p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
    vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);
    m=m*m;return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
  }
`;

export function createSaturn() {
  const scene = getScene();
  const pos = PLANET_POSITIONS[4];

  // Planet body
  const geo = new THREE.SphereGeometry(10, 64, 64);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      varying vec3 vPos; varying vec3 vNormal; varying vec2 vUv;
      void main(){
        vPos=position; vNormal=normal; vUv=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      }
    `,
    fragmentShader: `
      ${noiseGLSL}
      uniform float uTime;
      varying vec3 vPos; varying vec3 vNormal; varying vec2 vUv;
      void main(){
        float band=sin(vUv.y*35.0)*0.5+0.5;
        float n=snoise(vec3(vUv.x*6.0,vUv.y*15.0,uTime*0.01))*0.1;
        band+=n;
        vec3 paleGold=vec3(0.95,0.88,0.65);
        vec3 muted=vec3(0.8,0.72,0.5);
        vec3 dark=vec3(0.6,0.5,0.3);
        vec3 color=mix(paleGold,muted,smoothstep(0.35,0.55,band));
        color=mix(color,dark,smoothstep(0.65,0.85,band));
        vec3 lightDir=normalize(vec3(-1,0.4,0.6));
        float diff=max(dot(vNormal,lightDir),0.0);
        color*=(diff*0.7+0.3);
        gl_FragColor=vec4(color,1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(pos);
  scene.add(mesh);

  // Rings
  const ringGeo = new THREE.RingGeometry(14, 25, 128);
  const ringMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main(){
        vUv=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      }
    `,
    fragmentShader: `
      ${noiseGLSL}
      uniform float uTime;
      varying vec2 vUv;
      void main(){
        // Radial distance from center
        float r=length(vUv-0.5)*2.0;
        // Ring bands
        float band=sin(r*60.0)*0.5+0.5;
        float n=snoise(vec3(r*20.0,vUv.x*5.0,0.0))*0.15;
        band+=n;
        vec3 bright=vec3(0.9,0.82,0.6);
        vec3 dim=vec3(0.5,0.42,0.25);
        vec3 color=mix(dim,bright,band);
        // Gaps (Cassini division)
        float gap1=smoothstep(0.44,0.46,r)*smoothstep(0.50,0.48,r);
        float alpha=(1.0-gap1)*0.7;
        // Fade edges
        alpha*=smoothstep(0.0,0.1,r)*smoothstep(1.0,0.85,r);
        gl_FragColor=vec4(color,alpha);
      }
    `,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.copy(pos);
  ring.rotation.x = -Math.PI * 0.4;
  scene.add(ring);

  onTick((delta, elapsed) => {
    mat.uniforms.uTime.value = elapsed;
    ringMat.uniforms.uTime.value = elapsed;
    mesh.rotation.y += delta * 0.03;
  });

  return mesh;
}
