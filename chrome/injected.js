(function () {
    // Helper to dispatch events
    function notify(data) {
        window.dispatchEvent(new CustomEvent('x-network-request', { detail: data }));
    }

    // Patch XMLHttpRequest
    const XHR = XMLHttpRequest.prototype;
    const open = XHR.open;
    const send = XHR.send;
    const setRequestHeader = XHR.setRequestHeader;

    XHR.open = function (method, url) {
        this._method = method;
        this._url = url;
        this._requestHeaders = {};
        return open.apply(this, arguments);
    };

    XHR.setRequestHeader = function (header, value) {
        this._requestHeaders[header] = value;
        return setRequestHeader.apply(this, arguments);
    };

    XHR.send = function (postData) {
        this.addEventListener('load', function () {
            notify({
                type: 'xhr',
                method: this._method,
                url: this._url,
                requestHeaders: this._requestHeaders,
                requestBody: postData,
                responseHeaders: this.getAllResponseHeaders(),
                status: this.status
            });
        });
        return send.apply(this, arguments);
    };

    // Patch Fetch
    const originalFetch = window.fetch;
    window.fetch = async function (...args) {
        const [resource, config] = args;

        let url, method, requestHeaders, requestBody;

        if (resource instanceof Request) {
            url = resource.url;
            method = resource.method;
            requestHeaders = resource.headers;
            requestBody = resource.body;
        } else {
            url = resource;
            method = config?.method || 'GET';
            requestHeaders = config?.headers;
            requestBody = config?.body;
        }

        const response = await originalFetch.apply(this, args);

        // Clone response to read headers without affecting the original response
        const clone = response.clone();

        notify({
            type: 'fetch',
            method: method,
            url: url,
            requestHeaders: requestHeaders,
            requestBody: requestBody,
            responseHeaders: Object.fromEntries(clone.headers.entries()),
            status: clone.status
        });

        return response;
    };
})();
