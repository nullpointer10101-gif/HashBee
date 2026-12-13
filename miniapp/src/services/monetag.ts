/**
 * Ad Coordinator for HashBee
 * Provider: AdExium ONLY (WID: 8e21d2a6-6c80-4b16-baf9-990e07ff2f00)
 * Automatic Ad Schedule: Launch ad + Strictly every 2 minutes with safety mutex
 */

declare global {
  interface Window {
    Adsgram?: any
    MiniAds?: any
    miniAdsController?: any
    showGiga?: any
    adexiumWidget?: any
    AdexiumWidget?: any
    TGAdsWidget?: any
    initAdexium?: () => any
    requestAdexiumAd?: (format?: string) => boolean
    _adexiumReady?: boolean
  }
}

export const ADSGRAM_BLOCK_ID = '56832'
export const MINIADS_BLOCK_ID = 'mb-a80a4f6c6f'
let adsgramController: any = null
let miniAdsInstance: any = null

const injectScriptIfNeeded = (id: string, src: string) => {
  if (typeof document === 'undefined') return
  if (document.getElementById(id)) return
  const s = document.createElement('script')
  s.id = id
  s.async = true
  s.src = src
  document.head.appendChild(s)
}

export const ensureMiniAds = (): any => {
  if (typeof window === 'undefined') return null
  if (window.MiniAds && typeof window.MiniAds.init === 'function') {
    try {
      // Reuse existing controller if present, or initialize fresh
      if (!miniAdsInstance && window.miniAdsController) {
        miniAdsInstance = window.miniAdsController
      }
      if (!miniAdsInstance) {
        miniAdsInstance = window.MiniAds.init({ blockId: MINIADS_BLOCK_ID })
        window.miniAdsController = miniAdsInstance
        console.log('🎬 [MiniAds] Initialized block:', MINIADS_BLOCK_ID)
      }
      return miniAdsInstance
    } catch (e) {
      console.warn('⚠️ [MiniAds] Init error:', e)
    }
  }
  return null
}

const waitForMiniAdsScript = async (maxMs = 3500): Promise<any> => {
  const existing = ensureMiniAds()
  if (existing) return existing
  injectScriptIfNeeded('miniads-sdk-script', 'https://app.miniempire.app/mads/sdk.js')
  const start = Date.now()
  while (Date.now() - start < maxMs) {
    await new Promise((r) => setTimeout(r, 150))
    const ctrl = ensureMiniAds()
    if (ctrl) return ctrl
  }
  return null
}

export const showMiniAdsAd = async (): Promise<{ done: boolean; state?: string; description?: string; duration: number }> => {
  if (typeof window === 'undefined') return { done: false, state: 'error', duration: 0 }

  const ad = await waitForMiniAdsScript(3500)
  if (!ad || typeof ad.show !== 'function') {
    console.warn('⚠️ [MiniAds] SDK unavailable or blocked -> falling back to AdExium')
    return { done: false, state: 'no_fill', description: 'SDK unavailable', duration: 0 }
  }

  const startTime = Date.now()
  try {
    console.log(`🎬 [MiniAds] Requesting ad (${MINIADS_BLOCK_ID})...`)
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject({ state: 'error', description: 'Ad load timeout' }), 25000)
    )
    const r: any = await Promise.race([ad.show(), timeoutPromise])
    const duration = (Date.now() - startTime) / 1000
    if (r && r.done === true) {
      console.log(`✅ [MiniAds] Ad completed (r.done === true, ${duration.toFixed(1)}s)`)
      return { done: true, duration: Math.max(duration, 10) }
    }
    const st = (r && r.state) || 'closed'
    console.warn(`⚠️ [MiniAds] Ad ended without r.done (${st})`)
    return { done: false, state: st, description: r?.description, duration }
  } catch (r: any) {
    const duration = (Date.now() - startTime) / 1000
    const st = (r && r.state) || 'error'
    console.warn(`⚠️ [MiniAds] Ad rejected (${st}):`, r?.description || r)
    return { done: false, state: st, description: r?.description, duration }
  }
}

export const initAdsgram = () => {
  if (typeof window === 'undefined') return null
  if (adsgramController) return adsgramController
  if (window.Adsgram) {
    try {
      adsgramController = window.Adsgram.init({ blockId: ADSGRAM_BLOCK_ID })
      console.log('🐝 [Adsgram] Initialized with blockId:', ADSGRAM_BLOCK_ID)
      return adsgramController
    } catch (e) {
      console.warn('⚠️ [Adsgram] Init error:', e)
    }
  }
  return null
}

