// ── initial background setup ──
const initBg = () => {
    if (window.innerWidth <= 1024) {
        document.body.classList.add('bg-sp');
    } else {
        document.body.classList.add('bg-pc');
    }
};
initBg();

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const skipIntro = new URLSearchParams(window.location.search).has('skipIntro');

if (skipIntro) {
    const splash = document.getElementById('splash');
    if (splash) splash.style.display = 'none';
    document.body.classList.remove('no-scroll');
}

// ── scroll reveal ──
const revealObserverOptions = { threshold: 0.15 };
const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
        if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            observer.unobserve(entry.target);
        }
    });
}, revealObserverOptions);

document.querySelectorAll('.reveal').forEach((el, index) => {
    el.style.transitionDelay = prefersReducedMotion ? '0s' : `${(index % 4) * 0.08}s`;
    revealObserver.observe(el);
});

// ── cinematic gallery ──
const galleryTrack = document.querySelector('.screenshots-grid');
const galleryItems = Array.from(document.querySelectorAll('.screenshot-item'));
const galleryPrev = document.querySelector('.gallery-prev');
const galleryNext = document.querySelector('.gallery-next');
const galleryProgress = document.querySelector('.gallery-progress span');
let activeGalleryIndex = 0;
let galleryFrame = 0;

const updateGallery = () => {
    if (!galleryTrack || galleryItems.length === 0) return;

    const galleryCenter = galleryTrack.scrollLeft + (galleryTrack.clientWidth / 2);
    let closestDistance = Number.POSITIVE_INFINITY;

    galleryItems.forEach((item, index) => {
        const itemCenter = item.offsetLeft + (item.offsetWidth / 2);
        const distance = Math.abs(itemCenter - galleryCenter);

        if (distance < closestDistance) {
            closestDistance = distance;
            activeGalleryIndex = index;
        }
    });

    galleryItems.forEach((item, index) => {
        item.classList.toggle('is-active', index === activeGalleryIndex);
    });

    if (galleryPrev) galleryPrev.disabled = activeGalleryIndex === 0;
    if (galleryNext) galleryNext.disabled = activeGalleryIndex === galleryItems.length - 1;
    if (galleryProgress) {
        galleryProgress.style.transform = `scaleX(${(activeGalleryIndex + 1) / galleryItems.length})`;
    }
};

const scheduleGalleryUpdate = () => {
    window.cancelAnimationFrame(galleryFrame);
    galleryFrame = window.requestAnimationFrame(updateGallery);
};

const showGalleryItem = (index) => {
    const targetIndex = Math.max(0, Math.min(index, galleryItems.length - 1));
    galleryItems[targetIndex]?.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'nearest',
        inline: 'center'
    });
};

galleryPrev?.addEventListener('click', () => showGalleryItem(activeGalleryIndex - 1));
galleryNext?.addEventListener('click', () => showGalleryItem(activeGalleryIndex + 1));

galleryTrack?.addEventListener('scroll', scheduleGalleryUpdate, { passive: true });
galleryTrack?.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        showGalleryItem(activeGalleryIndex + (event.key === 'ArrowRight' ? 1 : -1));
    }
});

window.addEventListener('resize', scheduleGalleryUpdate, { passive: true });
window.requestAnimationFrame(updateGallery);

// ── hero fade on scroll ──
const heroContent = document.querySelector('.hero-content.pc-layout');
window.addEventListener('scroll', () => {
    if (!heroContent) return;
    const opacity = Math.max(1 - window.scrollY / 400, 0);
    heroContent.style.opacity = opacity.toString();
    heroContent.style.visibility = opacity === 0 ? 'hidden' : '';
}, { passive: true });

// ── lightbox ──
const lightbox = document.getElementById('lightbox');
const lightboxImg = document.getElementById('lightbox-img');
const lightboxClose = document.getElementById('lightbox-close');

const closeLightbox = () => {
    if (lightbox) {
        lightbox.classList.remove('active');
        lightbox.setAttribute('aria-hidden', 'true');
    }
    document.body.classList.remove('no-scroll');
};

