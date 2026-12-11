/* ═══════════════════════════════════════════════════════════════
   THE CAMPAIGN FILE — NL redirect landing (branch nl-redirect)

   This branch is a FORK of the template: it has no registration card. The
   header buttons and the offer pop-up are plain links to the casino, and
   their addresses are not in the repo at all: they come at runtime from
   `linksUrl` (redirect.json, next to index.html, gitignored). See
   redirect.example.json for its shape and CAMPAIGN.md for who writes it.

   Shared files (js/shell.js, js/strings.js, css/shell.css) were changed on
   this branch on purpose (owner, 2026-12-11) and SHARED.lock follows them.
   ═══════════════════════════════════════════════════════════════ */

window.TW_CAMPAIGN = {

  /* `id` rides on every analytics event. */
  id: 'tw-flip-cards-lp-2-nl',

  /* ── The offer ────────────────────────────────────────────────
     NUMBERS ONLY; the words are in `strings` below. 200% up to €500 is the
     winning card, the pop-up and the claim button. It is the biggest bonus
     on the board by rule: every other card shows less (campaign/main.js). */
  offer: {
    percent:  '200%',
    amount:   '500',
    currency: '€',
    spins:    '',
    hero:     'percent',
    code:     ''
  },

  /* ── Where the buttons go ─────────────────────────────────────
     Filled at runtime from `linksUrl`. '' leaves the anchor WITHOUT an href:
     on a deploy with no redirect.json (GitHub Pages) the buttons are visible
     and go nowhere, which is the honest state of a link nobody has set.

       register  header "Registreren", the claim button, the pop-up CTA
       login     header "Inloggen" (wide screens only)
       home      header logo */
  linksUrl: 'redirect.json',
  links: {
    home:     '',
    register: '',
    login:    ''
  },

  /* `params` is appended to every link above; `passthrough` names query
     parameters on THIS page's URL that ride through to the casino, so an
     affiliate click id survives the landing page. */
  params: {},
  passthrough: ['click_id', 'sub1', 'sub2', 'gclid', 'fbclid', 'ttclid'],

  analytics: {
    gtmId:       '',
    metaPixelId: '',
    debug:       false
  },

  /* No registration card on this landing. */
  form: false,

  languages: ['nl'],
  languageUrls: {},

  brand: {
    logo:       'assets/img/logo-topwin.svg',
    logoAlt:    'Top Win',
    themeColor: '#040412',                    // --navy-950
    /* NL GEO, in the client's order. Visa and Mastercard are two marks. */
    payments:   ['applepay', 'googlepay', 'visa', 'mastercard', 'openbanking',
                 'banktransfer', 'revolut', 'ing', 'rabobank', 'ideal',
                 'paysafecard', 'crypto']
  },
  /* authLinks: Inloggen and Registreren are links (no form). Narrow screens
     show Registreren only. With one language the selector is not drawn. */
  header: { show: true, mute: false, lang: true, auth: true, authLinks: true },

  sounds: {},
  /* age: the 18+ mark left of the footer logo. No partners block. */
  footer: { show: true, age: true },

  /* ── Campaign copy ────────────────────────────────────────────
     Dutch, written rather than reviewed by a native speaker: check with the
     client before traffic runs. No em-dash in visible text. */
  strings: {
    nl: {
      'title':         'Top Win | Welkomstbonus 200% tot €500',
      'kicker':        'DRAAI DE KAARTEN OM',
      'headline':      'CLAIM JE BONUS!',
      'counter':       '{n} van 9 geopend',
      'status.start':  'Open de kaarten één voor één en vind 3 dezelfde',
      'status.good':   'Goed begin! Zoek er nog meer zoals deze',
      'status.almost': 'Bijna! De volgende kaart kan de winnaar zijn',
      'status.win':    'Gefeliciteerd! 3 dezelfde, de bonus is van jou!',
      'claim':         'Claim {percent} tot {currency}{amount}',
      'card.back':     'Gesloten kaart {n} van 9',
      'card.face':     'Kaart {n} van 9: {prize}',
      'card.win':      'Kaart {n} van 9, winnend: {prize}',
      'card.upto':     'tot',
      'card.fs':       'Free Spins',

      'offer.kicker':  'Gefeliciteerd!',
      'offer.title':   'Jouw welkomstbonus',
      'offer.pct':     '{percent}',
      'offer.amount':  'tot {currency}{amount}',
      'offer.note':    'Registreer en claim je bonus.',
      'offer.cta':     'Claim {percent} tot {currency}{amount}',
      'offer.close':   'Sluiten',
      'offer.age':     '18+ | Speel verantwoord'
    }
  }
};