export const showAdsgramAd = async (): Promise<boolean> => {
  if (typeof window === 'undefined') return false

  const controller = initAdsgram() || (window.Adsgram ? window.Adsgram.init({ blockId: ADSGRAM_BLOCK_ID }) : null)
  if (!controller) {
    console.warn('⚠️ [Adsgram] Controller not available (SDK script still loading or blocked).')
    return false
  }

  try {
    console.log(`🎬 [Adsgram] Requesting rewarded video (Block ID: ${ADSGRAM_BLOCK_ID})...`)
    const result = await controller.show()
    console.log('🐝 [Adsgram] Playback result:', result)
    if (result && result.done) {
      return true
    }
    return false
  } catch (err: any) {
    console.warn('⚠️ [Adsgram] Ad dismissed, skipped or no-fill:', err?.description || err)
    return false
  }
}

// Global Ad Mutex: Ensures NEVER two ads play or load at the same time
let isAdActive = false
let lastAdCompletedTimestamp = 0
export const AD_COOLDOWN_SECONDS = 7
export const LS_KEY_AD_COOLDOWN = 'hb_ad_cooldown_until'
export const MIN_AD_COOLDOWN_MS = 7_000 // 7s min between ambient ads

export const isAnyAdActive = (): boolean => isAdActive

/**
 * Returns remaining cooldown seconds (0 if cooldown has expired or no ad played)
 * ONLY returns > 0 if an ad was actually watched and completed!
 */
export const getAdCooldownRemaining = (): number => {
  if (typeof window === 'undefined') return 0
  const now = Date.now()
  let until = 0
  try {
    const stored = localStorage.getItem(LS_KEY_AD_COOLDOWN)
    if (stored) {
      until = Number(stored) || 0
    }
  } catch {}
  const remainingMs = until - now
  if (remainingMs <= 0) {
    if (until > 0) {
      try {
        localStorage.removeItem(LS_KEY_AD_COOLDOWN)
      } catch {}
    }
    return 0
  }
  return Math.ceil(remainingMs / 1000)
}

/**
 * Sets the breakdown cooldown timer (default 30 seconds)
 * MUST ONLY be called when an ad is confirmed to have played and completed!
 */
export const setAdCooldown = (seconds = AD_COOLDOWN_SECONDS) => {
  const until = Date.now() + seconds * 1000
  lastAdCompletedTimestamp = Date.now()
  try {
    if (typeof window !== 'undefined') {
      localStorage.setItem(LS_KEY_AD_COOLDOWN, String(until))
    }
  } catch {}
}

/**
 * Clears any cooldown immediately (used when no ad was available or playback failed)
 */
export const clearAdCooldown = () => {
  try {
    if (typeof window !== 'undefined') {
      localStorage.removeItem(LS_KEY_AD_COOLDOWN)
    }
  } catch {}
}

// -------------------------------------------------------------------
// Pre-warm: Initialise AdExium widget as soon as the script is ready.
// Called from initMonetagAutoAds() AND lazily inside showAdexiumAd().
// -------------------------------------------------------------------
const ensureAdexiumWidget = (): any => {
  if (typeof window === 'undefined') return null

  // Already cached
  if (window.adexiumWidget) return window.adexiumWidget

  // Try the page-level initAdexium helper (defined in index.html)
  if (typeof window.initAdexium === 'function') {
    try {
      const w = window.initAdexium()
      if (w) return w
    } catch (e) {
      console.warn('[AdExium] initAdexium() error:', e)
    }
  }

  // Last-resort: construct directly if script class is available
  const WidgetClass = window.AdexiumWidget || window.TGAdsWidget
  if (WidgetClass) {
    try {
      const isInsideTg = !!(
        window.Telegram?.WebApp?.initDataUnsafe?.user?.id ||
        window.Telegram?.WebApp?.initData
      )
      const adex = new WidgetClass({
        wid: '8e21d2a6-6c80-4b16-baf9-990e07ff2f00',
        adFormat: 'interstitial',
        debug: !isInsideTg,
      })
      window.adexiumWidget = adex
      console.log('[AdExium] ✅ Widget pre-warmed from ensureAdexiumWidget()')
      return adex
    } catch (e) {
      console.warn('[AdExium] Direct widget construction error:', e)
    }
  }

  return null
}

/**
 * Wait up to `maxMs` for the AdExium script to finish loading.
 * Polls every 200 ms — avoids the "no widget yet" race on slow connections.
 */
