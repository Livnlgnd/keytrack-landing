/*
  KeyAudit Pro - Google Ads / GA4 tracking with consent gating.

  The Google tag is loaded only after the visitor accepts it in the cookie
  banner. Declining, choosing "Do Not Sell or Share My Personal Information",
  or sending a Global Privacy Control signal keeps the Google tag unloaded.

  SETUP
  1. Create the Google Ads account and a GA4 property.
  2. Paste the IDs into CONFIG below.
  3. Create the conversion actions in Google Ads, then paste their labels.
  4. Deploy this file and the pages that include it.
*/
(function (window, document) {
  'use strict';

  var CONFIG = {
    // Google Ads tag, e.g. 'AW-123456789'
    adsId: 'AW-18596803259',
    // GA4 measurement ID, e.g. 'G-XXXXXXXXXX'
    ga4Id: '',
    // Conversion labels from Google Ads > Goals > Conversions > Tag setup
    conversionLabels: {
      // Fires once when a paid license is successfully issued on license.html
      purchase: '',
      // Optional: fires when the Stripe checkout form is ready
      beginCheckout: '',
    },
    currency: 'USD',
  };

  var CONSENT_KEY = 'kap:ads:consent';
  var state = { started: false, banner: null };

  function isConfigured() {
    return Boolean(CONFIG.adsId || CONFIG.ga4Id);
  }

  function readConsent() {
    try {
      var value = window.localStorage.getItem(CONSENT_KEY);
      return value === 'granted' || value === 'denied' ? value : null;
    } catch (error) {
      return null;
    }
  }

  function writeConsent(value) {
    try {
      window.localStorage.setItem(CONSENT_KEY, value);
    } catch (error) {
      // Storage unavailable: choice applies to this page view only.
    }
  }

  function globalPrivacyControl() {
    try {
      return window.navigator.globalPrivacyControl === true;
    } catch (error) {
      return false;
    }
  }

  function start() {
    if (state.started || !isConfigured()) return;
    if (readConsent() !== 'granted') return;
    state.started = true;

    window.dataLayer = window.dataLayer || [];
    window.gtag = function () {
      window.dataLayer.push(arguments);
    };
    window.gtag('js', new Date());

    var primaryId = CONFIG.adsId || CONFIG.ga4Id;
    var script = document.createElement('script');
    script.async = true;
    script.src =
      'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(primaryId);
    document.head.appendChild(script);

    if (CONFIG.adsId) window.gtag('config', CONFIG.adsId);
    if (CONFIG.ga4Id) window.gtag('config', CONFIG.ga4Id);
  }

  function hideBanner() {
    if (state.banner && state.banner.parentNode) {
      state.banner.parentNode.removeChild(state.banner);
    }
    state.banner = null;
  }

  function styleButton(button, primary) {
    button.type = 'button';
    button.style.cssText =
      'appearance:none;border:1px solid ' +
      (primary ? '#059669' : '#cbd5e1') +
      ';background:' +
      (primary ? '#059669' : '#ffffff') +
      ';color:' +
      (primary ? '#ffffff' : '#0f172a') +
      ';border-radius:10px;padding:10px 14px;font:700 13px/1.2 Inter,system-ui,sans-serif;cursor:pointer;';
  }

  function choose(value) {
    writeConsent(value);
    hideBanner();
    if (value === 'granted') start();
  }

  function showBanner() {
    if (!isConfigured() || state.banner || !document.body) return;

    var banner = document.createElement('div');
    banner.setAttribute('role', 'dialog');
    banner.setAttribute('aria-label', 'Cookie and privacy choices');
    banner.setAttribute(
      'style',
      'position:fixed;left:16px;right:16px;bottom:16px;z-index:9999;margin:0 auto;max-width:1040px;background:#ffffff;color:#0f172a;border:1px solid #cbd5e1;border-radius:16px;box-shadow:0 18px 50px rgba(15,23,42,0.22);padding:18px 20px;font-family:Inter,system-ui,-apple-system,sans-serif;'
    );

    var text = document.createElement('p');
    text.style.cssText = 'margin:0;font-size:13px;line-height:1.6;color:#334155;';
    text.textContent =
      'We use the Google tag for ads measurement and remarketing, and we load it only if you accept. ' +
      'Declining keeps it off. California residents can opt out of the sale or sharing of personal ' +
      'information for cross-context behavioral advertising by choosing “Do Not Sell or Share My Personal Information.”';
    banner.appendChild(text);

    var actions = document.createElement('div');
    actions.style.cssText =
      'display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:12px;';

    var accept = document.createElement('button');
    accept.textContent = 'Accept';
    styleButton(accept, true);
    accept.addEventListener('click', function () {
      choose('granted');
    });
    actions.appendChild(accept);

    var decline = document.createElement('button');
    decline.textContent = 'Decline';
    styleButton(decline, false);
    decline.addEventListener('click', function () {
      choose('denied');
    });
    actions.appendChild(decline);

    var doNotShare = document.createElement('button');
    doNotShare.textContent = 'Do Not Sell or Share My Personal Information';
    styleButton(doNotShare, false);
    doNotShare.addEventListener('click', function () {
      choose('denied');
    });
    actions.appendChild(doNotShare);

    var link = document.createElement('a');
    link.href = '/privacy.html';
    link.textContent = 'Privacy Policy';
    link.style.cssText =
      'margin-left:4px;font-size:12px;font-weight:700;color:#047857;text-decoration:underline;text-underline-offset:2px;';
    actions.appendChild(link);

    banner.appendChild(actions);
    document.body.appendChild(banner);
    state.banner = banner;
  }

  function openConsent() {
    hideBanner();
    showBanner();
  }

  function read(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (error) {
      return null;
    }
  }

  function claim(key, storage) {
    var store = storage || window.localStorage;
    try {
      if (store.getItem(key)) return false;
      store.setItem(key, '1');
      return true;
    } catch (error) {
      return true;
    }
  }

  function toNumber(value) {
    var number = Number(value);
    return isFinite(number) && number >= 0 ? number : null;
  }

  function track(eventName, params) {
    if (!isConfigured() || readConsent() !== 'granted') return false;
    start();
    window.gtag('event', eventName, params || {});
    return true;
  }

  function beginCheckout(details) {
    if (!isConfigured() || readConsent() !== 'granted') return false;
    // Once per browser session: checkout can mount more than once per visit.
    if (!claim('kap:ads:begin_checkout', window.sessionStorage)) return false;
    start();

    var value = toNumber(details && details.value);
    var currency = (details && details.currency) || CONFIG.currency;

    if (CONFIG.adsId && CONFIG.conversionLabels.beginCheckout) {
      var conversion = {
        send_to: CONFIG.adsId + '/' + CONFIG.conversionLabels.beginCheckout,
      };
      if (value !== null) {
        conversion.value = value;
        conversion.currency = currency;
      }
      window.gtag('event', 'conversion', conversion);
    }

    var event = { currency: currency };
    if (value !== null) event.value = value;
    window.gtag('event', 'begin_checkout', event);
    return true;
  }

  function purchase(details) {
    if (!isConfigured() || readConsent() !== 'granted') return false;

    var transactionId =
      details && details.transactionId ? String(details.transactionId) : '';
    if (transactionId && !claim('kap:ads:purchase:' + transactionId)) {
      return false;
    }

    start();

    var value = toNumber(details && details.value);
    var currency = (details && details.currency) || CONFIG.currency;
    var label = CONFIG.conversionLabels.purchase;

    if (CONFIG.adsId && label) {
      var conversion = {
        send_to: CONFIG.adsId + '/' + label,
        transaction_id: transactionId,
      };
      if (value !== null && value > 0) {
        conversion.value = value;
        conversion.currency = currency;
      }
      window.gtag('event', 'conversion', conversion);
    }

    var event = { transaction_id: transactionId, currency: currency };
    if (value !== null && value > 0) event.value = value;
    window.gtag('event', 'purchase', event);
    return true;
  }

  window.KeyAuditAds = {
    config: CONFIG,
    isConfigured: isConfigured,
    beginCheckout: beginCheckout,
    purchase: purchase,
    track: track,
    getConsent: readConsent,
    grant: function () {
      choose('granted');
    },
    deny: function () {
      choose('denied');
    },
    openConsent: openConsent,
  };

  if (isConfigured()) {
    if (globalPrivacyControl()) {
      writeConsent('denied');
    }
    if (readConsent() === 'granted') {
      start();
    } else if (readConsent() === null) {
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', showBanner);
      } else {
        showBanner();
      }
    }
  }
})(window, document);
