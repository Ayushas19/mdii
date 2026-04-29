import * as THREE from 'three';
import { gsap } from 'gsap';
import { initLoader } from './loader.js';

console.log('🚗 Wheelers PDI — init');

/* ══════════════════════════════════════
   DEVICE DETECTION
══════════════════════════════════════ */
const isMobile = /Android|iPhone|iPad|iPod|Opera Mini|IEMobile/i.test(navigator.userAgent)
    || window.innerWidth < 768;
const isLowPerf = isMobile || (navigator.hardwareConcurrency <= 4);

/* ══════════════════════════════════════
   GLOBAL BACKGROUND CAR (scroll-rotated)
══════════════════════════════════════ */
let bgCarGroup, bgCarRenderer, bgCarScene, bgCarCamera;
let bgScrollY = 0;
let bgTicking = false;
let isModalOpen = false; // Flag to pause animations

function initBgCar() {
    const canvas = document.getElementById('bg-car-canvas');
    if (!canvas) return;

    bgCarRenderer = new THREE.WebGLRenderer({
        canvas,
        antialias: !isLowPerf,
        alpha: true,
        powerPreference: 'low-power', // Default to low-power for background
    });
    // Limit pixel ratio on mobile to save GPU
    bgCarRenderer.setPixelRatio(isMobile ? 1 : Math.min(window.devicePixelRatio, 1.5));
    bgCarRenderer.setSize(window.innerWidth, window.innerHeight);
    bgCarRenderer.setClearColor(0x000000, 0);

    bgCarScene = new THREE.Scene();
    bgCarCamera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.1, 500);
    bgCarCamera.position.set(0, 1.5, isMobile ? 9 : 10);

    // Simplified lighting on mobile
    bgCarScene.add(new THREE.AmbientLight(0xffffff, 0.35));
    const greenL = new THREE.PointLight(0x00e676, 2.5, 25);
    greenL.position.set(4, 4, 4);
    bgCarScene.add(greenL);
    if (!isLowPerf) {
        const rimL = new THREE.DirectionalLight(0x00e676, 1.2);
        rimL.position.set(-5, 3, -4);
        bgCarScene.add(rimL);
    }

    bgCarGroup = buildCarModel();
    bgCarScene.add(bgCarGroup);

    // Scroll tracking — passive listener for performance
    function onScroll() {
        bgScrollY = window.scrollY;
        if (!bgTicking) {
            requestAnimationFrame(updateBgRotation);
            bgTicking = true;
        }
    }

    function updateBgRotation() {
        bgTicking = false;
        const maxScroll = document.body.scrollHeight - window.innerHeight;
        const progress = Math.min(bgScrollY / maxScroll, 1);
        if (bgCarGroup) {
            bgCarGroup.rotation.y = progress * Math.PI * 4;
            bgCarGroup.rotation.x = Math.sin(progress * Math.PI * 2) * 0.15;
        }
        if (bgCarCamera) {
            bgCarCamera.position.z = (isMobile ? 9 : 10) - progress * 1.8;
        }
    }

    window.addEventListener('scroll', onScroll, { passive: true });

    // Touch scroll for mobile (additional sensitivity)
    let touchStartY = 0;
    window.addEventListener('touchstart', (e) => {
        touchStartY = e.touches[0].clientY;
    }, { passive: true });
    window.addEventListener('touchmove', () => {
        // scroll event fires from window.scrollY, already handled above
        onScroll();
    }, { passive: true });

    // Resize - Throttled
    let resizeTimeout;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimeout);
        resizeTimeout = setTimeout(() => {
            bgCarCamera.aspect = window.innerWidth / window.innerHeight;
            bgCarCamera.updateProjectionMatrix();
            bgCarRenderer.setSize(window.innerWidth, window.innerHeight);
        }, 150);
    });

    // Animate — throttle on low-perf devices + Visibility check
    let lastBgFrame = 0;
    const bgFps = isLowPerf ? 30 : 60;
    const bgInterval = 1000 / bgFps;
    
    // Intersection Observer for the background canvas
    let isBgVisible = true;
    const bgObserver = new IntersectionObserver((entries) => {
        isBgVisible = entries[0].isIntersecting;
    }, { threshold: 0 });
    bgObserver.observe(canvas);

    function bgAnimate(timestamp) {
        requestAnimationFrame(bgAnimate);
        if (!isBgVisible || document.hidden || isModalOpen) return; // SKIP RENDER if modal open
        
        if (timestamp - lastBgFrame < bgInterval) return;
        lastBgFrame = timestamp;
        
        // Gentle idle rotation
        if (bgCarGroup) bgCarGroup.rotation.y += isLowPerf ? 0.0002 : 0.0004;
        bgCarRenderer.render(bgCarScene, bgCarCamera);
    }
    requestAnimationFrame(bgAnimate);
}