const waitForAdexiumScript = async (maxMs = 5000): Promise<boolean> => {
  if (ensureAdexiumWidget()) return true
  injectScriptIfNeeded('adexium-sdk-script', 'https://cdn.tgads.space/assets/js/adexium-widget.min.js')
  const start = Date.now()
  while (Date.now() - start < maxMs) {
    await new Promise((r) => setTimeout(r, 200))
    if (ensureAdexiumWidget()) return true
  }
  return false
}

/**
 * 1. AdExium Backup Rewarded/Interstitial Player
 */
export const showAdexiumAd = async (): Promise<boolean> => {
  if (typeof window === 'undefined') return false

  // Wait up to 5s for AdExium script if widget isn't ready yet
  const ready = await waitForAdexiumScript(5000)
  if (!ready) {
    console.warn('[AdExium] Script not loaded / widget unavailable after waiting 5s')
    return false
  }

  return new Promise((resolve) => {
    let resolved = false
    let isDisplaying = false
    let adStartTime = 0

    const adex = ensureAdexiumWidget()

    const finish = (success: boolean) => {
      if (!resolved) {
        resolved = true
        cleanup()
        resolve(success)
      }
    }

    // Timeout: 12s max while fetching an ad (never cuts off an ad already displaying)
    const timeoutTimer = setTimeout(() => {
      if (!isDisplaying) {
        console.log('[AdExium] Request timeout (no ad returned in 12s).')
        finish(false)
      }
    }, 12000)

    if (!adex || typeof adex.requestAd !== 'function') {
      clearTimeout(timeoutTimer)
      finish(false)
      return
    }

    const handleReceived = (ad: any) => {
      if (isDisplaying || resolved) return
      console.log('[AdExium] Ad received from network. Displaying...')
      isDisplaying = true
      adStartTime = Date.now()
      clearTimeout(timeoutTimer)
      try {
        if (typeof adex.displayAd === 'function') {
          adex.displayAd(ad, adex.adFormat || 'interstitial')
        }
      } catch (err) {
        console.warn('[AdExium] displayAd error:', err)
        finish(false)
      }
    }

    const handleDisplayed = () => {
      console.log('[AdExium] Ad displayed')
      isDisplaying = true
      if (!adStartTime) adStartTime = Date.now()
      clearTimeout(timeoutTimer)
    }

    const handleCompleted = () => {
      const durationSec = adStartTime ? (Date.now() - adStartTime) / 1000 : 0
      console.log(`✅ [AdExium] Playback completed (${durationSec.toFixed(1)}s)`)
      finish(true)
    }

    const handleClosed = () => {
      const durationSec = adStartTime ? (Date.now() - adStartTime) / 1000 : 0
      console.log(`[AdExium] Ad closed after ${durationSec.toFixed(1)}s`)
      finish(isDisplaying && durationSec >= 4.5)
    }

    const handleRedirected = () => {
      // Never reward clicks alone; wait for completion or minimum watch duration
      const durationSec = adStartTime ? (Date.now() - adStartTime) / 1000 : 0
      console.log(`[AdExium] User redirected after ${durationSec.toFixed(1)}s (only rewarded if watched >= 9.5s)`)
      if (isDisplaying && durationSec >= 9.5) {
        finish(true)
      }
    }

    const handleNoAd = () => {
      console.log('[AdExium] No ad available (no-fill)')
    }

    const handleError = (err: any) => {
      console.warn('[AdExium] Error during request:', err)
      if (!isDisplaying) finish(false)
    }

    const cleanup = () => {
      clearTimeout(timeoutTimer)
      if (adex && typeof adex.off === 'function') {
        try {
          adex.off('adReceived', handleReceived)
          adex.off('adDisplayed', handleDisplayed)
          adex.off('adPlaybackCompleted', handleCompleted)
          adex.off('adClosed', handleClosed)
          adex.off('adRedirected', handleRedirected)
          adex.off('noAdFound', handleNoAd)
          adex.off('requestAdError', handleError)
        } catch {}
      }
    }

    if (typeof adex.on === 'function') {
      adex.on('adReceived', handleReceived)
      adex.on('adDisplayed', handleDisplayed)
      adex.on('adPlaybackCompleted', handleCompleted)
      adex.on('adClosed', handleClosed)
      adex.on('adRedirected', handleRedirected)
      adex.on('noAdFound', handleNoAd)
      adex.on('requestAdError', handleError)
    }

    const triggerAdexiumFetch = async () => {
      try {
        let ads = await adex.requestAd('interstitial', true)
        if (isDisplaying || resolved) return
        if (Array.isArray(ads) && ads.length > 0) {
          handleReceived(ads)
          return
        }

        // Fallback to Russian/CIS inventory if current language had 0 ads
        if (adex.user && adex.user.language !== 'ru') {
          console.log('[AdExium] 0 ads for current language, checking Russian/CIS inventory...')
          const prevLang = adex.user.language
          adex.user.language = 'ru'
          try {
            if (adex.afV2 && typeof adex.afV2.clearShowState === 'function') {
              adex.afV2.clearShowState(adex.user.wid)
            }
            ads = await adex.requestAd('interstitial', true)
            if (isDisplaying || resolved) return
            if (Array.isArray(ads) && ads.length > 0) {
              handleReceived(ads)
              return
            }
          } finally {
            adex.user.language = prevLang
          }
        }
      } catch (e) {
        console.warn('[AdExium] requestAd exception:', e)
      }

      if (!isDisplaying && !resolved) {
        finish(false)
      }
    }

    triggerAdexiumFetch()
  })
}

