import { loadGLTF } from "../../libs/loader.js";
const THREE = window.MINDAR.IMAGE.THREE;

document.addEventListener('DOMContentLoaded', () => {
    let mixer = null;
    let actions = {}; 
    let currentMainAction = null; 

    const initializeMindAR = () => {
        return new window.MINDAR.IMAGE.MindARThree({
            container: document.querySelector("#ar-container"),
            imageTargetSrc: '../../assets/targets/scene4tompulalanggoi.mind',
        });
    };

    const addLighting = (scene) => {
        const ambientLight = new THREE.AmbientLight(0x443355, 0.7); 
        scene.add(ambientLight);
        const sunLight = new THREE.DirectionalLight(0xffaa33, 1.8);
        sunLight.position.set(5, 3, 2); 
        scene.add(sunLight);
        const rimLight = new THREE.DirectionalLight(0xffcc88, 0.6);
        rimLight.position.set(-5, 2, -2);
        scene.add(rimLight);
    };

    const start = async () => {
        const mindarThree = initializeMindAR();
        const { renderer, scene, camera } = mindarThree;

        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.1; 
        addLighting(scene);
        
        const gltf = await loadGLTF('../../assets/models/scene4.glb');
        gltf.scene.scale.set(0.1, 0.1, 0.1);
        gltf.scene.position.set(0, -0.4, 0);
        const anchor = mindarThree.addAnchor(0);
        anchor.group.add(gltf.scene);

        // --- ANIMASI ---
        mixer = new THREE.AnimationMixer(gltf.scene);
        gltf.animations.forEach((clip) => {
            const action = mixer.clipAction(clip);
            actions[clip.name] = action;
            if (!clip.name.toLowerCase().includes('looking')) {
                action.play();
                if (clip.name.toLowerCase().includes('angry')) currentMainAction = action;
            }
        });

        // --- SISTEM AUDIO ---
        const listener = new THREE.AudioListener();
        camera.add(listener);
        const audioLoader = new THREE.AudioLoader();

        const setupAudio = (path, volume = 1.0, loop = false) => {
            const sound = new THREE.Audio(listener);
            audioLoader.load(path, (buffer) => {
                sound.setBuffer(buffer);
                sound.setVolume(volume);
                sound.setLoop(loop);
            });
            return sound;
        };

        const urlParams = new URLSearchParams(window.location.search);
        const lang = urlParams.get('lang') || 'bm';
        const narrationFile = lang === 'en' ? 'en scene 4.mp3' : 'bm scene 4.mp3';

        // Load semua audio
        const narrationSound = setupAudio(`../../assets/sounds/TranslationAR/${narrationFile}`, 2.5);
        const envSound = setupAudio('../../assets/sounds/scene4sound/bg_scene4.mp3', 1.0, true);
        const laughSound = setupAudio('../../assets/sounds/scene4sound/laugh.mp3', 1.2, false);
        
        // TAMBAHAN: Audio Evening
        const eveningSound = setupAudio('../../assets/sounds/scene4sound/evening.mp3', 0.8, true);

        anchor.onTargetFound = () => {
            THREE.AudioContext.getContext().resume().then(() => {
                // Senarai audio untuk dimainkan
                const soundsToPlay = [narrationSound, envSound, eveningSound];
                
                soundsToPlay.forEach(s => {
                    if (s.buffer && !s.isPlaying) s.play();
                });
                
                // Laugh dimainkan secara berasingan kerana loop: false
                if (laughSound.buffer && !laughSound.isPlaying) laughSound.play();
            });
        };

        anchor.onTargetLost = () => {
            // Hentikan/Pause semua audio apabila target hilang
            [narrationSound, envSound, eveningSound].forEach(s => {
                if (s.isPlaying) s.pause();
            });
            
            if (laughSound.isPlaying) laughSound.stop();
        };

        // --- INTERAKSI KLIK ---
        window.addEventListener('click', (event) => {
            const raycaster = new THREE.Raycaster();
            const mouse = new THREE.Vector2();
            mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
            mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
            raycaster.setFromCamera(mouse, camera);
            const intersects = raycaster.intersectObjects(gltf.scene.children, true);

            if (intersects.length > 0) {
                const lookingKey = Object.keys(actions).find(n => n.toLowerCase().includes('looking'));
                const lookingAction = actions[lookingKey];
                if (lookingAction) {
                    lookingAction.reset().setLoop(THREE.LoopOnce).play();
                    if (currentMainAction) {
                        lookingAction.crossFadeFrom(currentMainAction, 0.4, true);
                        setTimeout(() => {
                            currentMainAction.enabled = true;
                            currentMainAction.fadeIn(0.4).play();
                        }, (lookingAction.getClip().duration * 1000) - 400);
                    }
                }
            }
        });

        const clock = new THREE.Clock();
        renderer.setAnimationLoop(() => {
            if (mixer) mixer.update(clock.getDelta());
            renderer.render(scene, camera);
        });

        await mindarThree.start();
    };
    start();
});