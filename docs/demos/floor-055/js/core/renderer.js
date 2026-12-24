/**
 * 第 55 層 鋼鐵要塞格朗札姆 — 渲染器與場景
 * 職責：WebGLRenderer、scene、camera、自適應畫質
 * 來源：原單檔 index.html 第 233–261 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：$
 * 匯出（kernel 共享）：LOWPOWER, camera, canvas, hemi, renderer, rim, scene, sun
 */

let kernel;


/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;


/* ============ renderer / scene ============ */
kernel.canvas = kernel.$("gl");

kernel.renderer = new kernel.THREE.WebGLRenderer({canvas:kernel.canvas,antialias:true,powerPreference:"high-performance"});

kernel.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));

kernel.renderer.shadowMap.enabled=true;
kernel.renderer.shadowMap.type=kernel.THREE.PCFShadowMap;
kernel.renderer.shadowMap.autoUpdate=false;

kernel.renderer.toneMapping=kernel.THREE.ACESFilmicToneMapping;
kernel.renderer.toneMappingExposure=1.12;

/* adaptive quality: software rasterisers get a lighter frame, real GPUs full quality */
kernel.LOWPOWER = false;

try{
  var _gl=kernel.renderer.getContext(),_dbg=_gl.getExtension("WEBGL_debug_renderer_info");
  var _rn=_dbg?String(_gl.getParameter(_dbg.UNMASKED_RENDERER_WEBGL)):"";
  if(/swiftshader|software|llvmpipe|basic render/i.test(_rn))kernel.LOWPOWER=true;
}catch(e){}

if(kernel.LOWPOWER){kernel.renderer.setPixelRatio(0.5);kernel.renderer.shadowMap.enabled=false;}

kernel.scene = new kernel.THREE.Scene();

kernel.scene.fog=new kernel.THREE.Fog(0xc7d9e8,55,230); // 城內霧與天空底色銜接，往雪原插值冷白 #DCEBF7/45/180

kernel.camera = new kernel.THREE.PerspectiveCamera(55,1,0.1,900);

if(!kernel.LOWPOWER){
  var pmrem=new kernel.THREE.PMREMGenerator(kernel.renderer);
  kernel.scene.environment=pmrem.fromScene(new kernel.THREE.RoomEnvironment(),0.04).texture;
  if("environmentIntensity" in kernel.scene)kernel.scene.environmentIntensity=0.38;
}


kernel.sun = new kernel.THREE.DirectionalLight(0xfff0d8,1.8); // 主光 #FFF0D8 1.8（sky preset light.sunI 同步）

kernel.sun.castShadow=true;
kernel.sun.shadow.mapSize.set(1536,1536);

kernel.sun.shadow.camera.left=-46;
kernel.sun.shadow.camera.right=46;
kernel.sun.shadow.camera.top=46;
kernel.sun.shadow.camera.bottom=-46;

kernel.sun.shadow.camera.near=1;
kernel.sun.shadow.camera.far=220;
kernel.sun.shadow.bias=-0.0004;
kernel.sun.shadow.normalBias=0.05;

kernel.scene.add(kernel.sun);
kernel.scene.add(kernel.sun.target);

kernel.hemi = new kernel.THREE.HemisphereLight(0x7aaee8,0x6e8299,0.9); // 天光 #7AAEE8 0.9，地面反光/暗部帶藍 #6E8299
kernel.scene.add(kernel.hemi);

kernel.rim = new kernel.THREE.DirectionalLight(0x9fc4e8,0.7);
kernel.rim.position.set(-60,30,-50);
kernel.scene.add(kernel.rim);
}