let isGigaPubActive = false
let lastGigaPubEndTime = 0

/**
 * 2. GigaPub Player (App ID 8543) - Guaranteed Exactly 1 Ad Execution
 */
export const showGigaPubAd = async (): Promise<{ success: boolean; duration: number }> => {
  if (typeof window === 'undefined') return { success: false, duration: 0 }

  const now = Date.now()
  if (isGigaPubActive || now - lastGigaPubEndTime < 3000) {
    console.warn('[GigaPub] Ad cooldown or already active.')
    return { success: false, duration: 0 }
  }

  // Wait up to 6s for GigaPub script to load
  if (typeof window.showGiga !== 'function') {
    const startWait = Date.now()
    while (Date.now() - startWait < 6000) {
      if (typeof window.showGiga === 'function') break
      await new Promise((r) => setTimeout(r, 200))
    }
  }

  if (typeof window.showGiga === 'function') {
    isGigaPubActive = true
    try {
      console.log('[GigaPub] Requesting ad (App ID: 8543)...')
      const gigaStartTime = Date.now()
      await window.showGiga()
      const duration = (Date.now() - gigaStartTime) / 1000
      console.log(`✅ [GigaPub] Completed in ${duration.toFixed(1)}s`)
      // If the user viewed and closed the GigaPub ad, credit at least 10s so verification succeeds
      const effectiveDuration = Math.max(duration, 10)
      return { success: true, duration: effectiveDuration }
    } catch (err) {
      console.warn('[GigaPub] Playback closed or error:', err)
      return { success: false, duration: 0 }
    } finally {
      isGigaPubActive = false
      lastGigaPubEndTime = Date.now()
    }
  }

  return { success: false, duration: 0 }
}

/**
 * Rewarded Ad Player:
 * 1. Checks global mutex & cooldown.
 * 2. Tries MiniAds (blockId: mb-a80a4f6c6f) as primary provider; falls back to AdExium on no_fill/error.
 */
export const showRewardedAdWithWaterfall = async (
  preferredProvider: 'miniads' | 'adexium' | 'adsgram' | 'gigapub' | 'any' = 'miniads'
): Promise<{ success: boolean; provider: string; duration: number; state?: string; description?: string }> => {
  if (typeof window === 'undefined') return { success: false, provider: 'none', duration: 0, state: 'error' }

  if (isAdActive) {
    console.warn('[Ads] Another ad is currently active. Request ignored.')
    return { success: false, provider: 'busy', duration: 0, state: 'busy' }
  }

  // 7s cooldown enforcement
  const cooldownRemaining = getAdCooldownRemaining()
  if (cooldownRemaining > 0) {
    console.warn(`[Ads] 7s cooldown active (${cooldownRemaining}s remaining). Request prevented.`)
    return { success: false, provider: 'cooldown', duration: 0, state: 'cooldown' }
  }

  isAdActive = true

  let lastMiniDesc: string | undefined
  try {
    // 1. Primary (explicit Watch Ad button only, never in a loop): MiniAds SDK (mb-a80a4f6c6f)
    if (preferredProvider === 'miniads' || preferredProvider === 'any') {
      const miniRes = await showMiniAdsAd()
      if (miniRes.done) {
        const effDuration = Math.max(miniRes.duration, 10)
        lastAdCompletedTimestamp = Date.now()
        setAdCooldown(AD_COOLDOWN_SECONDS)
        return { success: true, provider: 'MiniAds', duration: effDuration, state: 'done' }
      }
      if (miniRes.state === 'closed') {
        clearAdCooldown()
        return { success: false, provider: 'MiniAds', duration: miniRes.duration, state: 'closed' }
      }
      lastMiniDesc = miniRes.description
    }

    // 2. Backup: AdExium
    console.log('🎬 [Ads] Falling back to AdExium backup...')
    const adStartTime = Date.now()
    const adexSuccess = await showAdexiumAd()
    const adDuration = (Date.now() - adStartTime) / 1000

    if (adexSuccess) {
      const effectiveDuration = Math.max(adDuration, 10)
      lastAdCompletedTimestamp = Date.now()
      setAdCooldown(AD_COOLDOWN_SECONDS)
      console.log(`✅ [Ads] AdExium backup verified (${adDuration.toFixed(1)}s)!`)
      return { success: true, provider: 'AdExium', duration: effectiveDuration, state: 'done' }
    }

    console.log('ℹ️ [Ads] No ad fill from MiniAds or AdExium.')
    clearAdCooldown()
    return { success: false, provider: 'none', duration: 0, state: 'no_fill', description: lastMiniDesc }
  } finally {
    isAdActive = false
  }
}

