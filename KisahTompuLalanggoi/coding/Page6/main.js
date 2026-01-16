import { loadGLTF } from "../../libs/loader.js";
const THREE = window.MINDAR.IMAGE.THREE;

document.addEventListener('DOMContentLoaded', () => {
    const initializeMindAR = () => {
        return new window.MINDAR.IMAGE.MindARThree({
            container: document.body,
            imageTargetSrc: '../../assets/targets/scene6tompulalanggoi.mind',
        });
    };

    const addLighting = (scene) => {
        const sunLight = new THREE.HemisphereLight(0x7d43e2, 2);
        sunLight.position.set(0, 8, 0);
        scene.add(sunLight);
    };

    const loadAndConfigureModel = async () => {
        const gltf = await loadGLTF('../../assets/models/scene6.glb');
        gltf.scene.scale.set(0, 0, 0); 
        gltf.scene.position.set(0, -0.4, 0);
        return gltf;
    };

    const addSounds = (camera, anchor, narrationPath, envPath, walkPath) => {
        const listener = new THREE.AudioListener();
        camera.add(listener);
        const audioLoader = new THREE.AudioLoader();

        const narrationSound = new THREE.Audio(listener);
        audioLoader.load(narrationPath, (buffer) => {
            narrationSound.setBuffer(buffer);
            narrationSound.setVolume(1.0);
        });

        const envSound = new THREE.Audio(listener);
        audioLoader.load(envPath, (buffer) => {
            envSound.setBuffer(buffer);
            envSound.setLoop(true);
            envSound.setVolume(0.8);
        });

        const walkSound = new THREE.Audio(listener);
        audioLoader.load(walkPath, (buffer) => {
            walkSound.setBuffer(buffer);
            walkSound.setVolume(1.0);
            
            walkSound.setLoop(true); 
        });

        anchor.onTargetFound = () => {
            if (narrationSound.buffer && !narrationSound.isPlaying) narrationSound.play();
            if (envSound.buffer && !envSound.isPlaying) envSound.play();
            
            if (walkSound.buffer && !walkSound.isPlaying) walkSound.play();
        };

        anchor.onTargetLost = () => {
            if (narrationSound.isPlaying) narrationSound.pause();
            if (envSound.isPlaying) envSound.pause(); 
            if (walkSound.isPlaying) walkSound.pause();
        };

        return { narrationSound, walkSound }; 
    };

    const addModelToAnchor = (mindarThree, model) => {
        const anchor = mindarThree.addAnchor(0);
        anchor.group.add(model.scene);
        return anchor;
    };

    // --- NEW: Manual Rotation Logic ---
    const setupRotationInteraction = (model) => {
        let isDragging = false;
        let previousMousePosition = { x: 0, y: 0 };

        const onMove = (deltaX, deltaY) => {
            // Rotate the model based on movement
            model.scene.rotation.y += deltaX * 0.01;
            model.scene.rotation.x += deltaY * 0.01;
        };

        // Touch events for Mobile
        window.addEventListener('touchstart', (e) => {
            isDragging = true;
            previousMousePosition = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        });

        window.addEventListener('touchmove', (e) => {
            if (!isDragging) return;
            const deltaX = e.touches[0].clientX - previousMousePosition.x;
            const deltaY = e.touches[0].clientY - previousMousePosition.y;
            onMove(deltaX, deltaY);
            previousMousePosition = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        });

        window.addEventListener('touchend', () => { isDragging = false; });

        // Mouse events for PC
        window.addEventListener('mousedown', (e) => {
            isDragging = true;
            previousMousePosition = { x: e.clientX, y: e.clientY };
        });

        window.addEventListener('mousemove', (e) => {
            if (!isDragging) return;
            const deltaX = e.clientX - previousMousePosition.x;
            const deltaY = e.clientY - previousMousePosition.y;
            onMove(deltaX, deltaY);
            previousMousePosition = { x: e.clientX, y: e.clientY };
        });

        window.addEventListener('mouseup', () => { isDragging = false; });
    };

    const setupUserInteraction = (camera, model, sounds, animationData) => {
        const raycaster = new THREE.Raycaster();
        const mouse = new THREE.Vector2();

        window.addEventListener('click', (event) => {
            mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
            mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

            raycaster.setFromCamera(mouse, camera);
            const intersects = raycaster.intersectObjects(model.scene.children, true);

            if (intersects.length > 0) {
                // 1. Sound Logic
                if (sounds.walkSound.buffer) {
                    if (sounds.walkSound.isPlaying) sounds.walkSound.stop();
                    else sounds.walkSound.play();
                }

                // 2. Scale/Pop Logic
                model.scene.scale.set(0.12, 0.12, 0.12);
                setTimeout(() => { model.scene.scale.set(0.1, 0.1, 0.1); }, 200);

                // 3. Animation Logic (Optional Interaction)
                if (animationData.mainAction) {
                    animationData.mainAction.reset().play();
                }
            }
        });
    };

    const startAnimation = (gltf) => {
        const mixer = new THREE.AnimationMixer(gltf.scene);
        
        console.log("Loaded Animations:", gltf.animations); 

        // --- NEW: Loop through ALL animations ---
        gltf.animations.forEach((clip) => {
            const action = mixer.clipAction(clip);
            action.play(); // Play every animation found (Ghost, Boy, etc.)
        });

        return { 
            mixer, 
            mainAction: mixer.clipAction(gltf.animations[0]) 
        };
    };

    const startRenderingLoop = (renderer, scene, camera, mixer, gltf) => {
        const clock = new THREE.Clock();
        const targetScale = 0.1;

        renderer.setAnimationLoop(() => {
            const delta = clock.getDelta();
            if (gltf.scene.scale.x < targetScale) {
                const step = 0.5 * delta;
                gltf.scene.scale.x += step;
                gltf.scene.scale.y += step;
                gltf.scene.scale.z += step;
            }
            mixer.update(delta);
            renderer.render(scene, camera);
        });
    };

    const start = async () => {
    const mindarThree = initializeMindAR();
    const { renderer, scene, camera } = mindarThree;

    // --- NEW: LOGIC TO READ LANGUAGE FROM URL ---
    const urlParams = new URLSearchParams(window.location.search);
    const selectedLang = urlParams.get('lang') || localStorage.getItem('selectedLang') || 'en';
    
    console.log("Language detected:", selectedLang);

    addLighting(scene);
    const gltf = await loadAndConfigureModel();
    const anchor = addModelToAnchor(mindarThree, gltf);

    // --- DYNAMIC NARRATION PATH ---
    let narrationFile = 'en_scene_6.mp3'; // Default to English

    if (selectedLang === 'bm' || selectedLang === 'ms') {
        narrationFile = 'bm_scene_6.mp3';
    } else if (selectedLang === 'dus') {
        narrationFile = 'dus_scene_6.mp3';
    }

    const narrationPath = `../../assets/sounds/TranslationAR/${narrationFile}`;
    const envPath = '../../assets/sounds/scene6sound/Creepy Wind.mp3';
    const walkPath = '../../assets/sounds/scene6sound/Hitting Wood.mp3';
    
    const sounds = addSounds(camera, anchor, narrationPath, envPath, walkPath);
    const animationData = startAnimation(gltf); 

    setupUserInteraction(camera, gltf, sounds);
    setupRotationInteraction(gltf); 

    const mixer = startAnimation(gltf);

    window.addEventListener('click', () => {
        const context = THREE.AudioContext.getContext();
        if (context.state === 'suspended') {
            context.resume();
        }
    }, { once: true });

    await mindarThree.start();
    startRenderingLoop(renderer, scene, camera, animationData.mixer, gltf);
};

    start();
});