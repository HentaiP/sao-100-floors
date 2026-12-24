/**
 * 第 47 層 回憶之丘與繁花之城 — 渲染器與場景
 * 職責：WebGLRenderer、scene、camera、軟體渲染降級
 * 來源：原單檔 index.html 第 243–277 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：$, _mark
 * 匯出（kernel 共享）：camera, hemi, renderer, scene, sun
 */

let kernel;
let QA, SOFT, rim;


/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;

/* ---------- renderer / scene ---------- */
QA = location.search.includes("qa");

kernel.renderer = new kernel.THREE.WebGLRenderer({antialias:!QA,powerPreference:"high-performance"});

SOFT = (()=>{try{const gl=kernel.renderer.getContext(),e=gl.getExtension("WEBGL_debug_renderer_info");
  const n=e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):"";
  return /swiftshader|software|llvmpipe/i.test(String(n))}catch(_){return false}})();

kernel.renderer.setPixelRatio(SOFT?.65:QA?1:Math.min(devicePixelRatio||1,1.75));
 // 軟體/低階 GPU 自動降解析度
kernel.renderer.setSize(innerWidth,innerHeight);

kernel.renderer.shadowMap.enabled=true;
kernel.renderer.shadowMap.autoUpdate=false;
 kernel.renderer.shadowMap.type=kernel.THREE.PCFShadowMap;

kernel.renderer.toneMapping=kernel.THREE.ACESFilmicToneMapping;
 kernel.renderer.toneMappingExposure=1.02; // 2026-12-23 曝光回收（sky-preset 同步）

kernel.renderer.outputColorSpace=kernel.THREE.SRGBColorSpace;

kernel.$("gl").appendChild(kernel.renderer.domElement);

kernel.scene = new kernel.THREE.Scene();

kernel.scene.fog=new kernel.THREE.Fog(0xdccfe8,88,305); // 粉紫霧（sky-preset 同步）

kernel.camera = new kernel.THREE.PerspectiveCamera(55,innerWidth/innerHeight,.1,900);

{ // PMREM 環境光：漸層天 + 地面反彈 + 太陽亮面
  const es=new kernel.THREE.Scene();
  const grad=new kernel.THREE.Mesh(new kernel.THREE.SphereGeometry(50,16,12),new kernel.THREE.ShaderMaterial({side:kernel.THREE.BackSide,
    vertexShader:"varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:"varying vec3 v;void main(){float h=normalize(v).y;vec3 c=h>0.?mix(vec3(.78,.86,.92),vec3(.30,.52,.80),pow(h,.6)):mix(vec3(.78,.86,.92),vec3(.34,.42,.26),pow(-h,.5));gl_FragColor=vec4(c,1.);}"}));
  es.add(grad);
  const sunBall=new kernel.THREE.Mesh(new kernel.THREE.SphereGeometry(6,12,8),new kernel.THREE.MeshBasicMaterial({color:new kernel.THREE.Color(6,4.6,3)}));
  sunBall.position.set(28,30,14); es.add(sunBall);
  const pm=new kernel.THREE.PMREMGenerator(kernel.renderer);
  kernel.scene.environment=pm.fromScene(es,.04).texture;
  if("environmentIntensity" in kernel.scene)kernel.scene.environmentIntensity=.5;
}

kernel.sun = new kernel.THREE.DirectionalLight(0xfff0d4,2.9);

kernel.sun.castShadow=!location.search.includes("noshadow");
 kernel.sun.shadow.mapSize.set((QA||SOFT)?1024:2048,(QA||SOFT)?1024:2048);

Object.assign(kernel.sun.shadow.camera,{left:-42,right:42,top:42,bottom:-42,near:1,far:190});

kernel.sun.shadow.bias=-0.0004;
 kernel.sun.shadow.normalBias=.03;

kernel.scene.add(kernel.sun,kernel.sun.target);

kernel.hemi = new kernel.THREE.HemisphereLight(0xbfe0ff,0x6d7a4a,.55);
 kernel.scene.add(kernel.hemi);

rim = new kernel.THREE.DirectionalLight(0xffc9d9,.5);
 rim.position.set(-40,26,-60);
 kernel.scene.add(rim);


kernel._mark("renderer");
}
