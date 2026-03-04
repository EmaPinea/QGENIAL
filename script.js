let scene, camera, renderer, particles;
const particleCount = 15000; 
let shapes = { hola: [], sueño: [], comer: [], jodes: [] };
let targetShapeName = 'hola'; 
let isInteracting = false;      
let isFontLoaded = false;
let targetRotationX = 0, targetRotationY = 0;

const uiStatus = document.getElementById('status');
const colorPicker = document.getElementById('colorPicker');

initThreeJS();
calculateShapes().then(() => {
    initMediaPipe();
    animate();
});

function initThreeJS() {
    const canvas = document.getElementById('canvas3d');
    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x000000, 0.0005); 
    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 1, 5000);
    camera.position.z = 1800; 
    renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio);

    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount * 3; i++) positions[i] = (Math.random() - 0.5) * 3000;
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const material = new THREE.PointsMaterial({
        color: colorPicker.value,
        size: 12, opacity: 1.0, transparent: false,
        blending: THREE.NormalBlending, sizeAttenuation: true
    });

    particles = new THREE.Points(geometry, material);
    scene.add(particles);

    colorPicker.addEventListener('input', (e) => particles.material.color.set(e.target.value));
    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });
}

async function calculateShapes() {
    uiStatus.innerText = "🔨 Preparando frases...";

    const loader = new THREE.FontLoader();
    await new Promise((resolve) => {
        loader.load('https://unpkg.com/three@0.128.0/examples/fonts/helvetiker_bold.typeface.json', (font) => {
            
            const createText = (text, size, target) => {
                const geo = new THREE.TextGeometry(text, { font, size, height: 100, curveSegments: 15, bevelEnabled: true, bevelThickness: 20, bevelSize: 8 });
                geo.center();
                const sampler = new THREE.MeshSurfaceSampler(new THREE.Mesh(geo)).build();
                const temp = new THREE.Vector3();
                for (let i = 0; i < particleCount; i++) { sampler.sample(temp); target.push(temp.x, temp.y, temp.z); }
            };

            createText('Holaaa :D', 350, shapes.hola);
            createText('Quiero dormir jajaja', 180, shapes.sueño);
            createText('Vamos a comer :D', 180, shapes.comer);
            createText('Q jodes jajaja', 220, shapes.jodes); // Frase actualizada

            isFontLoaded = true;
            resolve();
        });
    });
    uiStatus.innerText = "✋ ¡Listo!";
}

function animate() {
    requestAnimationFrame(animate);
    if (!isFontLoaded) return;
    const target = shapes[targetShapeName];
    const positions = particles.geometry.attributes.position.array;

    particles.rotation.y += (targetRotationY - particles.rotation.y) * 0.1;
    particles.rotation.x += (targetRotationX - particles.rotation.x) * 0.1;

    for (let i = 0; i < particleCount; i++) {
        const ix = i * 3, iy = i * 3 + 1, iz = i * 3 + 2;
        if (isInteracting) {
            positions[ix] += (target[ix] - positions[ix]) * 0.1;
            positions[iy] += (target[iy] - positions[iy]) * 0.1;
            positions[iz] += (target[iz] - positions[iz]) * 0.1;
        } else {
            positions[ix] += (Math.cos(Date.now() * 0.001 + i) * 15);
            positions[iy] += (Math.sin(Date.now() * 0.002 + i) * 15);
            positions[iz] += (Math.sin(Date.now() * 0.001 + i) * 15);
        }
    }
    particles.geometry.attributes.position.needsUpdate = true;
    renderer.render(scene, camera);
}

function initMediaPipe() {
    const videoElement = document.getElementsByClassName('input_video')[0];
    const hands = new Hands({locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`});
    hands.setOptions({maxNumHands: 1, modelComplexity: 1, minDetectionConfidence: 0.75});
    hands.onResults((results) => {
        if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) detectarGesto(results.multiHandLandmarks[0]);
    });
    new Camera(videoElement, { onFrame: async () => { await hands.send({image: videoElement}); }, width: 640, height: 480 }).start();
}

function detectarGesto(landmarks) {
    const thumbUp = landmarks[4].y < landmarks[3].y;
    const indexUp = landmarks[8].y < landmarks[6].y;
    const middleUp = landmarks[12].y < landmarks[10].y;
    const ringUp = landmarks[16].y < landmarks[14].y;
    const pinkyUp = landmarks[20].y < landmarks[18].y;
    const pinchDist = Math.sqrt(Math.pow(landmarks[4].x - landmarks[8].x, 2) + Math.pow(landmarks[4].y - landmarks[8].y, 2));

    // ROTAR 👌
    if (pinchDist < 0.05) {
        isInteracting = true; uiStatus.innerText = "👌 Rotando...";
        targetRotationY = (landmarks[9].x - 0.5) * 5; targetRotationX = (landmarks[9].y - 0.5) * 5;
        return; 
    }
    // PAZ ✌️
    if (indexUp && middleUp && !ringUp && !pinkyUp) { targetShapeName = 'hola'; isInteracting = true; uiStatus.innerText = "✌️ ¡Hola!"; return; }
    // LLAMADA 🤙
    if (thumbUp && pinkyUp && !indexUp && !middleUp && !ringUp) { targetShapeName = 'sueño'; isInteracting = true; uiStatus.innerText = "🤙 ¡Sueño!"; return; }
    // PISTOLA 👈
    if (thumbUp && indexUp && !middleUp && !ringUp && !pinkyUp) { targetShapeName = 'comer'; isInteracting = true; uiStatus.innerText = "👈 ¡Comer!"; return; }
    
    // ROCK 🤘 (Índice y meñique arriba)
    if (indexUp && pinkyUp && !middleUp && !ringUp) { targetShapeName = 'jodes'; isInteracting = true; uiStatus.innerText = "🤘 Q jodes!"; return; }
    
    // ABIERTA ✋
    if (indexUp && middleUp && ringUp && pinkyUp) { isInteracting = false; uiStatus.innerText = "✋ Explotar"; return; }
}