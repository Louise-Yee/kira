import { DisplayCurrency } from '@/lib/display-currency'
import { HOME } from '@/lib/money'
import { CurrencySetup } from '@/screens/currency-setup'
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Navigate, useLocation, useMatch, useNavigate } from 'react-router'
import { AnimatePresence, MotionConfig, motion, useIsPresent, type Variants } from 'motion/react'
import { House, ReceiptText, Repeat, Settings, Users } from 'lucide-react'
import { ChartColumn } from 'lucide-react'
import { useUser, type AppUser } from '@/lib/firebase'
import { useAppLock, type AppLock } from '@/lib/app-lock'
import { setDisplayCurrency, useCategories, useClientInfo, useDefaultGroupLogs, useDirectoryPublisher, useFriendships, useGroupAutoLog, useGroupInvites, useGroupLogs, useGroups, usePendingForMe, useSettings, useTrendWindow } from '@/lib/db'
import { splitFriendships } from '@/lib/friends'
import { todayISO } from '@/lib/date'
import { coinBurst } from '@/lib/haptics'
import { soft } from '@/lib/motion'
import { usePostRecurring } from '@/lib/post-recurring'
import { useSeedDefaults } from '@/lib/seed'
import { useAddLink } from '@/lib/widget'
import { useReceiptLink } from '@/lib/receipt-link'
import { useUpdate } from '@/lib/update'
import { useMediaQuery } from '@/lib/use-media-query'
import { useTabSwipe } from '@/lib/use-tab-swipe'
import { cn } from '@/lib/utils'
import { FabSlideContext, PeekContext } from '@/lib/fab-slide'
import { TabBar, type TabItem } from '@/components/tab-bar'
import { CoinBurst } from '@/components/coin-burst'
import { JoinGroupSheet } from '@/components/join-group-sheet'
import { UpdateSheet } from '@/components/update-sheet'
import { WhatsNewSheet } from '@/components/whats-new-sheet'
import { useWhatsNew } from '@/lib/whats-new'
import { Toaster } from '@/components/toaster'
import { LockScreen } from '@/screens/lock'
import { Home } from '@/screens/home'
import { InsightsScreen } from '@/screens/insights'
import { navPositions, type NavPos } from '@/lib/nav'
import { RecurringScreen } from '@/screens/recurring'
import { SettingsScreen } from '@/screens/settings'
import { ReceiptPage } from '@/screens/receipt-page'
import { PeopleScreen } from '@/screens/people'
import { SplitScreen } from '@/screens/split'
import { SignIn } from '@/screens/sign-in'

// Dev only: open http://localhost:5173/?dev to skip sign-in. Vite strips this from prod builds.
const devUser: AppUser | null =
  import.meta.env.DEV && new URLSearchParams(location.search).has('dev')
    ? { displayName: 'Dev User', photoURL: null, email: 'dev@localhost', uid: 'dev' }
    : null

// Dev only: /?gallery shows the shared components without signing in. The import sits inside the DEV check, so a
// production build drops the gallery and its fake data altogether instead of shipping them unreachable.
const Gallery = import.meta.env.DEV ? lazy(() => import('@/screens/gallery').then((m) => ({ default: m.Gallery }))) : null
const devGallery = import.meta.env.DEV && new URLSearchParams(location.search).has('gallery')

export default function App() {
  const authUser = useUser()
  const user = devUser ?? authUser
  const lock = useAppLock()
  useSeedDefaults(authUser?.uid) // real accounts only: ?dev has no Firebase uid
  usePostRecurring(authUser?.uid)
  useClientInfo(authUser?.uid)
  useDirectoryPublisher(authUser)
  useReceiptLink()
  const shareId = useMatch('/r/:id')?.params.id
  if (shareId) return <MotionConfig reducedMotion="user"><ReceiptPage id={shareId} /></MotionConfig>
  if (devGallery && Gallery) return <MotionConfig reducedMotion="user"><Suspense fallback={null}><Gallery /></Suspense></MotionConfig>
  return (
    <MotionConfig reducedMotion="user">
      {user === undefined || lock.enabled === undefined ? null : user ? (
        lock.enabled && !lock.unlocked ? <LockScreen onUnlock={lock.unlock} onReset={lock.reset} /> : <Shell user={user} lock={lock} />
      ) : <SignIn />}
    </MotionConfig>
  )
}

const baseTabs = [
  { id: 'home', label: 'Home', icon: House },
  { id: 'insights', label: 'Insights', icon: ChartColumn },
  { id: 'recurring', label: 'Recurring', icon: Repeat },
  { id: 'split', label: 'Split', icon: ReceiptText },
  { id: 'people', label: 'People', icon: Users },
  { id: 'settings', label: 'Settings', icon: Settings },
] as const satisfies readonly TabItem<string>[]

type Tab = (typeof baseTabs)[number]['id']

/** The screens that have no floating Add button: going to or from one of them is when the button slides. */
const hasNoFab = (t: Tab) => t === 'settings' || t === 'people' || t === 'insights'

