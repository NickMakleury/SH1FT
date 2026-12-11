import * as THREE from './vendor/three.module.min.js';


export async function mountSystemsMachine(section) {
    const host = section.querySelector('.machine-viewport');
    const status = section.querySelector('.machine-status');
    const button = section.querySelector('.machine-toggle');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
    if (!context) throw new Error('WebGL indisponível');
    const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
    renderer.setClearColor(0xf4f3ed, 0);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = .95;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, .1, 60);
    camera.position.set(5.9, 3.7, 9.1);
    camera.lookAt(0, .05, .25);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x66716c, .65));
    const key = new THREE.DirectionalLight(0xffffff, 2.5);
    key.position.set(-3, 7, 5);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 });
    key.shadow.normalBias = .025;
    key.shadow.radius = 5;
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xe5f0ff, 1.8);
    rim.position.set(5, 3, -4);
    scene.add(rim);
    // A neutral studio environment gives the machined surfaces broad, continuous reflections.
    const studio = new THREE.Scene();
    studio.background = new THREE.Color(0x61676b);
    const softboxMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    for (const [x, y, z, w, h] of [[-4, 4, 3, 5, 6], [5, 2, 1, 2, 6], [0, 6, -2, 5, 4]]) {
        const light = new THREE.Mesh(new THREE.PlaneGeometry(w, h), softboxMaterial);
        light.position.set(x, y, z);
        light.lookAt(0, 0, 0);
        studio.add(light);
    }
    const pmrem = new THREE.PMREMGenerator(renderer);
    const studioMap = pmrem.fromScene(studio, .08);
    scene.environment = studioMap.texture;
    scene.environmentIntensity = .85;
    pmrem.dispose();
    studio.traverse((object) => { if (object.isMesh) object.geometry.dispose(); });
    softboxMaterial.dispose();

    const grainData = new Uint8Array(256 * 256 * 4);
    let seed = 1709;
    for (let i = 0; i < grainData.length; i += 4) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const value = 105 + (seed % 50);
        grainData.set([value, value, value, 255], i);
    }
    const grain = new THREE.DataTexture(grainData, 256, 256);
    grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
    grain.repeat.set(5, 5);
    grain.needsUpdate = true;
    const metal = new THREE.MeshStandardMaterial({
        color: 0x353a3d, metalness: .88, roughness: .34,
        bumpMap: grain, bumpScale: .009,
    });
    const silver = new THREE.MeshStandardMaterial({
        color: 0xa6adb2, metalness: 1, roughness: .26,
        bumpMap: grain, bumpScale: .003,
    });
    const dark = new THREE.MeshStandardMaterial({ color: 0x090f0d, roughness: .42, metalness: .5 });
    const green = new THREE.MeshPhysicalMaterial({
        color: 0x008a30, metalness: .15, roughness: .12,
        transmission: .32, thickness: .7, ior: 1.48,
        clearcoat: 1, emissive: 0x00b933, emissiveIntensity: .28,
    });
    const machine = new THREE.Group();
    machine.rotation.y = -.12;
    scene.add(machine);
    function box(parent, w, h, d, material, x = 0, y = 0, z = 0) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
        mesh.position.set(x, y, z);
        mesh.castShadow = mesh.receiveShadow = true;
        parent.add(mesh);
        return mesh;
    }
    function plate(parent, w, h, material, x = 0, y = 0, z = 0) {
        const shape = new THREE.Shape();
        const r = .065;
        shape.moveTo(-w / 2 + r, -h / 2);
        shape.lineTo(w / 2 - r, -h / 2);
        shape.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
        shape.lineTo(w / 2, h / 2 - r);
        shape.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
        shape.lineTo(-w / 2 + r, h / 2);
        shape.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
        shape.lineTo(-w / 2, -h / 2 + r);
        shape.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
        const geometry = new THREE.ExtrudeGeometry(shape, { depth: .08, bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: .018, bevelThickness: .016, curveSegments: 5 });
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(x, y, z);
        mesh.castShadow = mesh.receiveShadow = true;
        parent.add(mesh);
        return mesh;
    }
    const screwGeometry = new THREE.CylinderGeometry(.035, .035, .018, 12);
    function screws(parent, w, h, x, y, z) {
        for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
            const screw = new THREE.Mesh(screwGeometry, silver);
            screw.rotation.x = Math.PI / 2;
            screw.position.set(x + sx * (w / 2 - .13), y + sy * (h / 2 - .13), z);
            parent.add(screw);
            box(parent, .038, .007, .006, dark, screw.position.x, screw.position.y, z + .013);
        }
    }
    function hinge(parent, x, y, z, horizontal = false) {
        for (let i = 0; i < 5; i++) {
            const part = new THREE.Mesh(new THREE.CylinderGeometry(.085, .085, .13, 16), i % 2 ? metal : silver);
            part.position.set(x, y + (horizontal ? 0 : (i - 2) * .145), z);
            if (horizontal) { part.rotation.z = Math.PI / 2; part.position.x += (i - 2) * .145; }
            parent.add(part);
        }
    }
    async function screen(parent, type, w, h, x, y, z) {
        let art;
        const text = (xx, yy, size, value, fill = '#e7eee5') => '<text x="' + xx + '" y="' + yy + '" fill="' + fill + '" font-size="' + size + '" font-family="Arial,sans-serif">' + value + '</text>';
        if (type === 'orders') {
            art = text(30, 48, 28, 'Pedidos / Operações');
            for (let i = 0; i < 5; i++) {
                const yy = 92 + i * 53;
                art += '<path d="M26 ' + (yy + 20) + 'H574" stroke="#5b675f" stroke-width="1"/>';
                art += text(30, yy, 18, '#' + (48291 - i));
                art += text(133, yy, 17, ['Loja Horizonte', 'Mercado Sul', 'Casa Ribeiro', 'Distribuidora Alfa', 'Varejo Centro'][i]);
                art += text(380, yy, 17, ['R$ 14.320', 'R$ 1.890', 'R$ 22.400', 'R$ 9.550', 'R$ 5.980'][i]);
                art += '<rect x="548" y="' + (yy - 16) + '" width="14" height="14" rx="2" fill="#21e65f"/>';
            }
        } else {
            art = text(30, 42, 26, 'Desempenho');
            for (let i = 0; i < 9; i++) art += '<path d="M' + (30 + i * 67) + ' 65V310M28 ' + (65 + i * 30) + 'H575" stroke="#3e4941"/>';
            art += '<path d="M30 286 94 246 153 259 220 189 278 211 337 142 397 164 456 98 515 117 573 62V310H30Z" fill="#14c449" fill-opacity=".2"/>';
            art += '<path d="M30 286 94 246 153 259 220 189 278 211 337 142 397 164 456 98 515 117 573 62" fill="none" stroke="#32f575" stroke-width="5"/>';
        }
        const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="360"><rect width="600" height="360" rx="8" fill="#202724"/>' + art + '</svg>';
        const texture = await new THREE.TextureLoader().loadAsync('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        const material = new THREE.MeshStandardMaterial({ map: texture, roughness: .65, metalness: .05, emissiveMap: texture, emissive: 0xffffff, emissiveIntensity: .2 });
        const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
        plane.position.set(x, y, z);
        parent.add(plane);
    }
    // Thick segmented casing and rails surround a single dense core.
    plate(machine, 2.8, 3.1, metal, 0, -.02, -1.4);
    for (const x of [-1.28, 1.28]) {
        for (const z of [-1.26, 1.26]) {
            box(machine, .18, 2.96, .18, metal, x, -.02, z);
            box(machine, .035, 2.92, .19, silver, x + Math.sign(x) * .096, -.02, z);
        }
        box(machine, .15, .2, 2.65, silver, x, 1.4, 0);
        box(machine, .15, .2, 2.65, metal, x, -.72, 0);
        const side = plate(machine, 2.7, .8, metal, x, -1.04, 0);
        side.rotation.y = Math.PI / 2;
        for (let i = 0; i < 6; i++) {
            box(machine, .025, .028, .66, dark, x + Math.sign(x) * .11, -1.16 + i * .075, -.47);
        }
    }
    box(machine, 2.8, .18, 2.8, metal, 0, -1.5);
    box(machine, 2.64, .035, 2.64, silver, 0, -1.39);
    for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) {
            const x = -.72 + j * .72;
            const y = -.4 + i * .6;
            box(machine, .64, .49, 1.64, green, x, y, -.14);
            box(machine, .67, .045, 1.68, dark, x, y - .26, -.14);
            box(machine, .035, .34, .015, silver, x - .21, y, .695);
        }
    }
    const glow = new THREE.PointLight(0x1bff55, 2, 6, 2);
    glow.position.set(0, .3, .9);
    machine.add(glow);
    const orders = new THREE.Group();
    orders.position.set(1.32, .35, 1.3);
    machine.add(orders);
    plate(orders, 2.66, 1.97, silver, -1.33);
        plate(orders, 2.56, 1.87, metal, -1.33, 0, .07);
    plate(orders, 2.34, 1.58, dark, -1.33, 0, .145);
    screws(orders, 2.56, 1.87, -1.33, 0, .185);
    hinge(machine, 1.32, .35, 1.31);
    const chart = new THREE.Group();
    chart.position.set(1.31, .36, 1.3);
    machine.add(chart);
    plate(chart, 2.64, 1.98, silver, 1.32);
        plate(chart, 2.54, 1.88, metal, 1.32, 0, .07);
    plate(chart, 2.34, 1.58, dark, 1.32, 0, .145);
    screws(chart, 2.54, 1.88, 1.32, 0, .185);
    hinge(machine, 1.31, .4, 1.3);
    const lid = new THREE.Group();
    lid.position.set(0, 1.47, -1.3);
    machine.add(lid);
        plate(lid, 2.72, 2.68, silver, 0, -1.325);
    plate(lid, 2.62, 2.58, metal, 0, -1.325, .065);
    plate(lid, 2.12, 1.98, dark, 0, -1.325, .15);
    for (let i = 0; i < 7; i++) box(lid, 1.42, .025, .025, metal, 0, -1.7 + i * .13, .255);
    screws(lid, 2.68, 2.65, 0, -1.325, .18);
    hinge(machine, 0, 1.47, -1.3, true);
    const drawer = new THREE.Group();
    drawer.position.set(0, -1.12, .05);
    machine.add(drawer);
    box(drawer, 2.38, .07, 2.4, metal, 0, -.24, 0);
    for (const x of [-1.18, 1.18]) box(drawer, .06, .46, 2.4, silver, x, -.02);
    plate(drawer, 2.68, .63, metal, 0, 0, 1.19);
    for (const x of [-.55, .55]) box(drawer, .075, .08, .2, silver, x, 0, 1.43);
    box(drawer, 1.18, .08, .08, silver, 0, 0, 1.53);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
        box(drawer, .59, .3 + j * .09, .63, green, -.74 + i * .74, -.03, -.55 + j * .84);
    }
    for (let i = 0; i < 3; i++) box(machine, .12, .12, .035, green, .65 + i * .22, -.72, 1.4);
    await Promise.all([
        screen(orders, 'orders', 2.18, 1.32, -1.33, 0, .251),
        screen(chart, 'chart', 2.18, 1.32, 1.32, 0, .251),
    ]);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ opacity: .16 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.61;
    floor.receiveShadow = true;
    scene.add(floor);
    host.append(canvas);
    canvas.setAttribute('aria-hidden', 'true');
    let visible = false;
    let frame = 0;
    let last = 0;
    let opening = .75;
    let target = .75;
    let override = null;
    let tilt = 0;
    let targetTilt = 0;
    function pose() {
        orders.rotation.y = 1.1 * opening;
        chart.rotation.y = Math.PI / 2 - .55 * opening;
        lid.rotation.x = -Math.PI / 2 - 1.3 * opening;
        drawer.position.z = .05 + opening * 1.46;
        machine.rotation.y = -.12 + tilt;
    }
    function render(now = performance.now()) {
        frame = 0;
        const dt = Math.min((now - last) / 1000, .06);
        last = now;
        const alpha = reduced.matches ? 1 : 1 - Math.exp(-dt * 7);
        opening += (target - opening) * alpha;
        tilt += (targetTilt - tilt) * alpha;
        pose();
        renderer.render(scene, camera);
        if (visible && (Math.abs(target - opening) > .001 || Math.abs(targetTilt - tilt) > .001)) frame = requestAnimationFrame(render);
    }
    function draw() {
        if (!frame && visible) { last = performance.now(); frame = requestAnimationFrame(render); }
    }
    function scroll() {
        if (override !== null) return;
        const rect = section.getBoundingClientRect();
        if (!rect.height) return;
        const progress = THREE.MathUtils.clamp((innerHeight - rect.top) / (innerHeight + rect.height), 0, 1);
        target = reduced.matches ? .9 : .28 + progress * .72;
        draw();
    }
    button.addEventListener('click', () => {
        override = target > .5 ? 0 : 1;
        target = override;
        button.setAttribute('aria-expanded', String(override === 1));
        button.querySelector('span').textContent = override === 1 ? 'Fechar o sistema' : 'Abra o sistema';
        draw();
    });
    host.addEventListener('pointermove', (event) => {
        if (event.pointerType !== 'mouse' || reduced.matches) return;
        const rect = host.getBoundingClientRect();
        targetTilt = ((event.clientX - rect.left) / rect.width - .5) * .18;
        draw();
    });
    host.addEventListener('pointerleave', () => { targetTilt = 0; draw(); });
    function resize() {
        const width = host.clientWidth;
        const height = host.clientHeight;
        if (!width || !height) return;
        camera.aspect = width / height;
        camera.position.set(5.9, 3.7, 9.1).multiplyScalar(Math.max(1, .9 / camera.aspect));
        camera.lookAt(0, .05, .25);
        camera.updateProjectionMatrix();
        renderer.setSize(width, height, false);
        scroll();
        draw();
    }
    const sizeObserver = new ResizeObserver(resize);
    sizeObserver.observe(host);
    new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible) { resize(); draw(); }
        else if (frame) { cancelAnimationFrame(frame); frame = 0; }
    }).observe(section);
    window.addEventListener('scroll', scroll, { passive: true });
    reduced.addEventListener('change', () => { targetTilt = 0; scroll(); draw(); });
    canvas.addEventListener('webglcontextlost', (event) => {
        event.preventDefault();
        host.classList.remove('machine-ready');
        status.hidden = false;
        status.textContent = 'A visualização 3D foi interrompida. Recarregue para tentar novamente.';
        if (frame) cancelAnimationFrame(frame);
        visible = false;
    });
    section.querySelector('.machine-toggle').hidden = false;
    host.classList.add('machine-ready');
    status.hidden = true;
    resize();
}