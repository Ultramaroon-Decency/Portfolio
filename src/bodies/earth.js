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

export function createEarth() {
  const scene = getScene();
  const pos = PLANET_POSITIONS[1];

  const geo = new THREE.SphereGeometry(8, 64, 64);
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
        vec3 p=vPos*0.25;
        float continent=fbm(p+vec3(0.5,1.0,0.3),5);
        float detail=fbm(p*3.0+vec3(2.0,0.5,1.0),4)*0.3;
        float landMask=smoothstep(-0.05,0.15,continent+detail);
        vec3 ocean=mix(vec3(0.02,0.08,0.35),vec3(0.05,0.2,0.55),snoise(p*4.0)*0.5+0.5);
        vec3 land=mix(vec3(0.1,0.4,0.1),vec3(0.5,0.4,0.15),smoothstep(0.2,0.6,continent));
        land=mix(land,vec3(0.85,0.85,0.9),smoothstep(0.5,0.7,continent));
        vec3 color=mix(ocean,land,landMask);
        // Simple lighting
        vec3 lightDir=normalize(vec3(-1.0,0.5,0.8));
        float diff=max(dot(vNormal,lightDir),0.0);
        float ambient=0.15;
        color*=(diff*0.85+ambient);
        gl_FragColor=vec4(color,1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(pos);
  scene.add(mesh);

  // Atmosphere glow
  const atmosGeo = new THREE.SphereGeometry(9, 32, 32);
  const atmosMat = new THREE.ShaderMaterial({
    vertexShader: `
      varying vec3 vNormal;
      void main(){
        vNormal=normalize(normalMatrix*normal);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vNormal;
      void main(){
        float intensity=pow(0.6-dot(vNormal,vec3(0,0,1)),3.0);
        vec3 color=vec3(0.3,0.6,1.0)*intensity*1.5;
        gl_FragColor=vec4(color,intensity*0.5);
      }
    `,
    transparent: true, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const atmosMesh = new THREE.Mesh(atmosGeo, atmosMat);
  atmosMesh.position.copy(pos);
  scene.add(atmosMesh);

  // Cloud layer
  const cloudGeo = new THREE.SphereGeometry(8.2, 48, 48);
  const cloudMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      varying vec3 vPos; varying vec3 vNormal;
      void main(){
        vPos=position; vNormal=normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      }
    `,
    fragmentShader: `
      ${noiseGLSL}
      uniform float uTime;
      varying vec3 vPos; varying vec3 vNormal;
      void main(){
        vec3 p=vPos*0.2+vec3(uTime*0.01,0,0);
        float cloud=fbm(p,4);
        float mask=smoothstep(0.1,0.4,cloud);
        vec3 lightDir=normalize(vec3(-1,0.5,0.8));
        float diff=max(dot(vNormal,lightDir),0.0)*0.5+0.5;
        gl_FragColor=vec4(vec3(1.0)*diff,mask*0.35);
      }
    `,
    transparent: true, depthWrite: false,
  });
  const cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
  cloudMesh.position.copy(pos);
  scene.add(cloudMesh);

  onTick((delta, elapsed) => {
    mat.uniforms.uTime.value = elapsed;
    cloudMat.uniforms.uTime.value = elapsed;
    mesh.rotation.y += delta * 0.05;
    cloudMesh.rotation.y += delta * 0.07;
  });

  return mesh;
}
