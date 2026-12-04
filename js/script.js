// ── initial background setup ──
const initBg = () => {
    if (window.innerWidth <= 1024) {
        document.body.classList.add('bg-sp');
    } else {
        document.body.classList.add('bg-pc');
    }
};
initBg();

const IS_EN = document.documentElement.lang.startsWith('en');
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const SPLASH_SEEN_KEY = 'rcd-splash-seen';
const hasSeenSplash = (() => {
    try { return sessionStorage.getItem(SPLASH_SEEN_KEY) === '1'; } catch (e) { return false; }
})();
const skipIntro = new URLSearchParams(window.location.search).has('skipIntro') || hasSeenSplash;

// スクロール禁止はJSが動くときだけ付ける（JS失敗時にスクロール不能にならないように）
if (skipIntro) {
    const splash = document.getElementById('splash');
    if (splash) splash.style.display = 'none';
} else {
    document.body.classList.add('no-scroll');
}

// ── mobile navigation (hamburger) ──
const siteNav = document.querySelector('nav');
const navToggle = document.querySelector('.nav-toggle');
const navMenu = document.getElementById('nav-menu');
const mobileNavQuery = window.matchMedia('(max-width: 620px)');

const setNavOpen = (open) => {
    if (!siteNav || !navToggle) return;
    siteNav.classList.toggle('is-open', open);
    navToggle.setAttribute('aria-expanded', String(open));
    navToggle.setAttribute('aria-label', IS_EN ? (open ? 'Close menu' : 'Open menu') : (open ? 'メニューを閉じる' : 'メニューを開く'));
};

if (siteNav && navToggle && navMenu) {
    siteNav.classList.add('nav-enhanced');
    navToggle.hidden = false;
    setNavOpen(false);

    navToggle.addEventListener('click', () => {
        setNavOpen(!siteNav.classList.contains('is-open'));
    });
    navMenu.addEventListener('click', (event) => {
        if (event.target.closest('a')) setNavOpen(false);
    });
    document.addEventListener('click', (event) => {
        if (siteNav.classList.contains('is-open') && !siteNav.contains(event.target)) setNavOpen(false);
    });
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && siteNav.classList.contains('is-open')) {
            setNavOpen(false);
            navToggle.focus();
        }
    });
    // メニューを閉じたままTabで隠れたリンクに入らないよう、閉じたら外へ出たときも閉じる
    navMenu.addEventListener('focusout', (event) => {
        if (mobileNavQuery.matches && !siteNav.contains(event.relatedTarget)) setNavOpen(false);
    });
    const onNavQueryChange = () => { if (!mobileNavQuery.matches) setNavOpen(false); };
    if (mobileNavQuery.addEventListener) mobileNavQuery.addEventListener('change', onNavQueryChange);
    else if (mobileNavQuery.addListener) mobileNavQuery.addListener(onNavQueryChange);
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
const lightboxBackground = [document.querySelector('main'), siteNav, document.querySelector('footer'), document.querySelector('.skip-link')].filter(Boolean);
let lightboxReturnFocus = null;

const isLightboxOpen = () => Boolean(lightbox && lightbox.classList.contains('active'));

// srcset のうち一番大きい画像を拡大表示に使う
const largestSrc = (img) => {
    const candidates = (img.getAttribute('srcset') || '')
        .split(',')
        .map((entry) => entry.trim().split(/\s+/))
        .filter((parts) => parts[0])
        .map(([url, width]) => ({ url, width: parseInt(width, 10) || 0 }));
    if (!candidates.length) return img.currentSrc || img.src;
    return candidates.sort((a, b) => b.width - a.width)[0].url;
};

const setBackgroundInert = (inert) => {
    lightboxBackground.forEach((el) => {
        if (inert) el.setAttribute('inert', '');
        else el.removeAttribute('inert');
    });
};

