const mediaQueryInterop = {
    /** Map<string elementId, Array<{ mql: MediaQueryList, handler: Function, query: string }>> */
    listeners: new Map(),

    /** Map<string elementId, MutationObserver> */
    observers: new Map(),

    addMediaQueryListener(dotNetHelper, elementId, query) {
        let listeners = this.listeners.get(elementId);
        if (listeners) {
            for (const listener of listeners) {
                if (listener.query === query) return;
            }
        }

        const mql = window.matchMedia(query);
        const handler = (event) => {
            dotNetHelper.invokeMethodAsync('UpdateMatches', event.matches).catch(() => {});
        };

        mql.addEventListener?.('change', handler);
        // (Older Safari fallback)
        if (!mql.addEventListener && mql.addListener)
            mql.addListener(handler);

        if (!listeners) {
            listeners = [];
            this.listeners.set(elementId, listeners);
        }
        listeners.push({ mql, handler, query });

        // push initial state
        dotNetHelper.invokeMethodAsync('UpdateMatches', mql.matches).catch(() => {});
    },

    removeMediaQueryListener(elementId) {
        const listeners = this.listeners.get(elementId);
        if (listeners) {
            for (const { mql, handler } of listeners) {
                mql.removeEventListener?.('change', handler);
                if (!mql.removeEventListener && mql.removeListener) mql.removeListener(handler);
            }
            this.listeners.delete(elementId);
        }

        // also stop and delete an observer if present
        const obs = this.observers.get(elementId);
        if (obs) {
            try { obs.disconnect(); } catch { /* ignore */ }
            this.observers.delete(elementId);
        }
    },

    isMediaQueryMatched(query) {
        return window.matchMedia(query).matches;
    },

    createObserver(elementId) {
        if (this.observers.has(elementId)) return; // already observing

        const target = document.getElementById(elementId);
        if (!target || !target.parentNode) return; // nothing to observe yet

        const obs = new MutationObserver((mutations) => {
            if (target.isConnected === false) {
                this.removeMediaQueryListener(elementId);
                return;
            }

            for (const mutation of mutations) {
                if (Array.prototype.includes.call(mutation.removedNodes, target)) {
                    this.removeMediaQueryListener(elementId);
                    return;
                }
            }
        });

        try {
            obs.observe(target.parentNode, { childList: true, subtree: true });
            this.observers.set(elementId, obs);
        } catch {
            // Parent may vanish during navigation; just ignore.
        }
    },

    /** Explicit tear-down you can call from DisposeAsync on the .NET side */
    destroy(elementId) {
        this.removeMediaQueryListener(elementId);
    }
};

export function addMediaQueryListener(dotNetHelper, elementId, query) {
    return mediaQueryInterop.addMediaQueryListener(dotNetHelper, elementId, query);
}

export function createObserver(elementId) {
    return mediaQueryInterop.createObserver(elementId);
}

export function isMediaQueryMatched(query) {
    return mediaQueryInterop.isMediaQueryMatched(query);
}

export function destroy(elementId) {
    return mediaQueryInterop.destroy(elementId);
}
