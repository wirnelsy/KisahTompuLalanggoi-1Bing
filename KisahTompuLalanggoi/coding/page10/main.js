import { loadGLTF } from "../../libs/loader.js";
const THREE = window.MINDAR.IMAGE.THREE;

document.addEventListener('DOMContentLoaded', () => {
    let mixer = null;
    let actions = {}; 

    const initializeMindAR = () => {
        return new window.MINDAR.IMAGE.MindARThree({
            container: document.body,
            imageTargetSrc: '../../assets/targets/scene10tompulalanggoi.mind',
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

    const start = async () => {
        const mindarThree = initializeMindAR();
        const { renderer, scene, camera } = mindarThree;

        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 0.9; 

        addLighting(scene);
        const gltf = await loadGLTF('../../assets/models/scene10.glb');
        gltf.scene.scale.set(0.1, 0.1, 0.1);
        gltf.scene.position.set(0, -0.4, 0);
        
        const anchor = mindarThree.addAnchor(0);
        anchor.group.add(gltf.scene);

        // --- ANIMASI ---
        mixer = new THREE.AnimationMixer(gltf.scene);
        gltf.animations.forEach((clip) => {
            const action = mixer.clipAction(clip);
            actions[clip.name] = action;
            if (clip.name !== 'shock') {
                action.play();
            }
        });

        // --- SISTEM AUDIO RINGKAS ---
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
        const selectedLang = urlParams.get('lang') || 'bm'; 
        let narrationFile = (selectedLang === 'en') ? 'en scene 10.mp3' : 'bm scene 10.mp3';

        // Load Audio
        const narrationSound = setupAudio(`../../assets/sounds/TranslationAR/${narrationFile}`, 2.5);
        // Menggunakan fail crickets dari folder Scene1sound (atau tukar path jika anda copy fail itu ke folder lain)
        const cricketsSound = setupAudio('../../assets/sounds/Scene1sound/crickets.mp3', 0.5, true);

        anchor.onTargetFound = () => {
            THREE.AudioContext.getContext().resume().then(() => {
                if (narrationSound.buffer && !narrationSound.isPlaying) narrationSound.play();
                if (cricketsSound.buffer && !cricketsSound.isPlaying) cricketsSound.play();
            });
        };

        anchor.onTargetLost = () => {
            if (narrationSound.isPlaying) narrationSound.pause();
            if (cricketsSound.isPlaying) cricketsSound.pause();
        };

        // --- LOGIK KLIK (Shock Animation) ---
        window.addEventListener('click', (event) => {
            // Aktifkan audio context jika tersekat
            if (THREE.AudioContext.getContext().state === 'suspended') {
                THREE.AudioContext.getContext().resume();
            }

            const raycaster = new THREE.Raycaster();
            const mouse = new THREE.Vector2();
            mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
            mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

            raycaster.setFromCamera(mouse, camera);
            const intersects = raycaster.intersectObjects(gltf.scene.children, true);

            if (intersects.length > 0) {
                if (actions['shock']) {
                    const shockAction = actions['shock'];
                    const kidsAction = actions['kids']; 

                    shockAction.reset().setLoop(THREE.LoopOnce).play();
                    
                    if (kidsAction) {
                        shockAction.crossFadeFrom(kidsAction, 0.2, true);
                        setTimeout(() => {
                            kidsAction.enabled = true;
                            kidsAction.fadeIn(0.2).play();
                        }, (shockAction.getClip().duration * 1000) - 200);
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