const closeLightbox = () => {
    if (!isLightboxOpen()) return;
    lightbox.classList.remove('active');
    lightbox.setAttribute('aria-hidden', 'true');
    setBackgroundInert(false);
    document.body.classList.remove('no-scroll');
    if (lightboxReturnFocus && typeof lightboxReturnFocus.focus === 'function') {
        lightboxReturnFocus.focus({ preventScroll: true });
    }
    lightboxReturnFocus = null;
};

const openLightbox = (item) => {
    if (!lightbox || !lightboxImg) return;
    const img = item.querySelector('img');
    if (img) {
        lightboxImg.src = largestSrc(img);
        lightboxImg.alt = img.alt;
    }
    lightboxReturnFocus = item;
    lightbox.classList.add('active');
    lightbox.setAttribute('aria-hidden', 'false');
    setBackgroundInert(true);
    document.body.classList.add('no-scroll');
    lightboxClose?.focus();
};

galleryItems.forEach((item, index) => {
    item.setAttribute('role', 'button');
    item.setAttribute('tabindex', '0');
    item.setAttribute('aria-label', IS_EN ? `View screenshot ${index + 1}` : `スクリーンショット ${index + 1} を拡大表示`);

    item.addEventListener('click', () => openLightbox(item));
    item.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            openLightbox(item);
        }
    });
});

lightboxClose?.addEventListener('click', closeLightbox);
lightbox?.addEventListener('click', (e) => {
    if (e.target === lightbox) closeLightbox();
});

document.addEventListener('keydown', (e) => {
    if (!isLightboxOpen()) return;
    if (e.key === 'Escape') {
        closeLightbox();
    } else if (e.key === 'Tab') {
        // フォーカスをダイアログ内（閉じるボタン）に閉じ込める
        e.preventDefault();
        lightboxClose?.focus();
    }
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
// 全画像の load を待たず、DOM 構築完了＋ロゴ準備（最大1.2秒）で開始する
const startSplash = () => {
    const splash = document.getElementById('splash');
    const splashLogo = document.querySelector('.splash-logo');
    const splashImg = document.querySelector('.splash-logo-img');

    if (!splash || !splashLogo || skipIntro) {
        if (splash) splash.classList.add('loaded');
        document.body.classList.remove('no-scroll');
        return;
    }

    const logoReady = splashImg && typeof splashImg.decode === 'function'
        ? splashImg.decode().catch(() => {})
        : Promise.resolve();
    const timeout = new Promise((resolve) => setTimeout(resolve, 1200));

    Promise.race([logoReady, timeout]).then(() => {
        setTimeout(() => {
            splashLogo.classList.add('show');
        }, prefersReducedMotion ? 0 : 250);

        setTimeout(() => {
            splash.classList.add('loaded');
            document.body.classList.remove('no-scroll');
            try { sessionStorage.setItem(SPLASH_SEEN_KEY, '1'); } catch (e) { /* ignore */ }
        }, prefersReducedMotion ? 0 : 2200);
    });
};

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startSplash);
} else {
    startSplash();
}

// ── YouTube: クリックで iframe を読み込む ──
document.querySelectorAll('.yt-facade').forEach((facade) => {
    const videoId = facade.dataset.videoId;
    const thumb = facade.querySelector('.yt-thumb');

    // maxresdefault が無い動画は 120x90 のダミー画像が返るので hqdefault に切替
    thumb?.addEventListener('load', () => {
        if (thumb.naturalWidth <= 120) {
            thumb.src = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
        }
    }, { once: true });
    thumb?.addEventListener('error', () => { thumb.style.visibility = 'hidden'; }, { once: true });

    facade.addEventListener('click', () => {
        const iframe = document.createElement('iframe');
        iframe.src = `https://www.youtube.com/embed/${videoId}?autoplay=1`;
        iframe.title = facade.dataset.title || 'YouTube video player';
        iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
        iframe.allowFullscreen = true;
        facade.replaceWith(iframe);
        iframe.focus();
    }, { once: true });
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
