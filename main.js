import { gsap } from 'gsap';

// --- Initialization ---
document.addEventListener('DOMContentLoaded', () => {
    initHeader();
    initRevealObserver();
    initHeroAnimations();
    initVideoModal();
    initMicroAnimations();
});

// --- Sticky Header ---
function initHeader() {
    const header = document.querySelector('.header');
    window.addEventListener('scroll', () => {
        if (window.scrollY > 50) {
            header.classList.add('scrolled');
        } else {
            header.classList.remove('scrolled');
        }
    });
}

// --- Reveal on Scroll ---
function initRevealObserver() {
    const revealElements = document.querySelectorAll('[data-reveal]');
    
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('revealed');
                observer.unobserve(entry.target);
            }
        });
    }, {
        threshold: 0.1,
        rootMargin: '0px 0px -50px 0px'
    });

    revealElements.forEach(el => observer.observe(el));
}

// --- Hero Animations ---
function initHeroAnimations() {
    const tl = gsap.timeline({ defaults: { ease: 'power4.out', duration: 1.2 } });

    tl.from('.hero-text .section-label', { y: 30, opacity: 0 }, 0.2)
      .from('.hero-text h1', { y: 50, opacity: 0, stagger: 0.1 }, 0.4)
      .from('.hero-text p', { y: 30, opacity: 0 }, 0.6)
      .from('.hero-btns', { y: 30, opacity: 0 }, 0.8)
      .from('.hero-visual', { x: 50, scale: 0.9, opacity: 0, duration: 1.8 }, 0.4);

    // Floating Animation for Hero Visual
    gsap.to('.hero-visual', {
        y: 20,
        duration: 3,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut'
    });
}

// --- Micro Animations ---
function initMicroAnimations() {
    // Magnetic Buttons
    const buttons = document.querySelectorAll('.btn');
    buttons.forEach(btn => {
        btn.addEventListener('mousemove', (e) => {
            const rect = btn.getBoundingClientRect();
            const x = e.clientX - rect.left - rect.width / 2;
            const y = e.clientY - rect.top - rect.height / 2;

            gsap.to(btn, {
                x: x * 0.3,
                y: y * 0.3,
                duration: 0.3,
                ease: 'power2.out'
            });
        });

        btn.addEventListener('mouseleave', () => {
            gsap.to(btn, {
                x: 0,
                y: 0,
                duration: 0.5,
                ease: 'elastic.out(1, 0.3)'
            });
        });
    });

    // Card Tilt Effect
    const cards = document.querySelectorAll('.service-card, .pricing-card');
    cards.forEach(card => {
        card.addEventListener('mousemove', (e) => {
            const rect = card.getBoundingClientRect();
            const x = (e.clientX - rect.left) / rect.width - 0.5;
            const y = (e.clientY - rect.top) / rect.height - 0.5;

            gsap.to(card, {
                rotateY: x * 10,
                rotateX: -y * 10,
                transformPerspective: 1000,
                duration: 0.5,
                ease: 'power2.out'
            });
        });

        card.addEventListener('mouseleave', () => {
            gsap.to(card, {
                rotateY: 0,
                rotateX: 0,
                duration: 0.8,
                ease: 'power4.out'
            });
        });
    });
}

// --- Video Modal ---
function initVideoModal() {
    const modal = document.getElementById('video-modal');
    const iframe = document.getElementById('modal-iframe');
    const closeBtn = document.querySelector('.modal-close');
    const videoCards = document.querySelectorAll('.video-card');

    videoCards.forEach(card => {
        card.addEventListener('click', () => {
            const videoUrl = card.getAttribute('data-video');
            if (videoUrl) {
                // Extract Video ID
                let videoId = '';
                if (videoUrl.includes('shorts/')) {
                    videoId = videoUrl.split('shorts/')[1].split('?')[0];
                } else if (videoUrl.includes('v=')) {
                    videoId = videoUrl.split('v=')[1].split('&')[0];
                } else if (videoUrl.includes('youtu.be/')) {
                    videoId = videoUrl.split('youtu.be/')[1].split('?')[0];
                }

                if (videoId) {
                    const embedUrl = `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0&playsinline=1&modestbranding=1`;
                    iframe.src = embedUrl;
                    modal.classList.add('open');
                    document.body.style.overflow = 'hidden';
                } else {
                    console.error('Could not parse YouTube ID from:', videoUrl);
                }
            }
        });
    });

    const closeModal = () => {
        modal.classList.remove('open');
        iframe.src = '';
        document.body.style.overflow = '';
    };

    closeBtn?.addEventListener('click', closeModal);
    modal?.addEventListener('click', (e) => {
        if (e.target === modal) closeModal();
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeModal();
    });
}
