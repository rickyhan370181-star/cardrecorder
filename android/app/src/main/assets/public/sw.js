/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-afac4cd2'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "registerSW.js",
    "revision": "1872c500de691dce40960bb85481de07"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "8ccd9d35e182025036f5dcaa732e2934"
  }, {
    "url": "pwa-512x512.png",
    "revision": "a6fdd54684c68758e955e26bb6727d9c"
  }, {
    "url": "pwa-192x192.png",
    "revision": "6418c4984e34a934c91d42708778786c"
  }, {
    "url": "index.html",
    "revision": "06efcaae47d53d037c2fab468acd0a2c"
  }, {
    "url": "icon.svg",
    "revision": "89b8dc2c9578d6128fb212cd848e702a"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "f7b1d80d9328a629fe86b4435918b3a7"
  }, {
    "url": "src/assets/images/sample_group_photo_2_1798103389747.jpg",
    "revision": "b1b8ca185143d702320244c09acebbbb"
  }, {
    "url": "src/assets/images/sample_group_photo_1_1798103391072.jpg",
    "revision": "b180af57cd1891de01a4cd01262c3f65"
  }, {
    "url": "src/assets/images/sample_card_front_2_1798103391762.jpg",
    "revision": "cb4dac5fea3d435e81848b1e0b9d3e16"
  }, {
    "url": "src/assets/images/sample_card_front_1_1798103393131.jpg",
    "revision": "8837be92f93b9e0159ddcd38ab00ae93"
  }, {
    "url": "src/assets/images/expo_hall_hero_1798103391901.jpg",
    "revision": "8803cb93e7151eb8a97e154b3b03f2d9"
  }, {
    "url": "assets/index-DfGuDtuH.js",
    "revision": null
  }, {
    "url": "assets/index-BScPdBS4.css",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "f7b1d80d9328a629fe86b4435918b3a7"
  }, {
    "url": "icon.svg",
    "revision": "89b8dc2c9578d6128fb212cd848e702a"
  }, {
    "url": "pwa-192x192.png",
    "revision": "6418c4984e34a934c91d42708778786c"
  }, {
    "url": "pwa-512x512.png",
    "revision": "a6fdd54684c68758e955e26bb6727d9c"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "8ccd9d35e182025036f5dcaa732e2934"
  }, {
    "url": "manifest.webmanifest",
    "revision": "0d9ed9c832e79952208403ba10d07ae1"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html")));
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "gstatic-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