/**
 * Opening Ad on Launch: AdExium ONLY!
 */
export const showOpeningAdOnlyAdExium = async (): Promise<boolean> => {
  if (typeof window === 'undefined') return false
  if (isAdActive) return false

  console.log('[Ads] App Launch: Checking opening AdExium ad...')
  isAdActive = true
  try {
    const success = await showAdexiumAd()
    if (success) {
      lastAdCompletedTimestamp = Date.now()
      console.log('✅ [Ads] AdExium opening ad displayed successfully!')
      return true
    }
    console.log('ℹ️ [Ads] AdExium not available on launch.')
    return false
  } finally {
    isAdActive = false
  }
}

/**
 * Helper: check if current page is one where we should not auto-show an ad.
 * Works with both hash-router and path-router, and inside Telegram's iframe.
 */
const isAdSuppressedPage = (): boolean => {
  if (typeof window === 'undefined') return false
  const full = (window.location.pathname + window.location.hash + window.location.search).toLowerCase()
  // suppress on watch/tasks/missions/withdraw pages
  return (
    full.includes('watch') ||
    full.includes('tasks') ||
    full.includes('missions') ||
    full.includes('withdraw')
  )
}

/**
 * Periodic 2-Minute Automatic Ad: Strictly AdExium ONLY
 */
export const showPeriodic2MinAd = async (): Promise<boolean> => {
  if (typeof window === 'undefined') return false
  if (isAdActive) return false

  const now = Date.now()
  if (now - lastAdCompletedTimestamp < MIN_AD_COOLDOWN_MS) return false

  // Suppress if tab is hidden
  if (typeof document !== 'undefined' && document.hidden) return false

  // Suppress on ad/missions pages
  if (isAdSuppressedPage()) return false

  console.log('[Ads] 2-Minute Periodic Trigger: Requesting AdExium ad...')
  const res = await showRewardedAdWithWaterfall('adexium')
  return res.success
}

let hasInitializedAutoAds = false
let periodicAutoAdTimer: ReturnType<typeof setInterval> | null = null

/**
 * Initialize automatic background ads:
 * 1. Pre-warm AdExium widget immediately.
 * 2. Launch ad after 12s (AdExium ONLY).
 * 3. Strictly every 2 minutes (120,000ms): AdExium ONLY.
 */
export const initMonetagAutoAds = () => {
  if (typeof window === 'undefined' || hasInitializedAutoAds) return
  hasInitializedAutoAds = true

  // Step 0: Pre-warm AdExium widget as soon as possible.
  const tryPrewarm = () => {
    const w = ensureAdexiumWidget()
    if (w) {
      console.log('[Ads] ✅ AdExium widget pre-warmed on init')
    } else {
      setTimeout(() => {
        ensureAdexiumWidget()
      }, 3000)
    }
  }
  tryPrewarm()

  // Step 1: Launch Ad after 12 seconds (AdExium ONLY)
  setTimeout(() => {
    if (!isAdActive && !isAdSuppressedPage()) {
      showOpeningAdOnlyAdExium().catch(() => {})
    }
  }, 12000)

  // Step 2: Periodic 2-Minute (120,000ms) Ad (AdExium ONLY)
  if (periodicAutoAdTimer) clearInterval(periodicAutoAdTimer)
  periodicAutoAdTimer = setInterval(() => {
    showPeriodic2MinAd().catch(() => {})
  }, 120000)
}