const paths: Record<Tab, string> = { home: '/', insights: '/insights', recurring: '/recurring', split: '/split', people: '/people', settings: '/settings' }

const NAV_KEY = 'kira.navPos'

function readNavPos(): NavPos {
  try {
    const v = localStorage.getItem(NAV_KEY)
    return navPositions.find((p) => p === v) ?? 'left'
  } catch {
    return 'left'
  }
}

/** `cut`: the change came from a swipe, so the old page is already off screen and just goes. */
type Slide = { dir: number; lg: boolean; cut: boolean }

// Phones: pages slide horizontally by tab order. lg (vertical nav): the old fade-up.
const page: Variants = {
  enter: ({ dir, lg }: Slide) => (lg ? { opacity: 0, y: 12 } : { x: `${dir * 100}%`, opacity: 0 }),
  center: { x: 0, y: 0, opacity: 1 },
  // A cut has no curve to it (not a linear tween): the page is already off screen.
  exit: ({ dir, lg, cut }: Slide) =>
    cut ? { opacity: 0, transition: { duration: 0 } } : lg ? { opacity: 0, y: -8 } : { x: `${-dir * 100}%`, opacity: 0 },
}

/** A page sliding out stays on screen for its exit animation; it can't be tapped or read out meanwhile. */
function Leaving({ children }: { children: ReactNode }) {
  return <div inert={!useIsPresent()}>{children}</div>
}

