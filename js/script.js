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
const rootEl = document.documentElement;
// 「演出を減らす」スイッチ（OS設定とは別）。true のときは動きを止める
const isFxOff = () => rootEl.classList.contains('fx-off');
const motionOK = () => !prefersReducedMotion && !isFxOff();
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
// 幕が開くように出る画像は clip-path で隠れていて交差判定されないため、親要素で判定する
const revealTargets = new Map();
const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
        if (entry.isIntersecting) {
            observer.unobserve(entry.target);
            (revealTargets.get(entry.target) || []).forEach((el) => {
                el.classList.add('visible');
                // 出現後はホバー・傾きが遅れないよう、ずらし時間を外す
                setTimeout(() => { el.style.transitionDelay = ''; }, 1400);
            });
        }
    });
}, revealObserverOptions);

document.querySelectorAll('.reveal').forEach((el, index) => {
    const isWipe = el.matches('.system-media, .about-image-placeholder');
    // 幕開きは赤い線のアニメと同期させるため、ずらし時間を付けない
    el.style.transitionDelay = (!motionOK() || isWipe) ? '0s' : `${(index % 4) * 0.08}s`;
    const target = isWipe ? el.parentElement : el;
    if (!revealTargets.has(target)) revealTargets.set(target, []);
    revealTargets.get(target).push(el);
    revealObserver.observe(target);
});

// ── cinematic gallery ──
const galleryTrack = document.querySelector('.screenshots-grid');
const galleryItems = Array.from(document.querySelectorAll('.screenshot-item'));
const galleryPrev = document.querySelector('.gallery-prev');
const galleryNext = document.querySelector('.gallery-next');
const galleryProgress = document.querySelector('.gallery-progress span');
let activeGalleryIndex = 0;
let galleryFrame = 0;
let announcedGalleryIndex = 0;
let galleryUserMoved = false;
const galleryShell = document.querySelector('.gallery-shell');
const galleryStatus = document.createElement('p');
galleryStatus.className = 'visually-hidden';
galleryStatus.setAttribute('aria-live', 'polite');
galleryStatus.setAttribute('aria-atomic', 'true');
if (galleryShell) {
    galleryShell.setAttribute('role', 'region');
    galleryShell.setAttribute('aria-roledescription', IS_EN ? 'carousel' : 'カルーセル');
    galleryShell.setAttribute('aria-label', IS_EN ? 'Screenshots' : 'スクリーンショット');
    galleryShell.appendChild(galleryStatus);
}
const galleryAlt = (index) => (galleryItems[index]?.querySelector('img')?.alt || '').replace(/^(スクリーンショット|Screenshot)[:：]\s*/, '');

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
    // 送った後に「3 / 5枚目」を読み上げる（ページ読み込み直後は読まない）
    if (galleryUserMoved && activeGalleryIndex !== announcedGalleryIndex) {
        announcedGalleryIndex = activeGalleryIndex;
        const n = activeGalleryIndex + 1;
        const total = galleryItems.length;
        galleryStatus.textContent = IS_EN ? `Screenshot ${n} of ${total}: ${galleryAlt(activeGalleryIndex)}` : `スクリーンショット ${total}枚中${n}枚目：${galleryAlt(activeGalleryIndex)}`;
    }
};

const scheduleGalleryUpdate = () => {
    window.cancelAnimationFrame(galleryFrame);
    galleryFrame = window.requestAnimationFrame(updateGallery);
};

const showGalleryItem = (index) => {
    galleryUserMoved = true;
    const targetIndex = Math.max(0, Math.min(index, galleryItems.length - 1));
    galleryItems[targetIndex]?.scrollIntoView({
        behavior: motionOK() ? 'smooth' : 'auto',
        block: 'nearest',
        inline: 'center'
    });
};

galleryPrev?.addEventListener('click', () => showGalleryItem(activeGalleryIndex - 1));
galleryNext?.addEventListener('click', () => showGalleryItem(activeGalleryIndex + 1));

galleryTrack?.addEventListener('scroll', scheduleGalleryUpdate, { passive: true });
['pointerdown', 'wheel', 'touchstart'].forEach((type) => {
    galleryTrack?.addEventListener(type, () => { galleryUserMoved = true; }, { passive: true });
});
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
    item.setAttribute('aria-label', IS_EN ? `Enlarge screenshot ${index + 1}: ${galleryAlt(index)}` : `スクリーンショット ${index + 1} を拡大表示：${galleryAlt(index)}`);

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

