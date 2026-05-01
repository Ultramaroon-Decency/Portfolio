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
  float fbm(vec3 p,int oct){float v=0.0;float a=0.5;float f=1.0;
    for(int i=0;i<6;i++){if(i>=oct)break;v+=a*snoise(p*f);f*=2.0;a*=0.5;}return v;}
`;

export function createBlackHole() {
  const scene = getScene();
  const pos = PLANET_POSITIONS[5];

  // Event horizon — pure black sphere
  const horizonGeo = new THREE.SphereGeometry(8, 64, 64);
  const horizonMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const horizon = new THREE.Mesh(horizonGeo, horizonMat);
  horizon.position.copy(pos);
  scene.add(horizon);

  // Gravitational lensing glow ring
  const lensGeo = new THREE.SphereGeometry(12, 32, 32);
  const lensMat = new THREE.ShaderMaterial({
    vertexShader: `
      varying vec3 vNormal; varying vec3 vViewDir;
      void main(){
        vNormal=normalize(normalMatrix*normal);
        vec4 mvPos=modelViewMatrix*vec4(position,1.0);
        vViewDir=normalize(-mvPos.xyz);
        gl_Position=projectionMatrix*mvPos;
      }
    `,
    fragmentShader: `
      varying vec3 vNormal; varying vec3 vViewDir;
      void main(){
        float rim=1.0-max(dot(vNormal,vViewDir),0.0);
        float intensity=pow(rim,4.0)*2.5;
        // Purple/blue lensing glow
        vec3 color=mix(vec3(0.5,0.2,0.8),vec3(0.2,0.5,1.0),rim);
        gl_FragColor=vec4(color*intensity,intensity*0.6);
      }
    `,
    transparent: true, side: THREE.FrontSide, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const lens = new THREE.Mesh(lensGeo, lensMat);
  lens.position.copy(pos);
  scene.add(lens);

  // Accretion disk
  const diskGeo = new THREE.RingGeometry(10, 30, 128);
  const diskMat = new THREE.ShaderMaterial({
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
        vec2 center=vUv-0.5;
        float r=length(center)*2.0;
        float angle=atan(center.y,center.x);

        // Swirling motion
        float swirl=angle+uTime*0.5+r*3.0;
        float n=fbm(vec3(cos(swirl)*r*5.0,sin(swirl)*r*5.0,uTime*0.1),4);

        // Doppler shift — blue on approaching side, red on receding
        vec3 blueShift=vec3(0.3,0.5,1.0);
        vec3 redShift=vec3(1.0,0.3,0.1);
        vec3 hot=vec3(1.0,0.8,0.4);

        float side=sin(angle+uTime*0.3)*0.5+0.5;
        vec3 color=mix(blueShift,redShift,side);
        color=mix(color,hot,smoothstep(-0.2,0.5,n));

        // Brightness falloff from center
        float brightness=smoothstep(0.0,0.15,r)*smoothstep(1.0,0.5,r);
        brightness*=(n*0.5+0.8)*1.5;

        // Inner glow intensifies near event horizon
        brightness+=smoothstep(0.3,0.05,r)*2.0;

        float alpha=brightness*0.8;
        alpha*=smoothstep(0.0,0.08,r)*smoothstep(1.0,0.7,r);

        gl_FragColor=vec4(color*brightness,alpha);
      }
    `,
    transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
  });

  const disk = new THREE.Mesh(diskGeo, diskMat);
  disk.position.copy(pos);
  disk.rotation.x = -Math.PI * 0.35;
  scene.add(disk);

  // Second disk plane tilted differently for depth
  const disk2 = disk.clone();
  disk2.material = diskMat.clone();
  disk2.rotation.x = -Math.PI * 0.65;
  disk2.rotation.z = Math.PI * 0.1;
  scene.add(disk2);

  onTick((delta, elapsed) => {
    diskMat.uniforms.uTime.value = elapsed;
    disk2.material.uniforms.uTime.value = elapsed;
    // Slow rotation of the lensing sphere
    lens.rotation.y += delta * 0.1;
  });

  return horizon;
}
