/**
 * Tracker SDK - UTMify & Meta CAPI Unified Tracker
 * Pixel ID: 3148553758675638
 */

(function () {
    'use strict';

    const PIXEL_ID = '3148553758675638';

    // 1. Helper Cookie Utilities
    function setCookie(name, value, days) {
        let expires = '';
        if (days) {
            const date = new Date();
            date.setTime(date.getTime() + (days * 24 * 60 * 60 * 1000));
            expires = '; expires=' + date.toUTCString();
        }
        document.cookie = name + '=' + (encodeURIComponent(value) || '') + expires + '; path=/; SameSite=Lax';
    }

    function getCookie(name) {
        const nameEQ = name + '=';
        const ca = document.cookie.split(';');
        for (let i = 0; i < ca.length; i++) {
            let c = ca[i];
            while (c.charAt(0) === ' ') c = c.substring(1, c.length);
            if (c.indexOf(nameEQ) === 0) return decodeURIComponent(c.substring(nameEQ.length, c.length));
        }
        return null;
    }

    // 2. UTM & Tracking Parameters Management
    const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'src', 'sck'];

    function captureUTMs() {
        const urlParams = new URLSearchParams(window.location.search);
        const utmData = {};

        UTM_KEYS.forEach(key => {
            const val = urlParams.get(key);
            if (val) {
                localStorage.setItem(key, val);
                setCookie(key, val, 30);
                utmData[key] = val;
            } else {
                const saved = localStorage.getItem(key) || getCookie(key);
                if (saved) utmData[key] = saved;
            }
        });

        return utmData;
    }

    // 3. Meta Cookies (_fbp, _fbc)
    function setupMetaCookies() {
        const urlParams = new URLSearchParams(window.location.search);
        const fbclid = urlParams.get('fbclid');

        // Setup _fbc
        let fbc = getCookie('_fbc') || localStorage.getItem('_fbc');
        if (fbclid) {
            fbc = `fb.1.${Date.now()}.${fbclid}`;
            setCookie('_fbc', fbc, 90);
            localStorage.setItem('_fbc', fbc);
        }

        // Setup _fbp
        let fbp = getCookie('_fbp') || localStorage.getItem('_fbp');
        if (!fbp) {
            const randomNum = Math.floor(Math.random() * 10000000000);
            fbp = `fb.1.${Date.now()}.${randomNum}`;
            setCookie('_fbp', fbp, 90);
            localStorage.setItem('_fbp', fbp);
        }

        return { fbp, fbc };
    }

    // 4. SHA-256 Client-Side Hashing Utility
    async function sha256(str) {
        if (!str) return null;
        const normalized = str.toString().trim().toLowerCase();
        if (window.crypto && window.crypto.subtle) {
            const msgUint8 = new TextEncoder().encode(normalized);
            const hashBuffer = await window.crypto.subtle.digest('SHA-256', msgUint8);
            const hashArray = Array.from(new Uint8Array(hashBuffer));
            return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
        }
        return normalized; // Fallback to raw if crypto unavailable
    }

    // 5. Global Tracker Object
    window.CacTracker = {
        pixelId: PIXEL_ID,
        getUTMs: captureUTMs,
        getMetaCookies: setupMetaCookies,
        sha256: sha256,

        // Collect all client tracking data for API requests
        getTrackingData() {
            const utms = captureUTMs();
            const { fbp, fbc } = setupMetaCookies();
            return {
                fbp,
                fbc,
                utms,
                page_url: window.location.href,
                referrer: document.referrer || '',
                user_agent: navigator.userAgent
            };
        },

        // Track Browser Meta Pixel with eventID deduplication
        trackPixel(eventName, customData = {}, eventId = null) {
            if (!eventId) {
                eventId = `evt_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
            }

            if (typeof window.fbq === 'function') {
                window.fbq('track', eventName, customData, { eventID: eventId });
                console.log(`[CacTracker] Pixel event '${eventName}' tracked with eventID: ${eventId}`);
            } else {
                console.warn(`[CacTracker] fbq not defined when tracking '${eventName}'`);
            }

            return eventId;
        }
    };

    // Auto-initialize on load
    captureUTMs();
    setupMetaCookies();
    console.log('[CacTracker] SDK Initialized with Pixel ID:', PIXEL_ID);
})();