// ── 画面の縁の赤い滲み（装飾。読み上げ対象外） ──
const fxVignette = document.createElement('div');
fxVignette.className = 'fx-vignette';
fxVignette.setAttribute('aria-hidden', 'true');
document.body.append(fxVignette);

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
        }, motionOK() ? 250 : 0);

        setTimeout(() => {
            splash.classList.add('loaded');
            document.body.classList.remove('no-scroll');
            try { sessionStorage.setItem(SPLASH_SEEN_KEY, '1'); } catch (e) { /* ignore */ }
        }, motionOK() ? 2200 : 0);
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

// ── system videos: 見えている間だけ再生。一時停止ボタン付き ──
const systemVideos = Array.from(document.querySelectorAll('.system-video'));
const pauseIcon = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false"><path fill="currentColor" d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>';
const playIcon = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false"><path fill="currentColor" d="M7 4v16l13-8z"/></svg>';

const updateVideoButton = (video) => {
    const button = video._toggleButton;
    if (!button) return;
    const playing = !video.paused;
    const action = IS_EN ? (playing ? 'Pause' : 'Play') : (playing ? '一時停止' : '再生');
    button.innerHTML = `${playing ? pauseIcon : playIcon}<span>${action}</span>`;
    button.setAttribute('aria-label', IS_EN ? `${action} ${video._label} video` : `${video._label}の動画を${action}`);
};

systemVideos.forEach((video) => {
    const row = video.closest('.system-row');
    video._label = row?.querySelector('.system-name')?.textContent.trim() || (IS_EN ? 'gameplay' : 'プレイ');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'video-toggle';
    video._toggleButton = button;
    video.insertAdjacentElement('afterend', button);
    button.addEventListener('click', () => {
        if (video.paused) {
            video.dataset.userPaused = '';
            video.play().catch(() => {});
        } else {
            video.dataset.userPaused = '1';
            video.pause();
        }
    });
    video.addEventListener('play', () => updateVideoButton(video));
    video.addEventListener('pause', () => updateVideoButton(video));
    updateVideoButton(video);
});

let videoObserver = null;
if (systemVideos.length && 'IntersectionObserver' in window) {
    videoObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            const video = entry.target;
            if (entry.isIntersecting && motionOK() && !video.dataset.userPaused) {
                video.play().catch(() => {});
            } else if (!entry.isIntersecting) {
                video.pause();
            }
        });
    }, { threshold: 0.35 });
    systemVideos.forEach((video) => videoObserver.observe(video));
}

// ── 「演出を減らす」スイッチ ──
const fxToggle = document.querySelector('.fx-toggle');
const updateFxToggle = () => {
    if (!fxToggle) return;
    const off = isFxOff();
    fxToggle.setAttribute('aria-pressed', String(off));
    const state = fxToggle.querySelector('.fx-toggle-state');
    if (state) state.textContent = off ? 'OFF' : 'ON';
};
if (fxToggle) {
    fxToggle.hidden = false;
    updateFxToggle();
    fxToggle.addEventListener('click', () => {
        const off = !isFxOff();
        rootEl.classList.toggle('fx-off', off);
        try { localStorage.setItem('rcd-fx', off ? 'off' : 'on'); } catch (e) { /* ignore */ }
        updateFxToggle();
        syncDepthFx();
        if (off) {
            systemVideos.forEach((video) => { if (!video.paused) video.pause(); });
        } else if (videoObserver) {
            // 見えている動画の再生を再判定する
            systemVideos.forEach((video) => { videoObserver.unobserve(video); videoObserver.observe(video); });
        }
    });
}


// ── 奥行き演出：舞い上がる灰・キーアートの視差・背景の大きな英字・カードの傾き ──
// すべて装飾（aria-hidden）。演出オフ / 動きを減らす設定では止める
const heroEl = document.getElementById('hero');
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
const isPcWidth = () => window.innerWidth > 1024;

