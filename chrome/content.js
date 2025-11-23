console.log("X.com extension loaded!");

// Inject the interceptor script
const script = document.createElement('script');
script.src = chrome.runtime.getURL('injected.js');
script.onload = function () {
    this.remove();
};
(document.head || document.documentElement).appendChild(script);

let headers = new Object();

const nbsp = ' ';

// Listen for intercepted requests
const handleNetworkRequest = (event) => {
    const request = event.detail;
    // console.log('Intercepted Request:', request);

    const curheads = request.requestHeaders;
    if (curheads && curheads['authorization'] && curheads['x-csrf-token']) {
        headers = curheads;
        window.removeEventListener('x-network-request', handleNetworkRequest);
    }
};

window.addEventListener('x-network-request', handleNetworkRequest);

const querys = 'css-1jxf684 r-bcqeeo r-1ttztb7 r-qvutc0 r-poiln3';



const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let isProcessing = false;

const getBasedInfo = (username) => {
    const variables = encodeURIComponent(JSON.stringify({ screenName: username }));
    return fetch(`https://x.com/i/api/graphql/XRqGa7EeokUU5kppkh13EA/AboutAccountQuery?variables=${variables}`, {
        "method": "GET",
        "headers": {
            "x-csrf-token": headers['x-csrf-token'],
            "authorization": headers['authorization'],
            "Cookie": document.cookie.toString()
        }
    })
        .then((res) => res.json())
        .then(data => {
            const result = data?.data?.user_result_by_screen_name?.result;
            if (!result) return;

            const extracted = {
                screen_name: result?.core?.screen_name,
                name: result?.core?.name,
                id: result?.rest_id,
                created_at: result?.core?.created_at,
                location: result?.about_profile?.account_based_in,
                source: result?.about_profile?.source,
                is_blue_verified: result?.is_blue_verified,
                verified: result?.verification?.verified,
                image: result?.avatar?.image_url
            };
            // console.log(extracted);
            return extracted;
        })
        .catch(console.error.bind(console));
}


let els = document.getElementsByClassName(querys);

const CACHE_KEY = 'basedx_user_cache';
const MAX_CACHE_SIZE = 1000;
const CACHE_EXPIRY_MS = 10 * 24 * 60 * 60 * 1000; // 10 days

const getCache = async () => {
    const data = await chrome.storage.local.get(CACHE_KEY);
    return data[CACHE_KEY] || {};
};

const saveCache = async (cache) => {
    await chrome.storage.local.set({ [CACHE_KEY]: cache });
};

const pruneCache = async (cache) => {
    const now = Date.now();
    const keys = Object.keys(cache);
    let changed = false;

    // Check size limit
    if (keys.length > MAX_CACHE_SIZE) {
        // Clear entire cache as requested if over limit
        // Alternatively could remove oldest, but request said "clear the cache"
        return {};
    }

    // Check expiry (if any item is too old, we might want to clear all or just that one)
    // Request: "once 1000 usernames cached or 10 days over, clear the cache"
    // This implies clearing EVERYTHING if conditions met.

    // Let's check if the cache itself is too old? Or items?
    // Usually "10 days over" means if the cache has been around for 10 days.
    // But individual items makes more sense. 
    // However, "clear the cache" implies a reset.
    // Let's check the oldest item.

    let oldest = Infinity;
    for (const key in cache) {
        if (cache[key].timestamp < oldest) oldest = cache[key].timestamp;
    }

    if (now - oldest > CACHE_EXPIRY_MS) {
        return {}; // Clear cache
    }

    return cache;
};

const fetchQueue = new Set();
let isQueueRunning = false;

const processQueue = async () => {
    if (isQueueRunning) return;
    isQueueRunning = true;

    while (fetchQueue.size > 0) {
        const [username] = fetchQueue;
        fetchQueue.delete(username);

        try {
            if (!headers['authorization']) {
                fetchQueue.add(username);
                await sleep(1000);
                continue;
            }

            console.log('Fetching for:', username);
            const res = await getBasedInfo(username);

            if (res) {
                let cache = await getCache();

                // Prune/Check limits
                const prunedCache = await pruneCache(cache);
                if (Object.keys(prunedCache).length === 0 && Object.keys(cache).length > 0) {
                    cache = {};
                    await saveCache(cache);
                } else {
                    cache = prunedCache;
                }

                cache[username] = {
                    location: res.location,
                    source: res.source,
                    timestamp: Date.now()
                };
                await saveCache(cache);
            }

            // Sleep
            const settings = await chrome.storage.sync.get({ baseDelay: 5000, randomDelay: 500 });
            const delay = settings.baseDelay + Math.random() * settings.randomDelay;
            await sleep(delay);

        } catch (e) {
            console.error('Queue processing error:', e);
        }
    }
    isQueueRunning = false;
};

const addToQueue = (username) => {
    if (!fetchQueue.has(username)) {
        fetchQueue.add(username);
        processQueue();
    }
};

const int = setInterval(async () => {
    if (!headers['authorization']) return; // Wait for headers

    try {
        els = document.getElementsByClassName(querys);

        // Fetch cache once per UI loop to avoid excessive reads
        const cache = await getCache();

        for (const el of els) {
            // If already fully processed and updated, skip
            if (el.dataset.basedxState === 'done') continue;

            if (el.innerHTML.startsWith('@') && el.innerHTML.split(' ').length == 1 && !el.innerHTML.endsWith(nbsp)) {
                const username = el.innerHTML.toString().replace('@', '');

                if (cache[username]) {
                    // In cache -> Update UI
                    console.log('Served from cache:', username);
                    const res = cache[username];
                    const sep = '· '
                    const location = res?.location;
                    const source = res?.source;
                    if (location || source) {
                        el.innerHTML += sep + (location || '') + sep + (source || '') + nbsp;
                    }
                    el.dataset.basedxState = 'done';
                } else {
                    // Not in cache -> Add to queue if not already queued
                    if (el.dataset.basedxState !== 'queued') {
                        console.log('Queueing:', username);
                        addToQueue(username);
                        el.dataset.basedxState = 'queued';
                    }
                }
            }
        }
    } catch (e) {
        console.error('UI Loop error:', e);
    }
}, 2500);
