import * as THREE from './vendor/three.module.min.js';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';

import { HDRLoader } from './vendor/loaders/HDRLoader.js';

export async function mountCan(host, product) {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
    if (!context) return;
    const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(33, 1, .1, 30);
    camera.position.set(0, .1, 7.5);
    const can = new THREE.Group();
    can.rotation.set(.16, 0, -.07);
    scene.add(can);
    const asset = (name) => new URL('./assets/fizzi-can/' + name, import.meta.url).href;
    const loader = new THREE.TextureLoader();
    let model, lime, cherry, lighting;
    try {
        [{ scene: model }, lime, cherry, lighting] = await Promise.all([
            new GLTFLoader().loadAsync(asset('Soda-can.local.gltf')),
            loader.loadAsync(asset('sh1ft-limao-curso.svg?v=1')),
            loader.loadAsync(asset('sh1ft-cereja-curso.svg?v=1')),
            new HDRLoader().loadAsync(asset('lobby.hdr')).catch(() => null),
        ]);
    } catch (error) {
        renderer.dispose();
        throw error;
    }
    for (const label of [lime, cherry]) {
        label.colorSpace = THREE.SRGBColorSpace;
        label.flipY = false;
        label.anisotropy = Math.min(8,renderer.capabilities.getMaxAnisotropy());
    }
    if (lighting) {
        lighting.mapping = THREE.EquirectangularReflectionMapping;
        scene.environment = lighting;
        scene.environmentIntensity = 1.5;
    } else {
        scene.add(new THREE.HemisphereLight(0xffffff, 0x7b8e84, 2));
    }
    const keyLight = new THREE.DirectionalLight(0xffd38a, 2.2);
    keyLight.position.set(-3, 4, 5);
    scene.add(keyLight);

    const shell = new THREE.MeshPhysicalMaterial({
        map: lime, roughness: .36, metalness: .3, envMapIntensity: .75,
        clearcoat: .55, clearcoatRoughness: .3,
    });
    const aluminum = new THREE.MeshStandardMaterial({ color: 0xd9ac52, roughness: .39, metalness: .77 });
    model.rotation.y = -Math.PI;
    const printed = model.getObjectByName('cylinder_1');
    model.traverse((part) => {
        if (part.isMesh) part.material = part === printed ? shell : aluminum;
    });
    model.scale.setScalar(3.18);
    can.add(model);

    function label() {
        const isCherry = product.classList.contains('graphite');
        shell.map = isCherry ? cherry : lime;
        shell.color.setHex(isCherry ? 0xf2f5ff : 0xffdfa0);
        keyLight.color.setHex(isCherry ? 0xe4edff : 0xffd38a);
        aluminum.color.setHex(isCherry ? 0xbbbbbb : 0xd9ac52);
        draw();
    }

    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let target = 0;
    let frame = 0;
    let lastX;
    function draw() { renderer.render(scene, camera); }
    function animate() {
        frame = 0;
        can.rotation.y += (target - can.rotation.y) * .16;
        draw();
        if (Math.abs(target - can.rotation.y) > .001) frame = requestAnimationFrame(animate);
    }
    function spin(angle) {
        target = angle;
        if (motion.matches) { can.rotation.y = target; draw(); }
        else if (!frame) frame = requestAnimationFrame(animate);
    }
    canvas.addEventListener('pointerdown', (event) => {
        canvas.setPointerCapture(event.pointerId);
        lastX = event.clientX;
    });
    canvas.addEventListener('pointermove', (event) => {
        if (lastX === undefined) return;
        spin(target + (event.clientX - lastX) * .019);
        lastX = event.clientX;
    });
    canvas.addEventListener('lostpointercapture', () => { lastX = undefined; });
    canvas.setAttribute('aria-hidden', 'true');
    host.append(canvas);
    const rotate = document.createElement('button');
    rotate.type = 'button';
    rotate.className = 'can-rotate';
    rotate.textContent = 'Girar lata ↻';
    rotate.addEventListener('click', () => spin(target + Math.PI));
    host.after(rotate);
    function resize() {
        const { clientWidth: width, clientHeight: height } = host;
        if (!width || !height) return;
        camera.aspect = width / height;
        camera.position.z = Math.max(5.4, 2.65 / camera.aspect);
        camera.updateProjectionMatrix();
        renderer.setSize(width, height, false);
        draw();
    }
    new ResizeObserver(resize).observe(host);
    new MutationObserver(label).observe(product, { attributes: true, attributeFilter: ['class'] });
    label();
    resize();
    host.classList.add('can-ready');
}