// 背景の大きな英字（セクションラベルを流用）
const ghostWords = [];
document.querySelectorAll('section[id]:not(#hero)').forEach((section) => {
    const label = section.querySelector('.section-label');
    if (!label) return;
    const word = document.createElement('span');
    word.className = 'ghost-word';
    word.setAttribute('aria-hidden', 'true');
    word.textContent = label.textContent.trim();
    section.prepend(word);
    ghostWords.push({ section, word });
});

// ヒーロー：スクロールで沈む影
let heroShade = null;
if (heroEl) {
    heroShade = document.createElement('div');
    heroShade.className = 'hero-shade';
    heroShade.setAttribute('aria-hidden', 'true');
    heroEl.prepend(heroShade);
}

// 舞い上がる灰（canvas）。ヒーローが見えている間だけ描く
const ash = (() => {
    if (!heroEl || !window.requestAnimationFrame) return null;
    const canvas = document.createElement('canvas');
    canvas.className = 'hero-ash';
    canvas.setAttribute('aria-hidden', 'true');
    heroEl.prepend(canvas);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    let width = 0;
    let height = 0;
    let particles = [];
    let raf = 0;
    let last = 0;
    let inView = true;
    const pointer = { x: 0, y: 0, sx: 0, sy: 0 };

    const make = (anywhere) => {
        const z = Math.random(); // 0 = 奥, 1 = 手前
        return {
            x: Math.random() * width,
            y: anywhere ? Math.random() * height : height + 12,
            z,
            r: 0.4 + z * z * 2,
            vy: 6 + z * 22,
            vx: (Math.random() - 0.5) * 8,
            phase: Math.random() * Math.PI * 2,
            ember: Math.random() < 0.18,
            alpha: 0.12 + z * 0.42
        };
    };

    const resize = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        width = canvas.clientWidth;
        height = canvas.clientHeight;
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const count = window.innerWidth <= 620 ? 16 : isPcWidth() ? 38 : 26;
        particles = Array.from({ length: count }, () => make(true));
    };

    const frame = (time) => {
        raf = window.requestAnimationFrame(frame);
        const dt = Math.min((time - (last || time)) / 1000, 0.05);
        last = time;
        pointer.sx += (pointer.x - pointer.sx) * 0.05;
        pointer.sy += (pointer.y - pointer.sy) * 0.05;
        const t = time / 1000;
        ctx.clearRect(0, 0, width, height);
        particles.forEach((p, i) => {
            p.y -= p.vy * dt;
            p.x += (p.vx + Math.sin(t * 0.5 + p.phase) * 7 * (0.4 + p.z)) * dt;
            if (p.y < -12 || p.x < -20 || p.x > width + 20) particles[i] = Object.assign(p, make(false));
            const x = p.x - pointer.sx * p.z * 26;
            const y = p.y - pointer.sy * p.z * 16;
            const a = p.alpha * (0.7 + 0.3 * Math.sin(t * 2 + p.phase));
            if (p.ember) {
                ctx.fillStyle = `rgba(228, 38, 63, ${(a * 0.18).toFixed(3)})`;
                ctx.beginPath();
                ctx.arc(x, y, p.r * 2.6, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = `rgba(255, 120, 110, ${a.toFixed(3)})`;
            } else {
                ctx.fillStyle = `rgba(241, 238, 233, ${(a * 0.7).toFixed(3)})`;
            }
            ctx.beginPath();
            ctx.arc(x, y, p.r, 0, Math.PI * 2);
            ctx.fill();
        });
    };

    const shouldRun = () => motionOK() && inView && !document.hidden;
    const sync = () => {
        if (shouldRun()) {
            if (!raf) {
                if (!width) resize();
                last = 0;
                raf = window.requestAnimationFrame(frame);
            }
        } else if (raf) {
            window.cancelAnimationFrame(raf);
            raf = 0;
            if (!motionOK()) ctx.clearRect(0, 0, width, height);
        }
    };

    if ('IntersectionObserver' in window) {
        new IntersectionObserver((entries) => {
            inView = entries[0].isIntersecting;
            sync();
        }).observe(heroEl);
    }
    document.addEventListener('visibilitychange', sync);
    let resizeTimer = 0;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => { if (width) resize(); }, 200);
    }, { passive: true });

    return { sync, pointer };
})();

