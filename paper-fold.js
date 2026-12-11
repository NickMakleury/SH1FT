import { Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, WebGLRenderer } from './vendor/three.module.min.js';
import { createPenSmoke } from './codepen-smoke.js';

export function createFold(host, onLoss) {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: false, antialias: false });
    if (!context) return null;

    const renderer = new WebGLRenderer({ canvas, context, alpha: true, premultipliedAlpha: false, antialias: false });
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(devicePixelRatio, .84));
    const scene = new Scene();
    const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 2);
    camera.position.z = 1;
    const uniforms = { progress: { value: 0 } };
    const geometry = new PlaneGeometry(2, 2);
    const material = new ShaderMaterial({
        uniforms,
        transparent: true,
        glslVersion: '300 es',
        vertexShader: `
            out vec2 tex;
            void main() {
                tex = uv;
                gl_Position = vec4(position.xy, 0.0, 1.0);
            }
        `,
        fragmentShader: `
            in vec2 tex;
            out vec4 pixel;
            uniform float progress;
            float grain(vec2 at) {
                return fract(sin(dot(at,vec2(127.1,311.7))) * 43758.5453);
            }

            void main() {
                float x = tex.x;
                float y = 1.0 - tex.y;
                float turn = smoothstep(0.0,1.0,progress);
                float edge = 1.025 - 0.64*x - 0.36*x*x
                    + 0.042*sin(x*5.7)
                    - turn*1.3;
                float paperGrain = grain(gl_FragCoord.xy) - 0.5;
                float side = y - edge + (paperGrain * 0.0028);
                float curl = (0.012 + 0.192*sin(x*2.18)) * (0.92 + 0.3*sin(turn*3.14159));
                float roundness = side / max(curl,0.01);
                float shadow = exp(-max(0.0,side-curl)*29.0) * 0.65;
                vec3 green = vec3(0.1333,0.7725,0.3686);
                float light = 1.016 - 0.14*distance(tex,vec2(0.23,0.52));
                vec3 front = green*light + paperGrain*0.05;
                front += 0.075*exp(min(side,0.0)*30.0)*vec3(1.0,1.0,0.94);
                vec3 back = mix(vec3(0.87,0.909,0.881),vec3(0.11,0.25,0.16),smoothstep(0.10,1.02,roundness));
                back *= 0.94 + 0.06*sin(x*5.0) + paperGrain*0.08;
                if (side < 0.0) {
                    pixel = vec4(front,1.0);
                } else if (roundness < 1.0) {
                    pixel = vec4(back,1.0);
                } else {
                    pixel = vec4(.0,.017,.008,shadow);
                }
            }
        `,
    });
    scene.add(new Mesh(geometry, material));

    function draw() {
        renderer.render(scene, camera);
    }

    const resize = new ResizeObserver(() => {
        if (!host.clientWidth || !host.clientHeight) return;
        renderer.setSize(host.clientWidth,host.clientHeight,false);

        draw();
    });

    function handleLoss(event) {
        event.preventDefault();
        onLoss();
    }

    canvas.addEventListener('webglcontextlost', handleLoss);
    host.append(canvas);
    const smoke = createPenSmoke(host);
    resize.observe(host);

    return {
        render(progress, time, cursorX, cursorY, activity) {
            uniforms.progress.value = progress;

            const turn = progress * progress * (3 - 2 * progress);
            const edge = 1.025 - .64*cursorX - .36*cursorX*cursorX + .042*Math.sin(cursorX*5.7) - turn*1.3;
            const curl = (.012 + .192*Math.sin(cursorX*2.18))*(.92 + .3*Math.sin(turn*Math.PI));
            const exposed = 1 - cursorY > edge + curl;
            const active = exposed && activity > .03 && cursorX >= 0 && cursorX <= 1 && cursorY >= 0 && cursorY <= 1;
            smoke?.step(time,cursorX,cursorY,active);
            draw();
        },
        dispose() {
            canvas.removeEventListener('webglcontextlost',handleLoss);
            resize.disconnect();
            geometry.dispose();
            material.dispose();
            smoke?.dispose();
            renderer.dispose();
            canvas.remove();
        },
    };
}