document.querySelectorAll('.screenshot-item').forEach((item, index) => {
    item.setAttribute('role', 'button');
    item.setAttribute('tabindex', '0');
    item.setAttribute('aria-label', `スクリーンショット ${index + 1} を拡大表示`);

    const openLightbox = () => {
        const img = item.querySelector('img');
        if (img && lightboxImg) {
            lightboxImg.src = img.src;
            lightboxImg.alt = img.alt;
        }
        if (lightbox) {
            lightbox.classList.add('active');
            lightbox.setAttribute('aria-hidden', 'false');
            document.body.classList.add('no-scroll');
            lightboxClose?.focus();
        }
    };

    item.addEventListener('click', openLightbox);
    item.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            openLightbox();
        }
    });
});

if (lightboxClose) {
    lightboxClose.addEventListener('click', closeLightbox);
}

if (lightbox) {
    lightbox.addEventListener('click', (e) => {
        if (e.target === lightbox) closeLightbox();
    });
}

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeLightbox();
});

// ── smooth nav highlight ──
const sections = document.querySelectorAll('section[id]');
const navLinks = document.querySelectorAll('.nav-links a');

const updateNavigation = () => {
    let currentSectionId = '';
    sections.forEach((section) => {
        if (window.scrollY >= section.offsetTop - 120) {
            currentSectionId = section.id;
        }
    });

    navLinks.forEach((link) => {
        link.classList.toggle('active', link.getAttribute('href') === `#${currentSectionId}`);
    });

    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const progress = scrollable > 0 ? Math.min(window.scrollY / scrollable, 1) : 0;
    document.documentElement.style.setProperty('--scroll-progress', progress.toString());
};

window.addEventListener('scroll', updateNavigation, { passive: true });
updateNavigation();

// ── mobile background scroll ──
window.addEventListener('scroll', () => {
    if (window.innerWidth <= 1024) {
        const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
        if (maxScroll > 0) {
            const scrollRatio = Math.min(window.scrollY / window.innerHeight, 1);
            const startPosition = 6;
            const currentPosition = startPosition + (scrollRatio * 16);

            // bodyの直接書き換えをやめて、CSS変数に位置の数値を渡す
            document.documentElement.style.setProperty('--bg-pos-x', `${currentPosition}%`);
        }
    } else {
        document.documentElement.style.setProperty('--bg-pos-x', 'center');
    }
}, { passive: true });

// ── splash screen ──
window.addEventListener('load', () => {
    const splash = document.getElementById('splash');
    const splashLogo = document.querySelector('.splash-logo');

    if (splash && splashLogo) {
        if (skipIntro) {
            splash.classList.add('loaded');
            document.body.classList.remove('no-scroll');
            return;
        }

        setTimeout(() => {
            splashLogo.classList.add('show');
        }, prefersReducedMotion ? 0 : 250);

        setTimeout(() => {
            splash.classList.add('loaded');
            document.body.classList.remove('no-scroll');
        }, prefersReducedMotion ? 0 : 2200);
    } else {
        document.body.classList.remove('no-scroll');
    }
});

// ── breakpoint transition ──
const transitionOverlay = document.getElementById('transition-overlay');
let isMobileView = window.innerWidth <= 1024;

window.addEventListener('resize', () => {
    const currentIsMobile = window.innerWidth <= 1024;

    if (isMobileView !== currentIsMobile) {
        isMobileView = currentIsMobile;

        if (transitionOverlay) {
            transitionOverlay.classList.remove('animate');
            void transitionOverlay.offsetWidth;
            transitionOverlay.classList.add('animate');

            // 画面がストライプで完全に覆われるタイミングで背景クラスを切り替える
            setTimeout(() => {
                if (currentIsMobile) {
                    document.body.classList.add('bg-sp');
                    document.body.classList.remove('bg-pc');
                } else {
                    document.body.classList.add('bg-pc');
                    document.body.classList.remove('bg-sp');
                }
            }, 600);
        } else {
            // 要素が見つからない場合のフォールバック
            if (currentIsMobile) {
                document.body.classList.add('bg-sp');
                document.body.classList.remove('bg-pc');
            } else {
                document.body.classList.add('bg-pc');
                document.body.classList.remove('bg-sp');
            }
        }
    }
}, { passive: true });

// ── system videos: play only while visible ──
const systemVideos = document.querySelectorAll('.system-video');
if (systemVideos.length && !prefersReducedMotion && 'IntersectionObserver' in window) {
    const videoObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            const video = entry.target;
            if (entry.isIntersecting) {
                video.play().catch(() => {});
            } else {
                video.pause();
            }
        });
    }, { threshold: 0.35 });
    systemVideos.forEach((video) => videoObserver.observe(video));
} else {
    systemVideos.forEach((video) => { video.controls = true; });
}