// キーアートの視差（PC・マウスのみ）
heroEl?.addEventListener('pointermove', (event) => {
    if (!motionOK() || event.pointerType !== 'mouse') return;
    const nx = (event.clientX / window.innerWidth) * 2 - 1;
    const ny = (event.clientY / window.innerHeight) * 2 - 1;
    if (ash) { ash.pointer.x = nx; ash.pointer.y = ny; }
    if (!isPcWidth()) return;
    rootEl.style.setProperty('--hx', `${(-nx * 14).toFixed(1)}px`);
    rootEl.style.setProperty('--hy', `${(-ny * 9).toFixed(1)}px`);
}, { passive: true });
heroEl?.addEventListener('pointerleave', () => {
    if (ash) { ash.pointer.x = 0; ash.pointer.y = 0; }
    rootEl.style.removeProperty('--hx');
    rootEl.style.removeProperty('--hy');
});

// スクロール：ヒーローの沈み込みと大きな英字の視差
let depthFrame = 0;
const updateDepth = () => {
    depthFrame = 0;
    if (!motionOK()) return;
    const vh = window.innerHeight;
    // 先にまとめて測ってから書き込む（レイアウトの再計算を避ける）
    const reads = ghostWords.map(({ section }) => section.getBoundingClientRect());
    rootEl.style.setProperty('--hp', Math.min(window.scrollY / vh, 1).toFixed(3));
    reads.forEach((rect, i) => {
        if (rect.bottom < -200 || rect.top > vh + 200) return;
        const progress = ((rect.top + rect.height / 2) - vh / 2) / (vh / 2 + rect.height / 2);
        ghostWords[i].word.style.setProperty('--gp', Math.max(-1, Math.min(1, progress)).toFixed(3));
    });
};
const requestDepth = () => { if (!depthFrame) depthFrame = window.requestAnimationFrame(updateDepth); };
window.addEventListener('scroll', requestDepth, { passive: true });
window.addEventListener('resize', requestDepth, { passive: true });

// カードの傾き（マウスのみ）。max = 最大角度。0 は灯りだけ
const tiltItems = [];
const setupTilt = (el, max, glare) => {
    if (glare) {
        const glareEl = document.createElement('span');
        glareEl.className = 'card-glare';
        glareEl.setAttribute('aria-hidden', 'true');
        el.append(glareEl);
    }
    let rect = null;
    const reset = () => {
        rect = null;
        el.classList.remove('is-tilting');
        ['--rx', '--ry', '--ix', '--iy'].forEach((name) => el.style.removeProperty(name));
    };
    el.addEventListener('pointerenter', () => { rect = el.getBoundingClientRect(); });
    el.addEventListener('pointermove', (event) => {
        if (event.pointerType !== 'mouse' || !motionOK()) return;
        if (!rect) rect = el.getBoundingClientRect();
        const x = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
        const y = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
        el.classList.add('is-tilting');
        el.style.setProperty('--gx', `${(x * 100).toFixed(1)}%`);
        el.style.setProperty('--gy', `${(y * 100).toFixed(1)}%`);
        if (max) {
            el.style.setProperty('--rx', `${((0.5 - y) * max).toFixed(2)}deg`);
            el.style.setProperty('--ry', `${((x - 0.5) * max).toFixed(2)}deg`);
            el.style.setProperty('--ix', `${((0.5 - x) * 10).toFixed(1)}px`);
            el.style.setProperty('--iy', `${((0.5 - y) * 8).toFixed(1)}px`);
        }
    }, { passive: true });
    el.addEventListener('pointerleave', reset);
    tiltItems.push(reset);
};
document.querySelectorAll('.character-card').forEach((el) => setupTilt(el, 7, true));
document.querySelectorAll('.system-media').forEach((el) => setupTilt(el, 3, false));
document.querySelectorAll('.link-card').forEach((el) => setupTilt(el, 0, false));

// 「演出を減らす」切り替え時に呼ぶ
function syncDepthFx() {
    ash?.sync();
    if (motionOK()) {
        requestDepth();
    } else {
        ['--hp', '--hx', '--hy'].forEach((name) => rootEl.style.removeProperty(name));
        ghostWords.forEach(({ word }) => word.style.removeProperty('--gp'));
        tiltItems.forEach((reset) => reset());
    }
}
syncDepthFx();
