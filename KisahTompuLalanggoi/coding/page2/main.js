import { loadGLTF } from "../../libs/loader.js";
const THREE = window.MINDAR.IMAGE.THREE;

document.addEventListener('DOMContentLoaded', () => {
    let mixer = null;
    let audio = null;
    let isPlaying = false; 

    // --- Variables for Interaction ---
    let isDragging = false;
    let previousMousePosition = { x: 0, y: 0 };
    let initialPinchDistance = 0;
    let initialScale = new THREE.Vector3();

    // 1. Initialize MindAR (With Smoothing to stop shaking)
    const initializeMindAR = () => {
        return new window.MINDAR.IMAGE.MindARThree({
            container: document.body,
            imageTargetSrc: '../../assets/targets/scene2tompulalanggoi.mind', 
            filterMinCF: 0.0001, 
            filterBeta: 0.001,   
            missTolerance: 10,
            warmupTolerance: 10,
        });
    };

    // 2. UI - Create Button
    const createButton = () => {
        const button = document.createElement("button");
        button.innerText = "▶ Play Interaction";
        button.id = "interactionButton";
        Object.assign(button.style, {
            position: 'absolute', bottom: '20px', left: '50%', transform: 'translateX(-50%)',
            padding: '12px 24px', fontSize: '16px', fontWeight: 'bold', color: 'white',
            backgroundColor: '#FF5722', border: 'none', borderRadius: '8px', zIndex: '1000', cursor: 'pointer'
        });
        document.body.appendChild(button);
        return button;
    };

    // 3. MIDNIGHT OVERLAY (Lighter Blue/Purple Tint)
    const createNightOverlay = () => {
        const overlay = document.createElement("div");
        Object.assign(overlay.style, {
            position: 'absolute', top: '0', left: '0', width: '100%', height: '100%',
            // Changed from Black to Blue-Purple. Opacity 0.3 (30%) is much lighter.
            backgroundColor: 'rgba(20, 20, 80, 0.35)', 
            pointerEvents: 'none', 
            zIndex: '1',
            mixBlendMode: 'multiply' // Blends the blue color nicely with your camera
        });
        document.body.appendChild(overlay);
    };

    // 4. Night Time Lighting (Brighter, Purple Tint)
    const addLighting = (scene) => {
        // Ambient Light: Purple/Blue color, Intensity 1.2 (Bright enough to see colors)
        const ambientLight = new THREE.AmbientLight(0x6644ff, 1.2); 
        scene.add(ambientLight);

        // Directional Light: Cool Blue Moonlight
        const moonLight = new THREE.DirectionalLight(0xaaccff, 0.8);
        moonLight.position.set(5, 10, 7);
        scene.add(moonLight);
        
        // Rim Light: Adds a nice outline to the model
        const rimLight = new THREE.DirectionalLight(0xffffff, 0.5);
        rimLight.position.set(-5, 5, -5);
        scene.add(rimLight);
    };

    // 5. Main Start Function
    const start = async () => {
        createNightOverlay();

        const mindarThree = initializeMindAR();
        const { renderer, scene, camera } = mindarThree;

        // Brightness Exposure (1.0 is normal brightness)
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.0; 

        addLighting(scene);

        // --- Load Model ---
        const gltf = await loadGLTF('../../assets/models/scene2.glb');
        gltf.scene.scale.set(0.1, 0.1, 0.1);
        gltf.scene.position.set(0, -0.4, 0);

        const anchor = mindarThree.addAnchor(0);
        anchor.group.add(gltf.scene);

        // --- Setup Animation ---
        mixer = new THREE.AnimationMixer(gltf.scene);
        const action = mixer.clipAction(gltf.animations[0]); 
        action.play();
        action.paused = true; 

        // --- Setup Audio ---
        const listener = new THREE.AudioListener();
        camera.add(listener);
        audio = new THREE.Audio(listener);
        const audioLoader = new THREE.AudioLoader();
        
        audioLoader.load('../../assets/sounds/scene2sound/tension.mp3', (buffer) => {
            audio.setBuffer(buffer);
            audio.setLoop(true);
            audio.setVolume(1.0);
            
            // --- SOUND FIX: SKIP 15 SECONDS ---
            audio.offset = 15; // Skips the first 15 seconds of the file
        });

        // --- Button Logic ---
        const uiButton = createButton();
        uiButton.addEventListener('click', (e) => {
            e.stopPropagation(); 
            if (listener.context.state === 'suspended') listener.context.resume();

            if (!isPlaying) {
                if (audio && !audio.isPlaying) audio.play();
                action.paused = false;
                uiButton.innerText = "⏸ Pause Interaction";
                uiButton.style.backgroundColor = "#4CAF50";
                isPlaying = true;
            } else {
                if (audio && audio.isPlaying) audio.pause();
                action.paused = true;
                uiButton.innerText = "▶ Play Interaction";
                uiButton.style.backgroundColor = "#FF5722";
                isPlaying = false;
            }
        });

        // --- 1. MOUSE (LAPTOP) ROTATION ---
        document.addEventListener('mousedown', (e) => {
            if(e.target.tagName === 'BUTTON') return;
            isDragging = true;
            previousMousePosition = { x: e.clientX, y: e.clientY };
        });

        document.addEventListener('mousemove', (e) => {
            if (isDragging) {
                const deltaMove = { x: e.clientX - previousMousePosition.x };
                gltf.scene.rotation.y += deltaMove.x * 0.01;
                previousMousePosition = { x: e.clientX, y: e.clientY };
            }
        });

        document.addEventListener('mouseup', () => { isDragging = false; });

        // --- 2. MOUSE (LAPTOP) ZOOM ---
        document.addEventListener('wheel', (e) => {
            const scaleAmount = 0.001; 
            const newScale = gltf.scene.scale.x - (e.deltaY * scaleAmount);
            const clampedScale = Math.max(0.01, Math.min(0.5, newScale));
            gltf.scene.scale.set(clampedScale, clampedScale, clampedScale);
        });

        // --- 3. TOUCH (PHONE) ROTATION & ZOOM ---
        document.addEventListener('touchstart', (e) => {
            if (e.touches.length === 1) {
                isDragging = true;
                previousMousePosition = { x: e.touches[0].pageX, y: e.touches[0].pageY };
            } else if (e.touches.length === 2) {
                isDragging = false; 
                initialPinchDistance = Math.hypot(
                    e.touches[0].pageX - e.touches[1].pageX,
                    e.touches[0].pageY - e.touches[1].pageY
                );
                initialScale.copy(gltf.scene.scale);
            }
        });

        document.addEventListener('touchmove', (e) => {
            if (e.touches.length === 1 && isDragging) {
                const deltaX = e.touches[0].pageX - previousMousePosition.x;
                gltf.scene.rotation.y += deltaX * 0.01;
                previousMousePosition = { x: e.touches[0].pageX, y: e.touches[0].pageY };
            } else if (e.touches.length === 2) {
                const currentDistance = Math.hypot(
                    e.touches[0].pageX - e.touches[1].pageX,
                    e.touches[0].pageY - e.touches[1].pageY
                );
                const scaleFactor = currentDistance / initialPinchDistance;
                const newScale = Math.max(0.01, Math.min(0.5, initialScale.x * scaleFactor));
                gltf.scene.scale.set(newScale, newScale, newScale);
            }
        });

        document.addEventListener('touchend', () => { isDragging = false; });

        // --- Rendering Loop ---
        const clock = new THREE.Clock();
        await mindarThree.start();
        renderer.setAnimationLoop(() => {
            const delta = clock.getDelta();
            if (mixer) mixer.update(delta);
            renderer.render(scene, camera);
        });
    };

    start();
});