/* ══════════════════════════════════════
   CAR MODEL BUILDER
══════════════════════════════════════ */
function buildCarModel() {
    const group = new THREE.Group();

    const bodyMat = new THREE.MeshPhysicalMaterial({
        color: 0x1a2e1a,
        metalness: 0.92,
        roughness: 0.08,
        clearcoat: isLowPerf ? 0 : 1.0,
        clearcoatRoughness: 0.05,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0x0a1a0a,
        transparent: true,
        opacity: 0.3,
        metalness: 0.1,
        roughness: 0.05,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
        color: 0x777777,
        metalness: 1.0,
        roughness: 0.05,
    });
    const tyreM = new THREE.MeshStandardMaterial({ color: 0x0d0d0d, roughness: 0.9 });
    const rimM = new THREE.MeshPhysicalMaterial({
        color: 0x00e676,
        metalness: 0.95,
        roughness: 0.08,
        emissive: 0x00e676,
        emissiveIntensity: 0.55,
    });
    const ledMat = new THREE.MeshBasicMaterial({ color: 0x00e676 });
    const underbodyM = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 });

    // Chassis
    group.add(mkMesh(new THREE.BoxGeometry(2.2, 0.12, 5.0), underbodyM, [0, 0.08, 0]));
    // Main body
    group.add(mkMesh(new THREE.BoxGeometry(2.14, 0.5, 4.4), bodyMat, [0, 0.55, 0]));
    // Side panels
    group.add(mkMesh(new THREE.BoxGeometry(0.06, 0.42, 4.4), bodyMat, [1.07, 0.55, 0]));
    group.add(mkMesh(new THREE.BoxGeometry(0.06, 0.42, 4.4), bodyMat, [-1.07, 0.55, 0]));
    // Side skirts
    group.add(mkMesh(new THREE.BoxGeometry(0.08, 0.1, 3.5), chromeMat, [1.07, 0.26, 0]));
    group.add(mkMesh(new THREE.BoxGeometry(0.08, 0.1, 3.5), chromeMat, [-1.07, 0.26, 0]));
    // Cabin roof
    const cabin = mkMesh(new THREE.BoxGeometry(1.7, 0.62, 2.4), bodyMat, [0, 1.11, -0.15]);
    group.add(cabin);
    // Windshield
    group.add(mkMesh(new THREE.BoxGeometry(1.7, 0.52, 0.06), glassMat, [0, 1.1, 1.05]));
    group.add(mkMesh(new THREE.BoxGeometry(1.7, 0.52, 0.06), glassMat, [0, 1.1, -1.35]));
    group.add(mkMesh(new THREE.BoxGeometry(0.06, 0.42, 2.2), glassMat, [0.84, 1.1, -0.15]));
    group.add(mkMesh(new THREE.BoxGeometry(0.06, 0.42, 2.2), glassMat, [-0.84, 1.1, -0.15]));
    // Hood
    const hood = mkMesh(new THREE.BoxGeometry(2.14, 0.09, 1.2), bodyMat, [0, 0.825, 1.7]);
    hood.rotation.x = 0.12;
    group.add(hood);
    // Boot
    const boot = mkMesh(new THREE.BoxGeometry(2.14, 0.09, 0.9), bodyMat, [0, 0.82, -1.8]);
    boot.rotation.x = -0.12;
    group.add(boot);
    // Front fascia
    group.add(mkMesh(new THREE.BoxGeometry(2.14, 0.5, 0.09), bodyMat, [0, 0.52, 2.25]));
    // Spoiler
    group.add(mkMesh(new THREE.BoxGeometry(1.6, 0.07, 0.18), chromeMat, [0, 1.44, -1.28]));

    // DRL LEDs — chevron pair
    [-1, 1].forEach(side => {
        const x = side * 0.55;
        const rz = side > 0 ? 0.22 : -0.22;
        const d1 = mkMesh(new THREE.BoxGeometry(0.35, 0.024, 0.04), ledMat, [x, 0.89, 2.26]);
        d1.rotation.z = rz; group.add(d1);
        const d2 = mkMesh(new THREE.BoxGeometry(0.35, 0.024, 0.04), ledMat, [x, 0.82, 2.26]);
        d2.rotation.z = rz; group.add(d2);
    });
    // Rear LED bar
    group.add(mkMesh(new THREE.BoxGeometry(0.88, 0.04, 0.04), ledMat, [0, 0.82, -2.25]));

    // Wheels
    const wheelPositions = [
        [1.13, 0.42, 1.5], [-1.13, 0.42, 1.5],
        [1.13, 0.42, -1.5], [-1.13, 0.42, -1.5],
    ];
    const spokeCount = isLowPerf ? 5 : 6;
    wheelPositions.forEach(([wx, wy, wz]) => {
        const wg = new THREE.Group();
        wg.position.set(wx, wy, wz);
        // Tyre
        const tyre = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.2, 16), tyreM);
        tyre.rotation.z = Math.PI / 2;
        wg.add(tyre);
        // Rim
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.22, spokeCount), rimM);
        rim.rotation.z = Math.PI / 2;
        wg.add(rim);
        group.add(wg);
    });

    return group;
}

function mkMesh(geo, mat, pos) {
    const m = new THREE.Mesh(geo, mat);
    if (pos) m.position.set(...pos);
    return m;
}

