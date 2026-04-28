import * as THREE from 'three';
import { gsap } from 'gsap';

/*
 * initLoader(onProgress, onComplete)
 *   onProgress(0..1)  — called every tick
 *   onComplete()      — called once assembly finishes
 */
export function initLoader(onProgress, onComplete) {
    console.log('🚗 Loader init');

    const isMobile = window.innerWidth < 640;
    const canvas = document.querySelector('#loader-canvas');
    if (!canvas) { onComplete && onComplete(); return; }

    const canvasH = Math.min(window.innerHeight * (isMobile ? 0.62 : 0.72), 500);

    const renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: !isMobile,
        alpha: true,
        powerPreference: isMobile ? 'low-power' : 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1 : 2));
    renderer.setSize(window.innerWidth, canvasH);
    renderer.setClearColor(0x000000, 0);

    // Update canvas CSS height too
    canvas.style.height = canvasH + 'px';

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, window.innerWidth / canvasH, 0.1, 200);
    camera.position.set(0, 1.8, isMobile ? 6.5 : 5.5);
    camera.lookAt(0, 0.5, 0);

    // ── LIGHTING ──
    const ambL = new THREE.AmbientLight(0xffffff, 0.25);
    scene.add(ambL);

    const greenKey = new THREE.PointLight(0x00e676, 4, 20);
    greenKey.position.set(3, 4, 4);
    scene.add(greenKey);

    const rimL = new THREE.DirectionalLight(0x00e676, 2);
    rimL.position.set(-6, 2, -3);
    scene.add(rimL);

    const topL = new THREE.DirectionalLight(0xffffff, 0.5);
    topL.position.set(0, 8, 0);
    scene.add(topL);

    // ── GROUND GLOW PLANE ──
    const groundGeo = new THREE.PlaneGeometry(10, 10);
    const groundMat = new THREE.MeshStandardMaterial({
        color: 0x000000,
        roughness: 0.1,
        metalness: 1.0,
        transparent: true,
        opacity: 0.6,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.05;
    scene.add(ground);

    // ── MATERIALS ──
    const bodyMat = new THREE.MeshPhysicalMaterial({
        color: 0x1a3d1a,
        metalness: 0.95, roughness: 0.06,
        clearcoat: 1.0, clearcoatRoughness: 0.04,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0x0a150a, transparent: true, opacity: 0.35,
        metalness: 0.1, roughness: 0.05,
    });
    const chromeMat = new THREE.MeshPhysicalMaterial({
        color: 0x888888, metalness: 1.0, roughness: 0.04, clearcoat: 1.0,
    });
    const ledMat = new THREE.MeshBasicMaterial({ color: 0x00e676 });
    const tyreM = new THREE.MeshStandardMaterial({ color: 0x0a0a0a });
    const rimM = new THREE.MeshPhysicalMaterial({
        color: 0x00e676, metalness: 0.95, roughness: 0.08,
        emissive: 0x00e676, emissiveIntensity: 0.7,
    });
    const underbodyM = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 });

    // ── BUILD CAR PARTS (scattered initially) ──
    const carGroup = new THREE.Group();
    scene.add(carGroup);

    function makePart(geometry, material, targetPos, targetRot) {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.userData.target = {
            px: targetPos.x || 0, py: targetPos.y || 0, pz: targetPos.z || 0,
            rx: targetRot?.x || 0, ry: targetRot?.y || 0, rz: targetRot?.z || 0,
        };
        // Shatter out positions
        mesh.position.set(
            (Math.random() - 0.5) * 14,
            Math.random() * 10 + 3,
            (Math.random() - 0.5) * 14,
        );
        mesh.rotation.set(
            Math.random() * Math.PI * 2,
            Math.random() * Math.PI * 2,
            Math.random() * Math.PI * 2,
        );
        carGroup.add(mesh);
        return mesh;
    }

    const parts = [];

    // Chassis
    parts.push(makePart(
        new THREE.BoxGeometry(2.2, 0.12, 5.0), underbodyM,
        { y: 0.08 }
    ));
    // Main body
    parts.push(makePart(
        new THREE.BoxGeometry(2.14, 0.5, 4.4), bodyMat,
        { y: 0.55 }
    ));
    // Side L
    parts.push(makePart(new THREE.BoxGeometry(0.06, 0.42, 4.4), bodyMat, { x: 1.07, y: 0.55 }));
    // Side R
    parts.push(makePart(new THREE.BoxGeometry(0.06, 0.42, 4.4), bodyMat, { x: -1.07, y: 0.55 }));
    // Cabin
    parts.push(makePart(new THREE.BoxGeometry(1.7, 0.62, 2.4), bodyMat, { y: 1.11, z: -0.15 }));
    // Windshield
    parts.push(makePart(new THREE.BoxGeometry(1.7, 0.55, 0.06), glassMat, { y: 1.1, z: 1.05 }));
    // Rear glass
    parts.push(makePart(new THREE.BoxGeometry(1.7, 0.55, 0.06), glassMat, { y: 1.1, z: -1.35 }));
    // Hood
    parts.push(makePart(new THREE.BoxGeometry(2.14, 0.09, 1.2), bodyMat, { y: 0.825, z: 1.7 }, { x: 0.12 }));
    // Boot
    parts.push(makePart(new THREE.BoxGeometry(2.14, 0.09, 0.9), bodyMat, { y: 0.82, z: -1.8 }, { x: -0.12 }));
    // Front fascia
    parts.push(makePart(new THREE.BoxGeometry(2.14, 0.5, 0.09), bodyMat, { y: 0.52, z: 2.25 }));
    // Rear LED bar
    parts.push(makePart(new THREE.BoxGeometry(0.9, 0.04, 0.04), ledMat, { y: 0.82, z: -2.25 }));
    // Spoiler
    parts.push(makePart(new THREE.BoxGeometry(1.6, 0.07, 0.18), chromeMat, { y: 1.44, z: -1.28 }));
    // DRL L
    parts.push(makePart(new THREE.BoxGeometry(0.35, 0.025, 0.04), ledMat, { x: 0.55, y: 0.88, z: 2.26 }, { z: 0.22 }));
    // DRL R
    parts.push(makePart(new THREE.BoxGeometry(0.35, 0.025, 0.04), ledMat, { x: -0.55, y: 0.88, z: 2.26 }, { z: -0.22 }));

    // Wheels
    const wheelPos = [
        { x: 1.13, z: 1.5 }, { x: -1.13, z: 1.5 },
        { x: 1.13, z: -1.5 }, { x: -1.13, z: -1.5 },
    ];
    wheelPos.forEach(p => {
        // Tyre
        parts.push(makePart(
            new THREE.CylinderGeometry(0.42, 0.42, 0.2, 24), tyreM,
            { x: p.x, y: 0.42, z: p.z }, { z: Math.PI / 2 }
        ));
        // Rim
        parts.push(makePart(
            new THREE.CylinderGeometry(0.3, 0.3, 0.22, 6), rimM,
            { x: p.x, y: 0.42, z: p.z }, { z: Math.PI / 2 }
        ));
    });

    // ── GSAP ASSEMBLY TIMELINE ──
    const tl = gsap.timeline({
        onUpdate: () => {
            const p = tl.progress();
            onProgress && onProgress(p);
        },
        onComplete: () => {
            console.log('✅ Loader assembly complete');
            setTimeout(() => onComplete && onComplete(), 400);
        }
    });

    parts.forEach((part, i) => {
        const t = part.userData.target;
        const delay = i * 0.06;
        tl.to(part.position, {
            x: t.px, y: t.py, z: t.pz,
            duration: 1.8, ease: 'power3.out'
        }, delay);
        tl.to(part.rotation, {
            x: t.rx, y: t.ry, z: t.rz,
            duration: 1.8, ease: 'power3.out'
        }, delay);
    });

    // Add total duration buffer so timeline is 4–5sec
    tl.to({}, { duration: 0.5 });

    // ── Slow idle rotation of assembled car ──
    gsap.to(carGroup.rotation, {
        y: Math.PI * 2,
        duration: 7,
        repeat: -1,
        ease: 'none',
        delay: 2.2,
    });

    // ── RENDER LOOP ──
    let isFinished = false;
    function loaderAnimate() {
        if (isFinished) return;
        requestAnimationFrame(loaderAnimate);
        renderer.render(scene, camera);
    }
    loaderAnimate();

    function cleanup() {
        isFinished = true;
        renderer.dispose();
        scene.traverse(obj => {
            if (obj.geometry) obj.geometry.dispose();
            if (obj.material) {
                if (Array.isArray(obj.material)) {
                    obj.material.forEach(m => m.dispose());
                } else {
                    obj.material.dispose();
                }
            }
        });
    }

    // ── RESIZE - Throttled ──
    let resizeTimeout;
    const onResize = () => {
        clearTimeout(resizeTimeout);
        resizeTimeout = setTimeout(() => {
            const h = Math.min(window.innerHeight * (window.innerWidth < 640 ? 0.62 : 0.72), 500);
            camera.aspect = window.innerWidth / h;
            camera.updateProjectionMatrix();
            renderer.setSize(window.innerWidth, h);
            canvas.style.height = h + 'px';
        }, 150);
    };
    window.addEventListener('resize', onResize);

    // Update onComplete to call cleanup
    const originalOnComplete = onComplete;
    onComplete = () => {
        cleanup();
        window.removeEventListener('resize', onResize);
        originalOnComplete && originalOnComplete();
    };
}
