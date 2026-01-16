import { loadGLTF } from "../../libs/loader.js";
const THREE = window.MINDAR.IMAGE.THREE;

document.addEventListener('DOMContentLoaded', () => {
    let mixer = null;
    let actions = {}; 

    const initializeMindAR = () => {
        return new window.MINDAR.IMAGE.MindARThree({
            container: document.body,
            imageTargetSrc: '../../assets/targets/scene1tompulalanggoi.mind',
        });
    };

    const addLighting = (scene) => {
        const ambientLight = new THREE.AmbientLight(0x222244, 0.3); 
        scene.add(ambientLight);
        const moonLight = new THREE.DirectionalLight(0xaabbff, 0.6);
        moonLight.position.set(2, 5, 2);
        scene.add(moonLight);
        const rimLight = new THREE.DirectionalLight(0xffffff, 0.4);
        rimLight.position.set(-5, 2, -5);
        scene.add(rimLight);
    };

    const loadAndConfigureModel = async () => {
        const gltf = await loadGLTF('../../assets/models/scene1.glb');
        gltf.scene.scale.set(0.1, 0.1, 0.1);
        gltf.scene.position.set(0, -0.4, 0);
        
        gltf.scene.traverse((node) => {
            if (node.isMesh) {
                node.frustumCulled = false;
                if (node.material.map) node.material.map.anisotropy = 16;
            }
        });
        return gltf;
    };

    const start = async () => {
        const mindarThree = initializeMindAR();
        const { renderer, scene, camera } = mindarThree;

        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 0.9; 

        addLighting(scene);
        const gltf = await loadAndConfigureModel();
        const anchor = mindarThree.addAnchor(0);
        anchor.group.add(gltf.scene);

        mixer = new THREE.AnimationMixer(gltf.scene);
        gltf.animations.forEach((clip) => {
            const action = mixer.clipAction(clip);
            actions[clip.name] = action;
            if (clip.name !== 'shock') {
                action.play();
            }
        });

        // --- SISTEM AUDIO ---
        const urlParams = new URLSearchParams(window.location.search);
        const selectedLang = urlParams.get('lang') || localStorage.getItem('selectedLang') || 'en';
        let narrationFile = selectedLang === 'ms' ? 'bm_scene_1.mp3' : (selectedLang === 'dus' ? 'dus_scene_1.mp3' : 'en_scene_1.mp3');

        const listener = new THREE.AudioListener();
        camera.add(listener);
        const audioLoader = new THREE.AudioLoader();

        const narrationSound = new THREE.Audio(listener);
        const envSound = new THREE.Audio(listener);
        const eatingSound = new THREE.Audio(listener);

        // Load Narration
        audioLoader.load(`../../assets/sounds/TranslationAR/${narrationFile}`, (buffer) => {
            narrationSound.setBuffer(buffer);
            narrationSound.setVolume(1.0);
        });

        // Load Crickets
        audioLoader.load('../../assets/sounds/Scene1sound/crickets.mp3', (buffer) => {
            envSound.setBuffer(buffer);
            envSound.setLoop(true);
            envSound.setVolume(0.4);
        });

        // --- BAHAGIAN KRITIKAL: EATING SOUND ---
        // Saya tukar cara loading untuk kesan ralat
        audioLoader.load('../../assets/sounds/Scene1sound/eating.mp3', 
            (buffer) => {
                console.log("DEBUG: Fail eating.mp3 berjaya di-load!");
                eatingSound.setBuffer(buffer);
                eatingSound.setLoop(true);
                eatingSound.setVolume(0.1);
            },
            undefined,
            (err) => {
                console.error("DEBUG: Gagal load eating.mp3. Mencuba eating.wav...");
                // Jika .mp3 gagal, cuba .wav secara automatik
                audioLoader.load('../../assets/sounds/Scene1sound/eating.wav', (bufferWav) => {
                    eatingSound.setBuffer(bufferWav);
                    eatingSound.setLoop(true);
                    eatingSound.setVolume(1.0);
                });
            }
        );

        anchor.onTargetFound = () => {
            console.log("Target Found!");
            THREE.AudioContext.getContext().resume().then(() => {
                if (narrationSound.buffer && !narrationSound.isPlaying) narrationSound.play();
                if (envSound.buffer && !envSound.isPlaying) envSound.play();
                
                // Paksa mainkan eating sound
                if (eatingSound.buffer && !eatingSound.isPlaying) {
                    eatingSound.play();
                }
            });
        };

        anchor.onTargetLost = () => {
            if (narrationSound.isPlaying) narrationSound.pause();
            if (envSound.isPlaying) envSound.pause();
            if (eatingSound.isPlaying) eatingSound.pause();
        };

        // --- RAYCASTER (KLIK) ---
        window.addEventListener('click', () => {
            // Memastikan audio context sentiasa aktif selepas klik
            if (THREE.AudioContext.getContext().state === 'suspended') {
                THREE.AudioContext.getContext().resume();
            }
        });

        const clock = new THREE.Clock();
        renderer.setAnimationLoop(() => {
            const delta = clock.getDelta();
            if (mixer) mixer.update(delta);
            renderer.render(scene, camera);
        });

        await mindarThree.start();
    };

    start();
});