/* ══════════════════════════════════════
   PARTICLE SYSTEM
══════════════════════════════════════ */
function initParticles() {
    const canvas = document.getElementById('particle-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    function resize() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }
    resize();

    const count = isMobile ? 30 : 80;

    class Particle {
        constructor() { this.reset(true); }
        reset(init = false) {
            this.x = Math.random() * canvas.width;
            this.y = init ? Math.random() * canvas.height : canvas.height + 5;
            this.size = Math.random() * 1.2 + 0.3;
            this.speedY = -(Math.random() * 0.4 + 0.08);
            this.speedX = (Math.random() - 0.5) * 0.18;
            this.alpha = Math.random() * 0.45 + 0.08;
            this.life = 0;
            this.maxLife = Math.random() * 220 + 100;
        }
        update() {
            this.x += this.speedX;
            this.y += this.speedY;
            this.life++;
            if (this.life > this.maxLife || this.y < -5) this.reset();
        }
        draw() {
            const p = this.life / this.maxLife;
            const a = this.alpha * (1 - Math.abs(p - 0.5) * 1.8);
            if (a <= 0) return;
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(0,230,118,${a.toFixed(3)})`;
            ctx.fill();
        }
    }

    const particles = Array.from({ length: count }, () => new Particle());

    // Throttle on low-perf
    let lastPFrame = 0;
    const pFps = isLowPerf ? 24 : 60;
    const pInterval = 1000 / pFps;

    function animate(ts) {
        requestAnimationFrame(animate);
        if (document.hidden || isModalOpen) return; // Stop when tab inactive or modal open
        if (ts - lastPFrame < pInterval) return;
        lastPFrame = ts;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        particles.forEach(p => { p.update(); p.draw(); });
    }
    requestAnimationFrame(animate);

    window.addEventListener('resize', resize, { passive: true });
}

/* ══════════════════════════════════════
   REVEAL ON SCROLL (IntersectionObserver)
══════════════════════════════════════ */
function initRevealObserver() {
    const obs = new IntersectionObserver((entries) => {
        entries.forEach((entry, i) => {
            if (entry.isIntersecting) {
                const delay = Number(entry.target.dataset.revealDelay || i * 0.08);
                entry.target.style.transitionDelay = delay + 's';
                entry.target.classList.add('revealed');
                obs.unobserve(entry.target);
            }
        });
    }, { threshold: 0.12 });

    document.querySelectorAll('[data-reveal]').forEach((el, i) => {
        el.dataset.revealDelay = (i % 4) * 0.1;
        obs.observe(el);
    });
}

/* ══════════════════════════════════════
   HERO ANIMATIONS
══════════════════════════════════════ */
function initHeroAnimations() {
    const tl = gsap.timeline({ delay: 0.15 });

    // Reveal each h1 line by lifting reveal-line
    tl.to('.reveal-line', {
        y: 0,
        duration: 1.0,
        ease: 'power4.out',
        stagger: 0.12,
    });
    tl.to('.hero-badge',  { opacity: 1, y: 0, duration: 0.75, ease: 'power3.out' }, 0.1);
    tl.to('.hero-sub',    { opacity: 1, y: 0, duration: 0.75, ease: 'power3.out' }, 0.45);
    tl.to('.hero-btns',   { opacity: 1, y: 0, duration: 0.75, ease: 'power3.out' }, 0.62);
    tl.to('.hero-stats',  { opacity: 1, y: 0, duration: 0.75, ease: 'power3.out' }, 0.78);
    tl.to('.floating-car',{ opacity: 1, duration: 1.1, ease: 'power2.out' }, 0.3);

    // Stat counters
    document.querySelectorAll('.stat-num').forEach(el => {
        const target = parseInt(el.dataset.target, 10) || 0;
        gsap.to({ val: 0 }, {
            val: target,
            duration: 2,
            delay: 1.1,
            ease: 'power2.out',
            onUpdate: function () {
                el.textContent = Math.floor(this.targets()[0].val).toLocaleString();
            }
        });
    });
}

/* ══════════════════════════════════════
   STICKY HEADER
══════════════════════════════════════ */
function initHeader() {
    const header = document.querySelector('.header');
    window.addEventListener('scroll', () => {
        header.classList.toggle('scrolled', window.scrollY > 60);
    }, { passive: true });

    const ham = document.getElementById('hamburger');
    const mobileNav = document.getElementById('mobile-nav');
    if (ham && mobileNav) {
        ham.addEventListener('click', () => {
            const open = ham.classList.toggle('open');
            mobileNav.classList.toggle('open', open);
            document.body.style.overflow = open ? 'hidden' : '';
        });
        mobileNav.querySelectorAll('a').forEach(a => {
            a.addEventListener('click', () => {
                ham.classList.remove('open');
                mobileNav.classList.remove('open');
                document.body.style.overflow = '';
            });
        });
    }
}

/* ══════════════════════════════════════
   CARD TILT (desktop only)
══════════════════════════════════════ */
function initCardTilt() {
    if (isMobile) return; // Skip on touch devices
    document.querySelectorAll('.glass-card').forEach(card => {
        card.addEventListener('mousemove', (e) => {
            const r = card.getBoundingClientRect();
            const dx = (e.clientX - r.left - r.width / 2) / r.width;
            const dy = (e.clientY - r.top - r.height / 2) / r.height;
            gsap.to(card, {
                rotateY: dx * 7,
                rotateX: -dy * 7,
                transformPerspective: 900,
                duration: 0.35,
                ease: 'power2.out',
            });
        });
        card.addEventListener('mouseleave', () => {
            gsap.to(card, { rotateY: 0, rotateX: 0, duration: 0.55, ease: 'power2.out' });
        });
    });
}

/* ══════════════════════════════════════
   BUTTON RIPPLE
══════════════════════════════════════ */
function initButtonEffects() {
    // Inject ripple keyframe once
    const st = document.createElement('style');
    st.textContent = `@keyframes rippleAnim { to { transform: scale(80); opacity: 0; } }`;
    document.head.appendChild(st);

    document.querySelectorAll('.btn-car, .play-btn-main').forEach(btn => {
        btn.addEventListener('pointerdown', (e) => {
            const body = btn.querySelector('.btn-car-body') || btn.querySelector('.play-icon');
            if (!body) return;
            const r = body.getBoundingClientRect();
            const ripple = document.createElement('span');
            ripple.style.cssText = `
                position:absolute;border-radius:50%;
                width:6px;height:6px;background:rgba(255,255,255,0.6);
                left:${e.clientX - r.left - 3}px;top:${e.clientY - r.top - 3}px;
                transform:scale(0);pointer-events:none;z-index:10;
                animation:rippleAnim 0.55s ease-out forwards;
            `;
            body.appendChild(ripple);
            setTimeout(() => ripple.remove(), 620);
        });

        // Magnetic effect — desktop only
        if (!isMobile) {
            btn.addEventListener('mousemove', (e) => {
                const r = btn.getBoundingClientRect();
                const dx = e.clientX - r.left - r.width / 2;
                const dy = e.clientY - r.top - r.height / 2;
                gsap.to(btn, { x: dx * 0.18, y: dy * 0.18, duration: 0.3, ease: 'power2.out' });
            });
            btn.addEventListener('mouseleave', () => {
                gsap.to(btn, { x: 0, y: 0, duration: 0.5, ease: 'elastic.out(1, 0.5)' });
            });
        }
    });
}

/* ══════════════════════════════════════
   VIDEO SYSTEM (Modal & Gallery)
══════════════════════════════════════ */
function initVideoSystem() {
    const modal = document.getElementById('video-modal');
    const modalVideo = document.getElementById('modal-video');
    const modalIframe = document.getElementById('modal-iframe');
    const videoContainer = modal?.querySelector('.video-container');
    const modalClose = document.getElementById('modal-close');
    const modalOverlay = modal?.querySelector('.modal-overlay');
    if (!modal || !modalVideo) return;

    function openModal(src) {
        if (!src) return;
        
        // Check if it's a YouTube link
        const isYouTube = src.includes('youtube.com') || src.includes('youtu.be');
        
        if (isYouTube) {
            console.log('🔗 Loading YouTube Embed:', src);
            
            // Transform YouTube Short URL to Embed URL
            let embedUrl = src;
            if (src.includes('/shorts/')) {
                embedUrl = src.replace('/shorts/', '/embed/') + '?autoplay=1&rel=0';
            } else if (src.includes('watch?v=')) {
                embedUrl = src.replace('watch?v=', 'embed/') + '?autoplay=1&rel=0';
            }
            
            // Show iframe, hide video
            modalVideo.style.display = 'none';
            modalIframe.style.display = 'block';
            modalIframe.src = embedUrl;
            
            // Adjust container for vertical Shorts if needed
            if (src.includes('/shorts/')) {
                videoContainer?.classList.add('is-vertical');
            } else {
                videoContainer?.classList.remove('is-vertical');
            }
            
            isModalOpen = true;
            modal.classList.add('open');
            document.body.style.overflow = 'hidden';
            return;
        }

        // Local Video Logic (Fallback)
        modalIframe.style.display = 'none';
        modalVideo.style.display = 'block';
        videoContainer?.classList.remove('is-vertical');
        
        const encodedSrc = encodeURI(src);
        console.log('🎥 Video System — Loading local video:', encodedSrc);
        isModalOpen = true;

        // Reset video state
        modalVideo.pause();
        modalVideo.currentTime = 0;
        
        // Ensure modal is visible before playback
        modal.classList.add('open');
        document.body.style.overflow = 'hidden';

        // Set up event listeners BEFORE setting src to avoid race conditions
        const startPlayback = () => {
            console.log('✅ Video System — Ready to play');
            modalVideo.muted = true; 
            
            const playPromise = modalVideo.play();
            if (playPromise !== undefined) {
                playPromise.then(() => {
                    setTimeout(() => { modalVideo.muted = false; }, 200);
                }).catch(err => {
                    modalVideo.muted = true;
                    modalVideo.play().catch(e => console.error('❌ Video System failed:', e));
                });
            }
            modalVideo.removeEventListener('canplay', startPlayback);
        };

        modalVideo.addEventListener('canplay', startPlayback);
        modalVideo.onerror = (e) => {
            alert('Error loading video: ' + encodedSrc);
        };

        modalVideo.src = encodedSrc;
        modalVideo.load();
    }

    function closeModal() {
        isModalOpen = false;
        modal.classList.remove('open');
        document.body.style.overflow = '';
        
        // Stop local video
        modalVideo.pause();
        modalVideo.src = '';
        modalVideo.load();
        
        // Stop iframe
        modalIframe.src = '';
    }

    modalClose?.addEventListener('click', closeModal);
    modalOverlay?.addEventListener('click', closeModal);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

    // Dynamic listeners for all video triggers
    document.querySelectorAll('[data-video]').forEach(el => {
        el.addEventListener('click', (e) => {
            const src = el.getAttribute('data-video');
            if (src) {
                e.preventDefault();
                openModal(src);
            }
        });
    });
}


/* ══════════════════════════════════════
   MOBILE: section entrance via CSS
══════════════════════════════════════ */
function initMobileSectionAnims() {
    if (!isMobile) return;
    // Cards get stagger via IntersectionObserver in initRevealObserver
    // Adding touch-only: cards get a subtle scale pulse on entry
    const style = document.createElement('style');
    style.textContent = `
        @media (max-width: 640px) {
            [data-reveal].revealed {
                animation: cardEntryMob 0.5s var(--ease-out) both;
            }
            @keyframes cardEntryMob {
                0%   { opacity: 0; transform: translateY(20px) scale(0.97); }
                100% { opacity: 1; transform: translateY(0) scale(1); }
            }
        }
    `;
    document.head.appendChild(style);
}

/* ══════════════════════════════════════
   BOOT (called after loader completes)
══════════════════════════════════════ */

/* ══════════════════════════════════════════
   HIGHWAY CANVAS RENDERER (Featured)
══════════════════════════════════════════ */
function initHighwayCanvas() {
    const canvas = document.getElementById('highway-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf, running = false;
    let W, H;

    const LANES = 5;
    const dashes = [];       // { x, y, speed }
    const streetLights = []; // { x, side }
    const stars = [];

    function resize() {
        const rect = canvas.parentElement.getBoundingClientRect();
        W = canvas.width  = rect.width;
        H = canvas.height = rect.height;
        buildScene();
    }

    function buildScene() {
        stars.length = 0;
        for (let i = 0; i < 120; i++) {
            stars.push({
                x: Math.random() * W,
                y: Math.random() * H * 0.55,
                r: Math.random() * 1.2 + 0.3,
                a: Math.random()
            });
        }
        dashes.length = 0;
        for (let l = 0; l < LANES; l++) {
            for (let n = 0; n < 6; n++) {
                dashes.push({
                    lane: l,
                    x: (n / 5) * W * 1.4 - W * 0.2,
                    speed: 4 + l * 0.5
                });
            }
        }
        streetLights.length = 0;
        for (let i = 0; i < 5; i++) {
            streetLights.push({ x: (i / 4) * W, side: i % 2 });
        }
    }

    // Horizon line Y position
    function horizonY() { return H * 0.45; }

    // Road vanishing point (perspective)
    function vp() { return { x: W * 0.35, y: horizonY() }; }

    function drawSky() {
        const grad = ctx.createLinearGradient(0, 0, 0, horizonY());
        grad.addColorStop(0, '#02040a');
        grad.addColorStop(0.6, '#050d1a');
        grad.addColorStop(1, '#0a1a10');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, horizonY());
    }

    function drawStars(t) {
        stars.forEach(s => {
            const flicker = 0.5 + 0.5 * Math.sin(t * 0.002 + s.x);
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(255,255,255,${s.a * flicker})`;
            ctx.fill();
        });
    }

    function drawMoon() {
        const mx = W * 0.78, my = H * 0.12, mr = 28;
        const grad = ctx.createRadialGradient(mx, my, 0, mx, my, mr);
        grad.addColorStop(0, 'rgba(200,230,200,0.95)');
        grad.addColorStop(0.7, 'rgba(180,220,180,0.7)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.beginPath();
        ctx.arc(mx, my, mr, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();
        // moon glow halo
        ctx.beginPath();
        ctx.arc(mx, my, mr * 2.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0,255,136,0.04)';
        ctx.fill();
    }

    function drawRoad() {
        const hy = horizonY();
        const p = vp();
        // Road surface
        const roadGrad = ctx.createLinearGradient(0, hy, 0, H);
        roadGrad.addColorStop(0, '#1a1a1a');
        roadGrad.addColorStop(1, '#101010');
        ctx.fillStyle = roadGrad;
        ctx.beginPath();
        ctx.moveTo(0, H);
        ctx.lineTo(W, H);
        ctx.lineTo(p.x + W * 0.12, hy);
        ctx.lineTo(p.x - W * 0.12, hy);
        ctx.closePath();
        ctx.fill();

        // Road edge glow
        ctx.strokeStyle = 'rgba(0,255,136,0.15)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, H);
        ctx.lineTo(p.x - W * 0.12, hy);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(W, H);
        ctx.lineTo(p.x + W * 0.12, hy);
        ctx.stroke();
    }

    let dashOffset = 0;
    function drawDashes(t) {
        const hy = horizonY();
        const p = vp();
        dashOffset = (dashOffset + 3) % 120;

        for (let l = 1; l < LANES; l++) {
            const ratio = l / LANES;
            // perspective: bottom x spread, top converges to vp
            const bx = p.x - W * 0.12 + ratio * W * 0.24;
            // Draw dashes along this lane edge
            for (let n = 0; n < 7; n++) {
                const progress = ((n / 6) + dashOffset / 120) % 1;
                const y = hy + progress * (H - hy);
                const perspRatio = (y - hy) / (H - hy);
                const x = p.x + (bx - p.x) * perspRatio;
                const dashH = 12 + perspRatio * 20;
                const dashW = 1 + perspRatio * 2;
                ctx.fillStyle = `rgba(255,255,255,${0.2 + perspRatio * 0.4})`;
                ctx.fillRect(x - dashW / 2, y - dashH / 2, dashW, dashH);
            }
        }
    }

    // Car state: drives from vanishing point (horizon) toward bottom (viewer)
    const car = { progress: 0.0, speed: 0.004 };

    function drawCar(t) {
        car.progress += car.speed;
        if (car.progress > 1.05) car.progress = 0.0;

        const p = vp();
        const hy = horizonY();
        const progress = car.progress;

        // perspective: y goes from horizon to bottom
        const cy = hy + progress * (H - hy);
        // x follows the road center with slight sway
        const cx = p.x + (p.x * 0.08 - p.x * 0.08) * (1 - progress);
        // scale: tiny at horizon, full-size at bottom
        const scale = 0.15 + progress * 1.1;
        // alpha: fade in from horizon
        const alpha = Math.min(1, progress * 3);

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(cx, cy);
        ctx.scale(scale, scale);

        // Headlight cone glow (car faces toward viewer so lights point down/out)
        const hlGrad = ctx.createRadialGradient(0, -20, 0, 0, -20, 80);
        hlGrad.addColorStop(0, 'rgba(255,255,180,0.45)');
        hlGrad.addColorStop(1, 'rgba(255,255,180,0)');
        ctx.fillStyle = hlGrad;
        ctx.fillRect(-80, -100, 160, 120);

        // Car body (front view — wide rectangle)
        ctx.fillStyle = '#111';
        ctx.strokeStyle = '#00ff88';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(-22, -15, 44, 28, 5);
        ctx.fill();
        ctx.stroke();

        // Roof / windshield
        ctx.beginPath();
        ctx.roundRect(-14, -28, 28, 16, 3);
        ctx.fill();
        ctx.stroke();

        // Left headlight
        ctx.fillStyle = 'rgba(255,255,160,0.95)';
        ctx.beginPath();
        ctx.roundRect(-21, -12, 10, 7, 2);
        ctx.fill();

        // Right headlight
        ctx.beginPath();
        ctx.roundRect(11, -12, 10, 7, 2);
        ctx.fill();

        // Grille
        ctx.strokeStyle = '#00ff88';
        ctx.lineWidth = 0.8;
        ctx.strokeRect(-8, -3, 16, 6);

        // Left wheel
        ctx.fillStyle = '#1a1a1a';
        ctx.strokeStyle = '#00ff88';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(-30, 8, 10, 14, 2);
        ctx.fill();
        ctx.stroke();

        // Right wheel
        ctx.beginPath();
        ctx.roundRect(20, 8, 10, 14, 2);
        ctx.fill();
        ctx.stroke();

        // Neon underglow
        const neonGrad = ctx.createLinearGradient(-22, 13, 22, 13);
        neonGrad.addColorStop(0, 'transparent');
        neonGrad.addColorStop(0.5, 'rgba(0,255,136,0.5)');
        neonGrad.addColorStop(1, 'transparent');
        ctx.fillStyle = neonGrad;
        ctx.fillRect(-22, 12, 44, 5);

        ctx.restore();
    }

    function drawSilhouetteTrees() {
        // A few simple tree silhouettes on the left horizon
        [[W * 0.02, 0.42], [W * 0.06, 0.4], [W * 0.09, 0.44]].forEach(([tx, ty]) => {
            ctx.fillStyle = '#0a0e0a';
            ctx.beginPath();
            ctx.moveTo(tx, H * ty + 40);
            ctx.lineTo(tx - 10, H * ty + 40);
            ctx.lineTo(tx, H * ty - 10);
            ctx.closePath();
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(tx, H * ty + 40);
            ctx.lineTo(tx + 4, H * ty + 40);
            ctx.lineTo(tx + 2, H * ty - 20);
            ctx.lineTo(tx, H * ty - 20);
            ctx.closePath();
            ctx.fill();
        });
    }

    let lastT = 0;
    function render(t) {
        if (!running) return;
        raf = requestAnimationFrame(render);
        if (document.hidden || isModalOpen) return; // Stop when tab inactive or modal open
        // cap to ~30fps for performance
        if (t - lastT < 33) return;
        lastT = t;

        ctx.clearRect(0, 0, W, H);
        drawSky();
        drawStars(t);
        drawMoon();
        drawSilhouetteTrees();
        drawRoad();
        drawDashes(t);
        drawCar(t);
    }

    // IntersectionObserver: pause when off-screen
    const obs = new IntersectionObserver(entries => {
        if (entries[0].isIntersecting) {
            running = true;
            raf = requestAnimationFrame(render);
        } else {
            running = false;
            cancelAnimationFrame(raf);
        }
    }, { threshold: 0.1 });
    obs.observe(canvas);

    resize();
    let resizeT;
    window.addEventListener('resize', () => {
        clearTimeout(resizeT);
        resizeT = setTimeout(resize, 200);
    });

    // Click to open video — delegate to the central video system
    canvas.parentElement.addEventListener('click', () => {
        const src = canvas.parentElement.dataset.video;
        if (src) {
            // Dispatch a custom event that initVideoSystem listens to,
            // or simply trigger the hero-video-trigger click path
            const heroTrigger = document.getElementById('hero-video-trigger');
            if (heroTrigger) heroTrigger.click();
        }
    });
}


/* ══════════════════════════════════════════
   HERO CANVAS RENDERER — Cinematic Night Road
══════════════════════════════════════════ */
function initHeroCarCanvas() {
    const frame = document.getElementById('hero-car-canvas');
    if (!frame) return;
    const canvas = frame;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let W, H, raf, running = false;
    const stars = [];
    let carProgress = 0;
    let dashOff = 0;
    let t0 = 0;

    function resize() {
        const rect = canvas.parentElement.getBoundingClientRect();
        W = canvas.width  = Math.round(rect.width  * (window.devicePixelRatio || 1));
        H = canvas.height = Math.round(rect.height * (window.devicePixelRatio || 1));
        canvas.style.width  = rect.width  + 'px';
        canvas.style.height = rect.height + 'px';
        ctx.scale(window.devicePixelRatio || 1, window.devicePixelRatio || 1);
        buildStars();
    }

    function buildStars() {
        stars.length = 0;
        const rw = W / (window.devicePixelRatio || 1);
        const rh = H / (window.devicePixelRatio || 1);
        for (let i = 0; i < 100; i++) {
            stars.push({
                x: Math.random() * rw,
                y: Math.random() * rh * 0.5,
                r: Math.random() * 1.3 + 0.3,
                a: Math.random() * 0.8 + 0.2,
                flick: Math.random() * Math.PI * 2
            });
        }
    }

    // CSS pixel dimensions
    function rw() { return W / (window.devicePixelRatio || 1); }
    function rh() { return H / (window.devicePixelRatio || 1); }
    function hy()  { return rh() * 0.42; }
    function vx()  { return rw() * 0.5;  }

    function drawSky(t) {
        const g = ctx.createLinearGradient(0, 0, 0, hy());
        g.addColorStop(0, '#01020a');
        g.addColorStop(0.5, '#04091a');
        g.addColorStop(1, '#081510');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, rw(), hy());
    }

    function drawStars(t) {
        stars.forEach(s => {
            const flicker = 0.6 + 0.4 * Math.sin(t * 0.0015 + s.flick);
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(255,255,255,${s.a * flicker})`;
            ctx.fill();
        });
    }

    function drawMoon() {
        const mx = rw() * 0.82, my = rh() * 0.1, mr = rw() * 0.055;
        // Glow halo
        const halo = ctx.createRadialGradient(mx, my, 0, mx, my, mr * 3.5);
        halo.addColorStop(0, 'rgba(0,255,136,0.12)');
        halo.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(mx, my, mr * 3.5, 0, Math.PI * 2);
        ctx.fill();
        // Moon disc
        const moon = ctx.createRadialGradient(mx - mr * 0.2, my - mr * 0.2, 0, mx, my, mr);
        moon.addColorStop(0, 'rgba(220,240,220,0.95)');
        moon.addColorStop(0.75, 'rgba(190,220,200,0.8)');
        moon.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = moon;
        ctx.beginPath();
        ctx.arc(mx, my, mr, 0, Math.PI * 2);
        ctx.fill();
    }

    function drawDistantCity() {
        const baseY = hy();
        const buildings = [
            [vx()-rw()*0.25, 0.18], [vx()-rw()*0.18, 0.24], [vx()-rw()*0.10, 0.15],
            [vx()+rw()*0.08, 0.20], [vx()+rw()*0.16, 0.14], [vx()+rw()*0.24, 0.22]
        ];
        buildings.forEach(([bx, h]) => {
            const bh = rh() * h;
            const bw = rw() * 0.04;
            ctx.fillStyle = 'rgba(5,10,15,0.9)';
            ctx.fillRect(bx - bw/2, baseY - bh, bw, bh);
            // window lights
            for (let wy = baseY - bh + 4; wy < baseY - 4; wy += 7) {
                for (let wx = bx - bw/2 + 3; wx < bx + bw/2 - 3; wx += 7) {
                    if (Math.random() > 0.5) {
                        ctx.fillStyle = `rgba(255,230,120,${Math.random() * 0.4 + 0.1})`;
                        ctx.fillRect(wx, wy, 3, 4);
                    }
                }
            }
        });
    }

    function drawRoad() {
        const h = hy(), vp_x = vx();
        // Asphalt
        const rg = ctx.createLinearGradient(0, h, 0, rh());
        rg.addColorStop(0, '#151515');
        rg.addColorStop(1, '#0d0d0d');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.moveTo(0, rh());
        ctx.lineTo(rw(), rh());
        ctx.lineTo(vp_x + rw() * 0.14, h);
        ctx.lineTo(vp_x - rw() * 0.14, h);
        ctx.closePath();
        ctx.fill();

        // Edge lines glowing green
        ctx.shadowColor = '#00ff88';
        ctx.shadowBlur = 8;
        ctx.strokeStyle = 'rgba(0,255,136,0.25)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, rh()); ctx.lineTo(vp_x - rw() * 0.14, h); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(rw(), rh()); ctx.lineTo(vp_x + rw() * 0.14, h); ctx.stroke();
        ctx.shadowBlur = 0;
    }

    function drawDashes(t) {
        dashOff = (dashOff + 2.5) % 110;
        const h = hy(), vp_x = vx();
        for (let n = 0; n < 8; n++) {
            const prog = ((n / 7) + dashOff / 110) % 1;
            const y = h + prog * (rh() - h);
            const scl = (y - h) / (rh() - h);
            const x = vp_x;
            const dw = 1 + scl * 3;
            const dh = 8 + scl * 18;
            ctx.fillStyle = `rgba(255,255,255,${0.12 + scl * 0.4})`;
            ctx.fillRect(x - dw/2, y - dh/2, dw, dh);
        }
    }

    function drawStreetlights() {
        const h = hy();
        const lights = [rw() * 0.18, rw() * 0.82];
        lights.forEach((lx, i) => {
            const side = i === 0 ? -1 : 1;
            // Pole
            ctx.strokeStyle = '#3a3a3a';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(lx, rh());
            ctx.lineTo(lx, h + rh() * 0.06);
            ctx.stroke();
            // Arm
            ctx.beginPath();
            ctx.moveTo(lx, h + rh() * 0.06);
            ctx.lineTo(lx - side * rw() * 0.04, h + rh() * 0.02);
            ctx.stroke();
            // Lamp glow
            ctx.shadowColor = 'rgba(255,240,140,0.9)';
            ctx.shadowBlur = 15;
            ctx.fillStyle = 'rgba(255,240,140,0.9)';
            ctx.beginPath();
            ctx.arc(lx - side * rw() * 0.04, h + rh() * 0.02, 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;

            // Cone of light on road
            const coneTip = { x: lx - side * rw() * 0.04, y: h + rh() * 0.02 };
            const coneG = ctx.createRadialGradient(coneTip.x, coneTip.y, 0, coneTip.x, coneTip.y, rh() * 0.35);
            coneG.addColorStop(0, 'rgba(255,240,140,0.08)');
            coneG.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = coneG;
            ctx.fillRect(0, h, rw(), rh() - h);
        });
    }

    function drawCar(t) {
        carProgress += 0.0035;
        if (carProgress > 1.06) carProgress = 0.0;

        const p = carProgress;
        const h = hy();
        const cy = h + p * (rh() - h);
        const cx = vx();
        const scale = 0.12 + p * 1.05;
        const alpha = Math.min(1, p * 4) * Math.max(0, 1 - (p - 0.9) * 8);

        if (alpha <= 0) return;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(cx, cy);
        ctx.scale(scale, scale);

        // Headlight beam glow (cone toward viewer)
        const hlG = ctx.createRadialGradient(0, -25, 0, 0, -25, 120);
        hlG.addColorStop(0, 'rgba(255,255,180,0.5)');
        hlG.addColorStop(1, 'rgba(255,255,180,0)');
        ctx.fillStyle = hlG;
        ctx.fillRect(-120, -120, 240, 180);

        // Body
        ctx.shadowColor = '#00ff88';
        ctx.shadowBlur = 12 * scale;
        ctx.fillStyle = '#0e0e0e';
        ctx.strokeStyle = '#00ff88';
        ctx.lineWidth = 1.5 / scale;
        ctx.beginPath();
        ctx.roundRect(-28, -18, 56, 32, 6);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;

        // Roof
        ctx.beginPath();
        ctx.roundRect(-17, -32, 34, 17, 4);
        ctx.fill();
        ctx.stroke();

        // Windshield (subtle blue tint)
        ctx.fillStyle = 'rgba(30,60,100,0.5)';
        ctx.beginPath();
        ctx.roundRect(-14, -30, 28, 14, 3);
        ctx.fill();

        // Left headlight
        ctx.shadowColor = 'rgba(255,255,180,1)';
        ctx.shadowBlur = 15;
        ctx.fillStyle = 'rgba(255,255,160,0.95)';
        ctx.beginPath();
        ctx.roundRect(-27, -15, 13, 8, 2);
        ctx.fill();

        // Right headlight
        ctx.beginPath();
        ctx.roundRect(14, -15, 13, 8, 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        // Grille
        ctx.strokeStyle = '#00ff88';
        ctx.lineWidth = 0.8 / scale;
        ctx.strokeRect(-10, -4, 20, 7);
        // Grille lines
        for (let i = -7; i <= 7; i += 7) {
            ctx.beginPath();
            ctx.moveTo(i, -4);
            ctx.lineTo(i, 3);
            ctx.stroke();
        }

        // Wheels
        [[-36, 10], [36, 10]].forEach(([wx, wy]) => {
            ctx.fillStyle = '#1a1a1a';
            ctx.strokeStyle = '#00ff88';
            ctx.lineWidth = 1.2 / scale;
            ctx.beginPath();
            ctx.roundRect(wx - 8, wy - 2, 16, 14, 3);
            ctx.fill();
            ctx.stroke();
        });

        // Neon underglow bar
        const ug = ctx.createLinearGradient(-28, 14, 28, 14);
        ug.addColorStop(0, 'transparent');
        ug.addColorStop(0.5, 'rgba(0,255,136,0.6)');
        ug.addColorStop(1, 'transparent');
        ctx.fillStyle = ug;
        ctx.fillRect(-28, 13, 56, 5);

        ctx.restore();
    }

    let lastT = 0;
    function render(t) {
        if (!running) return;
        raf = requestAnimationFrame(render);
        if (document.hidden || isModalOpen) return; // Stop when tab inactive or modal open
        if (t - lastT < 40) return; // ~25fps cap for this background canvas
        lastT = t;

        ctx.clearRect(0, 0, rw(), rh());
        drawSky(t);
        drawStars(t);
        drawMoon();
        drawDistantCity();
        drawRoad();
        drawDashes(t);
        drawStreetlights();
        drawCar(t);
    }

    // Pause when off-screen
    const obs = new IntersectionObserver(entries => {
        if (entries[0].isIntersecting) {
            running = true;
            raf = requestAnimationFrame(render);
        } else {
            running = false;
            cancelAnimationFrame(raf);
        }
    }, { threshold: 0.1 });
    obs.observe(canvas.parentElement);

    resize();
    let rt;
    window.addEventListener('resize', () => {
        clearTimeout(rt);
        rt = setTimeout(() => { ctx.setTransform(1,0,0,1,0,0); resize(); }, 250);
    });
}

function bootApp() {
    initHeader();
    initHeroAnimations();
    initRevealObserver();
    initCardTilt();
    initButtonEffects();
    initMobileSectionAnims();
    initVideoSystem();
    initHighwayCanvas();
    initHeroCarCanvas();
}

/* ══════════════════════════════════════
   LOADER FLOW
══════════════════════════════════════ */
// Start bg effects immediately (loader sits on top)
initParticles();
initBgCar();

const safetyTimer = setTimeout(forceReveal, 7000);

function forceReveal() {
    clearTimeout(safetyTimer);
    const loaderEl = document.getElementById('loader-container');
    const mainEl   = document.getElementById('main-content');
    if (!loaderEl || !mainEl) return;
    gsap.to(loaderEl, {
        opacity: 0, duration: 0.65,
        onComplete: () => {
            loaderEl.style.display = 'none';
            mainEl.style.display = 'block';
            gsap.to(mainEl, { opacity: 1, duration: 1 });
            bootApp();
        }
    });
}

initLoader(
    // onProgress
    (progress) => {
        const fill = document.querySelector('.progress-fill');
        const pct  = document.querySelector('.progress-percent');
        const glow = document.querySelector('.progress-glow');
        if (fill) fill.style.width = (progress * 100) + '%';
        if (pct)  pct.textContent  = Math.floor(progress * 100) + '%';
        if (glow) glow.style.opacity = progress > 0.04 ? 1 : 0;
    },
    // onComplete
    () => {
        clearTimeout(safetyTimer);
        const loaderEl = document.getElementById('loader-container');
        const mainEl   = document.getElementById('main-content');
        if (!loaderEl || !mainEl) return;
        gsap.to(loaderEl, {
            opacity: 0, duration: 0.85, ease: 'power2.inOut',
            onComplete: () => {
                loaderEl.style.display = 'none';
                mainEl.style.display = 'block';
                gsap.fromTo(mainEl, { opacity: 0 }, { opacity: 1, duration: 1.1 });
                bootApp();
            }
        });
    }
);

// Skip button
document.getElementById('skip-loader')?.addEventListener('click', forceReveal);
// Show skip after 3s
setTimeout(() => {
    const skip = document.getElementById('skip-loader');
    if (skip) skip.style.display = 'inline-block';
}, 3000);
