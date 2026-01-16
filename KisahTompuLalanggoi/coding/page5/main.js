import { loadGLTF } from "../../libs/loader.js";
const THREE = window.MINDAR.IMAGE.THREE;

document.addEventListener('DOMContentLoaded', () => {
    let mixer = null;
    let actions = {}; 
    let mainActions = []; 
    
    let ambientLight, sunLight, rimLight;
    let isNight = false;

    // Rujukan Audio
    let narrationSound, nightSound, footstepsSound;

    const initializeMindAR = () => {
        return new window.MINDAR.IMAGE.MindARThree({
            container: document.querySelector("#ar-container"),
            imageTargetSrc: '../../assets/targets/scene5tompulalanggoi.mind',
        });
    };

    const setupLighting = (scene) => {
        ambientLight = new THREE.AmbientLight(0x443355, 0.7); 
        scene.add(ambientLight);
        sunLight = new THREE.DirectionalLight(0xffaa33, 1.8);
        sunLight.position.set(5, 3, 2); 
        scene.add(sunLight);
        rimLight = new THREE.DirectionalLight(0xffcc88, 0.6);
        rimLight.position.set(-5, 5, -5);
        scene.add(rimLight);
    };

    const toggleEnvironment = () => {
        if (!isNight) {
            ambientLight.color.setHex(0x111133);
            ambientLight.intensity = 0.6;
            sunLight.color.setHex(0x99bbff); 
            sunLight.intensity = 1.5;
            rimLight.color.setHex(0xffffff);
            
            if (nightSound && nightSound.buffer && !nightSound.isPlaying) {
                nightSound.play();
            }
            isNight = true;
        } else {
            ambientLight.color.setHex(0x443355);
            sunLight.color.setHex(0xffaa33);
            if (nightSound && nightSound.isPlaying) nightSound.pause();
            isNight = false;
        }
    };

    const start = async () => {
        const mindarThree = initializeMindAR();
        const { renderer, scene, camera } = mindarThree;

        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.0; 
        setupLighting(scene);
        
        const gltf = await loadGLTF('../../assets/models/scene5.glb');
        gltf.scene.scale.set(0.1, 0.1, 0.1);
        gltf.scene.position.set(0, -0.4, 0);
        const anchor = mindarThree.addAnchor(0);
        anchor.group.add(gltf.scene);

        mixer = new THREE.AnimationMixer(gltf.scene);
        gltf.animations.forEach((clip) => {
            const action = mixer.clipAction(clip);
            actions[clip.name] = action;
            if (clip.name.includes('Armature')) {
                if (!clip.name.toLowerCase().includes('dancing') && !clip.name.toLowerCase().includes('ketawa')) {
                    action.play();
                    mainActions.push(action);
                }
            }
        });

        // --- AUDIO SETTINGS ---
        const urlParams = new URLSearchParams(window.location.search);
        const selectedLang = urlParams.get('lang') || 'bm'; 
        let narrationFile = (selectedLang === 'en') ? 'en scene 5.mp3' : 'bm scene 5.mp3';

        const listener = new THREE.AudioListener();
        camera.add(listener);
        const audioLoader = new THREE.AudioLoader();

        // 1. Narration
        narrationSound = new THREE.Audio(listener);
        audioLoader.load(`../../assets/sounds/TranslationAR/${narrationFile}`, (buffer) => {
            narrationSound.setBuffer(buffer);
            narrationSound.setVolume(2.5); 
        });

        // 2. Night
        nightSound = new THREE.Audio(listener);
        audioLoader.load('../../assets/sounds/scene5sound/night.mp3', (buffer) => {
            nightSound.setBuffer(buffer);
            nightSound.setLoop(true);
            nightSound.setVolume(1.0);
        });

        // 3. Footsteps (Audio Baru)
        footstepsSound = new THREE.Audio(listener);
        audioLoader.load('../../assets/sounds/scene5sound/footstep.mp3', (buffer) => {
            footstepsSound.setBuffer(buffer);
            footstepsSound.setLoop(true); // Set true jika mahu bunyi berjalan terus menerus
            footstepsSound.setVolume(0.8);
        });

        anchor.onTargetFound = () => {
            THREE.AudioContext.getContext().resume().then(() => {
                if (narrationSound.buffer && !narrationSound.isPlaying) narrationSound.play();
                if (footstepsSound.buffer && !footstepsSound.isPlaying) footstepsSound.play();
                if (isNight && nightSound.buffer && !nightSound.isPlaying) nightSound.play();
            });
        };

        anchor.onTargetLost = () => {
            if (narrationSound.isPlaying) narrationSound.pause();
            if (nightSound.isPlaying) nightSound.pause();
            if (footstepsSound.isPlaying) footstepsSound.pause();
        };

        window.addEventListener('click', (event) => {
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
                const clickedObject = intersects[0].object;

                if (clickedObject.name.toLowerCase().includes('pokok') || clickedObject.name.toLowerCase().includes('tree')) {
                    toggleEnvironment();
                }

                const dancingKey = Object.keys(actions).find(n => n.toLowerCase().includes('dancing'));
                const ketawaKey = Object.keys(actions).find(n => n.toLowerCase().includes('ketawa'));
                
                if (dancingKey && ketawaKey) {
                    const dAct = actions[dancingKey];
                    const kAct = actions[ketawaKey];
                    dAct.reset().setLoop(THREE.LoopOnce).play();
                    kAct.reset().setLoop(THREE.LoopOnce).play();

                    mainActions.forEach(mAct => {
                        dAct.crossFadeFrom(mAct, 0.4, true);
                        kAct.crossFadeFrom(mAct, 0.4, true);
                        setTimeout(() => {
                            mAct.enabled = true;
                            mAct.fadeIn(0.4).play();
                        }, (dAct.getClip().duration * 1000) - 400);
                    });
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