function Shell({ user, lock }: { user: AppUser; lock: AppLock }) {
  const settings = useSettings(user.uid)
  const { pathname, search } = useLocation()
  const joinToken = useMatch('/join/:token')?.params.token
  const navigate = useNavigate()
  const friendships = useFriendships(user.uid)
  const groups = useGroups(user.uid)
  const groupInvites = useGroupInvites(user.uid)
  const [burst, setBurst] = useState<DOMRect | null>(null)
  const logs = useGroupLogs(user.uid)
  const categories = useCategories(user.uid)
  useDefaultGroupLogs(user.uid, groups, logs, categories)
  useGroupAutoLog(user.uid, groups, logs)
  const toConfirm = usePendingForMe(user.uid, groups?.map((g) => g.id) ?? [])
  // The People tab's dot: friend requests and payments waiting for me.
  const requests = splitFriendships(friendships ?? [], user.uid).incoming.length + toConfirm.length + (groupInvites?.length ?? 0)
  const tabs = baseTabs.map((t) => (t.id === 'people' ? { ...t, badge: requests } : t))
  const current = tabs.find((t) => paths[t.id] === pathname)
  // A group invite link (/join/…) opens its sheet over the People tab.
  const tab: Tab = current?.id ?? (joinToken ? 'people' : 'home')
  // The group just joined by link, opened once. Not in the history state: a sheet's back entry has none, so going
  // back through it would drop it and bring it back, remounting People into the group again (#125). `at` reopens it
  // when the same link is opened twice.
  const [joined, setJoined] = useState<{ gid: string; at: number }>()
  // Only for this visit to People: coming back from another tab shows People as usual.
  if (joined && tab !== 'people') setJoined(undefined)
  // Slide direction and previous tab follow the URL, so back/forward and refresh animate like a tap.
  const [nav, setNav] = useState<{ tab: Tab; from: Tab; dir: number }>({ tab, from: tab, dir: 1 })
  if (nav.tab !== tab) {
    const delta = tabs.findIndex((t) => t.id === tab) - tabs.findIndex((t) => t.id === nav.tab)
    setNav({ tab, from: nav.tab, dir: Math.sign(delta) || 1 })
  }
  const { dir, from } = nav
  const [navPos, setNavPos] = useState<NavPos>(readNavPos)
  const lg = useMediaQuery('(min-width: 1024px)')
  // ponytail: read once per mount, so "Today" and the trend window go stale if the app stays open past midnight.
  const [today] = useState(todayISO)
  const [ym, setYm] = useState(today.slice(0, 7))
  // One listener for the 6 months Home and Insights read. Mounted here, so switching tabs never detaches it
  // (Firestore drops a query's resume token with its last listener, and re-attaching re-reads the whole window).
  const trend = useTrendWindow(user.uid, today.slice(0, 7))
  // The floating Add button reads this to stay clear of a right-hand sidebar.
  useEffect(() => {
    document.documentElement.dataset.nav = navPos
  }, [navPos])
  const side = navPos !== 'bottom'
  // The window scroll carries over between tabs; reset it so the new page doesn't land mid-scroll. Before paint, so a
  // swiped-in page (shown at the top of the screen while it peeked) doesn't jump.
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [tab])
  const update = useUpdate()
  const whatsNew = useWhatsNew()
  // The tab reached by the last swipe: its change cuts instead of sliding (it already slid in under the finger).
  const [swipedTo, setSwipedTo] = useState<Tab | null>(null)
  const slide: Slide = { dir, lg, cut: swipedTo === tab }

  // The widget's "+" opens kira://add: jump to Home, then Home opens the add sheet.
  const [addRequest, setAddRequest] = useState(0)
  useAddLink(() => {
    if (pathname !== '/') navigate({ pathname: '/', search })
    setYm(today.slice(0, 7))
    setAddRequest((n) => n + 1)
  })

  // `search` is kept so the dev-only ?dev / ?gallery flags survive navigation.
  const go = (id: Tab) => {
    if (id !== tab) navigate({ pathname: paths[id], search })
  }
  // Swipe sideways for the next or previous tab (phones and tablets; not beside the lg sidebar).
  const pageRef = useRef<HTMLDivElement>(null)
  const index = tabs.findIndex((t) => t.id === tab)
  const swipe = useTabSwipe(
    !(lg && side),
    pageRef,
    tab,
    (d) => !!tabs[index + d],
    (d) => {
      const next = tabs[index + d]
      if (!next) return
      setSwipedTo(next.id)
      go(next.id)
    },
  )
  const peekTab = swipe.peek ? tabs[index + swipe.peek]?.id : undefined
  const screen = (id: Tab) => {
    if (id === 'home') return <Home user={user} today={today} ym={ym} onYm={setYm} addRequest={addRequest} trend={trend} />
    if (id === 'insights') return <InsightsScreen uid={user.uid} today={today} ym={ym} onYm={setYm} trend={trend} />
    if (id === 'settings') return <SettingsScreen user={user} navPos={navPos} onNavPos={changeNavPos} update={update.update} onUpdate={update.show} lock={lock} />
    if (id === 'recurring') return <RecurringScreen user={user} />
    if (id === 'split') return <SplitScreen user={user} today={today} />
    return <PeopleScreen key={joined?.at} user={user} friendships={friendships} groups={groups} toConfirm={toConfirm} groupInvites={groupInvites ?? []} logs={logs} openGroupId={joined?.gid} />
  }
  const changeNavPos = (p: NavPos) => {
    setNavPos(p)
    try {
      localStorage.setItem(NAV_KEY, p)
    } catch {
      // storage blocked: the choice just won't persist
    }
  }

  // Asked once, before anything else: the currency totals are shown in (settings load fast, from the cache).
  if (settings && !settings.displayCurrency) return <CurrencySetup onPick={(c) => setDisplayCurrency(user.uid, c)} />
  if (!current && !joinToken) return <Navigate to={{ pathname: '/', search }} replace />

  return (
    <DisplayCurrency value={settings?.displayCurrency ?? HOME}>
    <div className={cn('mx-auto min-h-dvh max-w-5xl lg:flex lg:gap-8 lg:p-6', navPos === 'right' && 'lg:flex-row-reverse')}>
      <Toaster />
      <TabBar tabs={tabs} active={tab} onChange={go} side={side} drag={swipe.progress} cut={slide.cut} />

      <FabSlideContext value={hasNoFab(tab) || hasNoFab(from)}>
      <main className={cn('relative flex-1 overflow-x-clip px-5 pb-32', side && 'lg:p-0 lg:pb-24')}>
        {/* Follows the finger during a swipe; the peeking tab sits one column over, so it slides in alongside. */}
        <motion.div className="relative" style={{ x: swipe.x }}>
          <AnimatePresence mode="popLayout" initial={false} custom={slide}>
            {[tab, ...(peekTab ? [peekTab] : [])].map((id) => {
              const peeking = id !== tab
              const { box } = swipe
              return (
                <motion.div
                  // Same key when a peeking tab becomes the current one, so it stays mounted with its data.
                  key={id}
                  ref={peeking ? undefined : pageRef}
                  custom={slide}
                  variants={page}
                  initial={peeking ? false : 'enter'}
                  animate="center"
                  exit="exit"
                  transition={soft}
                  inert={peeking}
                  className={peeking ? 'absolute' : undefined}
                  style={peeking ? { top: box.top, left: box.left + swipe.peek * box.shift, width: box.width } : undefined}
                >
                  <PeekContext value={peeking}>
                    <Leaving>{screen(id)}</Leaving>
                  </PeekContext>
                </motion.div>
              )
            })}
          </AnimatePresence>
        </motion.div>
      </main>
      </FabSlideContext>
      {joinToken && (
        <JoinGroupSheet
          token={joinToken}
          me={user}
          groups={groups}
          onClose={() => navigate({ pathname: '/people', search })}
          onJoined={(groupId, isNew, button) => {
            if (isNew) {
              coinBurst()
              setBurst(button)
            }
            setJoined({ gid: groupId, at: Date.now() })
            navigate({ pathname: '/people', search })
          }}
        />
      )}
      {burst && <CoinBurst from={burst} onDone={() => setBurst(null)} />}
      <UpdateSheet open={update.open} update={update.update} onLater={update.later} />
      {/* Once after an update, and never on top of the update sheet. */}
      <WhatsNewSheet open={whatsNew.open && !update.open} onClose={whatsNew.close} entries={whatsNew.entries} />
    </div>
    </DisplayCurrency>
  )
}
