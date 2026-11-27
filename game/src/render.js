// render.js — the Three.js stage: renderer, sky, lights and the chase
// camera. One file, one job: make the world visible and follow Wattle.

export function createRender(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  // Keep the canvas glued to the viewport even if the window size the
  // renderer first measured differs from the final one.
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf7c873);
  scene.fog = new THREE.Fog(0xf7c873, 55, 110);

  const hemi = new THREE.HemisphereLight(0xffe8b8, 0x7a5a2a, 0.85);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0c8, 1.15);
  sun.position.set(18, 30, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -40;
  sun.shadow.camera.right = 40;
  sun.shadow.camera.top = 40;
  sun.shadow.camera.bottom = -40;
  sun.shadow.camera.far = 90;
  scene.add(sun);

  const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 220);
  camera.position.set(0, 14, 38);

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  const camState = { pos: new THREE.Vector3(0, 14, 38), look: new THREE.Vector3(0, 0, 20) };

  // Chase camera: hovers behind and above the turkey, looking ahead toward
  // the gate so the player always sees where to run.
  function followCamera(dt, turkeyPos, turkeyFacing, frozen) {
    if (frozen) return;
    const back = 11;
    const up = 7.5;
    const fx = Math.sin(turkeyFacing);
    const fz = Math.cos(turkeyFacing);
    const wantPos = new THREE.Vector3(
      turkeyPos.x - fx * back,
      turkeyPos.y + up,
      turkeyPos.z - fz * back,
    );
    const wantLook = new THREE.Vector3(
      turkeyPos.x + fx * 6,
      1,
      turkeyPos.z + fz * 6,
    );
    const k = 1 - Math.pow(0.001, dt);
    camState.pos.lerp(wantPos, k);
    camState.look.lerp(wantLook, k);
    camera.position.copy(camState.pos);
    camera.lookAt(camState.look);
  }

  function setSky(color) {
    scene.background = new THREE.Color(color);
    scene.fog.color.setHex(color);
  }

  function setCameraPose(pos, look) {
    camState.pos.set(pos.x, pos.y, pos.z);
    camState.look.set(look.x, look.y, look.z);
    camera.position.copy(camState.pos);
    camera.lookAt(camState.look);
  }

  return { renderer, scene, camera, followCamera, setSky, setCameraPose };
}
