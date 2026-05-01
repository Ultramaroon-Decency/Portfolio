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

export function createJupiter() {
  const scene = getScene();
  const pos = PLANET_POSITIONS[3];

  const geo = new THREE.SphereGeometry(14, 64, 64);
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
        // Horizontal banding using UV.y
        float band = sin(vUv.y * 40.0) * 0.5 + 0.5;
        // Add noise distortion to bands
        float n = snoise(vec3(vUv.x * 8.0, vUv.y * 20.0, uTime * 0.02)) * 0.15;
        band = band + n;

        // Jupiter palette
        vec3 cream = vec3(0.95, 0.88, 0.7);
        vec3 tan1 = vec3(0.8, 0.6, 0.35);
        vec3 brown = vec3(0.55, 0.35, 0.15);
        vec3 darkBrown = vec3(0.3, 0.18, 0.08);

        vec3 color = mix(cream, tan1, smoothstep(0.3, 0.5, band));
        color = mix(color, brown, smoothstep(0.55, 0.7, band));
        color = mix(color, darkBrown, smoothstep(0.75, 0.9, band));

        // Great Red Spot — localized distortion
        float spotLat = 0.55; // UV.y position
        float spotLon = 0.3;  // UV.x position
        vec2 spotUV = vec2(vUv.x - spotLon, vUv.y - spotLat);
        spotUV.x *= 2.0; // elongate
        float spotDist = length(spotUV);
        float spot = smoothstep(0.08, 0.02, spotDist);
        float spotNoise = fbm(vec3(spotUV * 30.0, uTime * 0.05), 3);
        vec3 spotColor = mix(vec3(0.8, 0.25, 0.1), vec3(0.95, 0.5, 0.2), spotNoise * 0.5 + 0.5);
        color = mix(color, spotColor, spot * 0.8);

        // Lighting
        vec3 lightDir = normalize(vec3(-1.0, 0.3, 0.5));
        float diff = max(dot(vNormal, lightDir), 0.0);
        color *= (diff * 0.7 + 0.3);

        gl_FragColor = vec4(color, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(pos);
  scene.add(mesh);

  onTick((delta, elapsed) => {
    mat.uniforms.uTime.value = elapsed;
    mesh.rotation.y += delta * 0.06;
  });

  return mesh;
}
