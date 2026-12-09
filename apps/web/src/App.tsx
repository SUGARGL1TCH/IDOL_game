import { useEffect, useMemo, useState } from 'react';
import {
  ARCHETYPE_LABELS,
  BALANCE,
  CONCEPT_LABELS,
  DIFFICULTY_LABELS,
  FOCUS_LABELS,
  GENRE_LABELS,
  OUTFIT_CATALOG,
  PRODUCER_TIERS,
  RELEASE_TYPE_LABELS,
  SCHEDULE_TYPE_LABELS,
  TRAINING_LABELS,
  VENUE_LABELS,
  awardSeasonForWeek,
  getOutfitDefinition,
  getProducerTier,
  getReleaseTypeConfig,
  getTrainingQuote,
  marketAlignment,
  nextAwardWeek,
  overallRating,
  productionCost,
  projectPerformance,
  projectedReleaseWeek,
  quoteScheduleEvent,
  traitLabel,
} from '@label/game-core';
import {
  ARCHETYPES,
  CONCEPTS,
  DIFFICULTIES,
  FOCUSES,
  GENRES,
  PERFORMANCE_VENUES,
  PROGRAMS,
  RELEASE_TYPES,
  SCHEDULE_EVENT_TYPES,
  type Archetype,
  type AwardCategoryView,
  type AwardShowView,
  type BrandOfferView,
  type CompanyCreateInput,
  type Concept,
  type Difficulty,
  type Focus,
  type Genre,
  type GroupView,
  type MemberView,
  type OutfitId,
  type PerformanceVenue,
  type Program,
  type CompanyView,
  type ReleaseInput,
  type ReleaseType,
  type ScheduleEventType,
  type ScheduleEventView,
  type Stats,
} from '@label/shared-types';
import { useGameStore } from './store';
import { connectSocket, disconnectSocket, type RealtimeEvent } from './socket';
import { SceneCanvas } from './components/SceneCanvas';
import { OutfitAvatar } from './components/OutfitAvatar';
import { trackEvent } from './analytics';
import {
  isSoundEnabled,
  playAwardStinger,
  playClick,
  playError,
  setSoundEnabled,
} from './sound';

const EMBLEMS = ['✦', '♛', '◈', '☾', '⚡', '✹', '❖', '♬'];
const STAT_LABELS: Record<keyof MemberView['stats'], string> = {
  vocal: 'Vocal',
  dance: 'Dance',
  rap: 'Rap',
  visual: 'Visual',
  charisma: 'Charisma',
};

const formatCr = (value: number) => `${Math.round(value).toLocaleString('en-US')} Cr`;
const formatNumber = (value: number) => Math.round(value).toLocaleString('en-US');

export function App() {
  const { state, user, loading, error, notice, clearError, clearNotice, init, refresh, notify } =
    useGameStore();

  useEffect(() => {
    trackEvent('app_open', true);
    void init();
  }, [init]);

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('button')) playClick();
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, []);

  useEffect(() => {
    if (error) playError();
  }, [error]);

  useEffect(() => {
    if (!user || !state?.world?.id) {
      disconnectSocket();
      return;
    }
    connectSocket((event: RealtimeEvent, payload: unknown) => {
      const store = useGameStore.getState();
      if (event === 'world:tick') {
        const tick = payload as { week?: number; actorUserId?: string };
        if (tick.actorUserId !== user.id) {
          store.notify(`Live update: the world advanced to week ${tick.week}.`);
        }
        void store.refresh();
      } else if (event === 'award:nominations') {
        store.notify('Award nominations just dropped. Check the Awards tab.');
        void store.refresh();
      } else if (event === 'award:results') {
        store.notify('The Starlight Awards results are in.');
        playAwardStinger();
        void store.refresh();
      } else if (event === 'rival:event') {
        const rival = payload as { masked?: boolean; message?: string; messages?: string[] };
        store.notify(
          rival.masked
            ? rival.message ?? 'A rival label made a major move.'
            : rival.messages?.[0] ?? 'A rival label made a major move.',
        );
        void store.refresh();
      } else if (event === 'world:update') {
        void store.refresh();
      }
    });
    return () => disconnectSocket();
  }, [user, state?.world?.id, refresh, notify]);

  if (loading) {
    return (
      <div className="boot-screen">
        <div className="boot-mark">✦</div>
        <h1>Label Tycoon</h1>
        <p>Warming up the studio…</p>
      </div>
    );
  }

  return (
    <div className="app-shell">
      {error && (
        <div className="toast-error" role="alert">
          <span>{error}</span>
          <button type="button" className="toast-close" onClick={clearError} aria-label="Dismiss error">
            ×
          </button>
        </div>
      )}
      {notice && (
        <div className="toast-info" role="status">
          <span>{notice}</span>
          <button type="button" className="toast-close" onClick={clearNotice} aria-label="Dismiss notification">
            ×
          </button>
        </div>
      )}
      {!user ? (
        <AuthScreen />
      ) : state?.company ? (
        <Dashboard company={state.company} />
      ) : state?.world ? (
        <CompanyCreation />
      ) : state ? (
        <Lobby />
      ) : (
        <div className="boot-screen">
          <div className="boot-mark">✦</div>
          <h1>Connection lost</h1>
          <p>Refresh the page to reconnect to your label.</p>
        </div>
      )}
    </div>
  );
}

function AuthScreen() {
  const { login, register, continueAsGuest, authBusy } = useGameStore();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [guestName, setGuestName] = useState('');

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (authBusy) return;
    if (mode === 'login') void login(email, password);
    else void register(email, password, displayName);
  };

  return (
    <main className="auth-screen">
      <section className="auth-hero">
        <div className="brand-lockup">
          <span className="brand-mark">✦</span>
          <span>LABEL TYCOON</span>
        </div>
        <h1>
          Every hit starts
          <br />
          <em>with a risk.</em>
        </h1>
        <p>
          Sign in to your label, pick up where you left off, or start a guest save and see how far
          one office can go.
        </p>
        <div className="auth-feature-list">
          <span>✦ Multiplayer worlds with invite codes</span>
          <span>♬ Rival AI labels and shared awards</span>
          <span>◈ Live WebSocket updates</span>
        </div>
        <div className="version-stamp">
          <span className="live-dot" /> v1.1 · Idol Styling
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-tabs">
          <button
            type="button"
            className={mode === 'login' ? 'active' : ''}
            onClick={() => setMode('login')}
          >
            Sign in
          </button>
          <button
            type="button"
            className={mode === 'register' ? 'active' : ''}
            onClick={() => setMode('register')}
          >
            Create account
          </button>
        </div>
        <h2>{mode === 'login' ? 'Back to the office' : 'Found your label'}</h2>
        <p className="muted">
          {mode === 'login'
            ? 'Your company, roster and awards history are waiting.'
            : 'Email and password keeps your save available on any browser.'}
        </p>
        <form onSubmit={submit} className="auth-form">
          {mode === 'register' && (
            <label className="field">
              <span>Display name</span>
              <input
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                placeholder="Demo Producer"
                minLength={2}
                maxLength={32}
                required
              />
            </label>
          )}
          <label className="field">
            <span>Email</span>
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@label.com"
              autoComplete="email"
              required
            />
          </label>
          <label className="field">
            <span>Password</span>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="At least 6 characters"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              minLength={6}
              required
            />
          </label>
          <button type="submit" className="primary-btn big" disabled={authBusy}>
            {authBusy ? 'Opening the office…' : mode === 'login' ? 'Sign in' : 'Create account'}
          </button>
        </form>
        <div className="auth-divider"><span>or</span></div>
        <label className="field">
          <span>Guest display name <small>(optional)</small></span>
          <input
            value={guestName}
            onChange={(event) => setGuestName(event.target.value)}
            placeholder="Leave blank for a random name"
            maxLength={32}
          />
        </label>
        <button
          type="button"
          className="secondary-btn big"
          disabled={authBusy}
          onClick={() => void continueAsGuest(guestName.trim() || undefined)}
        >
          Continue as guest
        </button>
        <p className="auth-demo">
          Demo account: <code>demo@labeltycoon.dev</code> / <code>demo1234</code>
        </p>
      </section>
    </main>
  );
}

function Lobby() {
  const {
    user,
    publicWorlds,
    worldsLoading,
    busy,
    loadPublicWorlds,
    createWorld,
    joinWorld,
    logout,
  } = useGameStore();
  const [worldName, setWorldName] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [maxCompanies, setMaxCompanies] = useState<number>(BALANCE.worlds.defaultMaxCompanies);
  const [fogOfWar, setFogOfWar] = useState(true);
  const [inviteCode, setInviteCode] = useState('');

  useEffect(() => {
    void loadPublicWorlds();
  }, [loadPublicWorlds]);

  const create = (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    void createWorld({ name: worldName, isPublic, maxCompanies, fogOfWar });
  };

  const join = (event: React.FormEvent) => {
    event.preventDefault();
    if (busy || inviteCode.trim().length < 4) return;
    void joinWorld(inviteCode.trim().toUpperCase());
  };

  return (
    <div className="lobby-shell">
      <header className="lobby-header">
        <div className="brand-lockup">
          <span className="brand-mark">✦</span>
          <span>LABEL TYCOON</span>
        </div>
        <div className="lobby-user">
          <span className="user-pill">{user?.displayName}{user?.isGuest ? ' · Guest' : ''}</span>
          <button type="button" className="ghost-btn" onClick={() => void logout()}>Log out</button>
        </div>
      </header>

      <main className="lobby-screen">
        <section className="lobby-hero">
          <div className="panel-kicker">MULTIPLAYER WORLDS</div>
          <h1>Find your <em>circuit.</em></h1>
          <p>
            Every world is a persistent label ecosystem. Share an invite code, race rival AI
            companies and meet at the same awards ceremonies — asynchronously.
          </p>
          <div className="lobby-features">
            <span><strong>{BALANCE.worlds.minCompanies}–{BALANCE.worlds.maxCompanies}</strong> companies per world</span>
            <span><strong>Shared</strong> tick cooldown</span>
            <span><strong>Live</strong> award broadcasts</span>
          </div>
        </section>

        <section className="lobby-grid">
          <div className="panel lobby-create-panel">
            <div className="panel-kicker">NEW WORLD</div>
            <h2>Open a world</h2>
            <p className="muted">You will create your company after the world is founded.</p>
            <form onSubmit={create} className="lobby-form">
              <label className="field">
                <span>World name</span>
                <input
                  value={worldName}
                  onChange={(event) => setWorldName(event.target.value)}
                  placeholder="e.g. Neon Circuit"
                  minLength={3}
                  maxLength={40}
                  required
                />
              </label>
              <div className="two-col">
                <label className="field">
                  <span>Max companies</span>
                  <select value={maxCompanies} onChange={(event) => setMaxCompanies(Number(event.target.value))}>
                    {Array.from(
                      { length: BALANCE.worlds.maxCompanies - BALANCE.worlds.minCompanies + 1 },
                      (_, index) => BALANCE.worlds.minCompanies + index,
                    ).map((count) => (
                      <option key={count} value={count}>{count} companies</option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Fog of war</span>
                  <select value={fogOfWar ? 'on' : 'off'} onChange={(event) => setFogOfWar(event.target.value === 'on')}>
                    <option value="on">On — hide rival details</option>
                    <option value="off">Off — full intelligence</option>
                  </select>
                </label>
              </div>
              <label className="check-line">
                <input type="checkbox" checked={isPublic} onChange={(event) => setIsPublic(event.target.checked)} />
                <span>List this world in the public lobby</span>
              </label>
              <button type="submit" className="primary-btn big" disabled={busy !== null}>
                {busy === 'world' ? 'Founding world…' : 'Create world'}
              </button>
            </form>
          </div>

          <div className="panel lobby-join-panel">
            <div className="panel-kicker">INVITE</div>
            <h2>Join a friend</h2>
            <p className="muted">Enter the six-character invite code from another player.</p>
            <form onSubmit={join} className="lobby-form">
              <label className="field">
                <span>Invite code</span>
                <input
                  value={inviteCode}
                  onChange={(event) => setInviteCode(event.target.value.toUpperCase())}
                  placeholder="DEMO24"
                  maxLength={12}
                  required
                />
              </label>
              <button type="submit" className="secondary-btn big" disabled={busy !== null || inviteCode.trim().length < 4}>
                {busy === 'world' ? 'Joining…' : 'Join world'}
              </button>
            </form>
          </div>
        </section>

        <section className="panel public-lobby-panel">
          <div className="panel-heading">
            <div>
              <div className="panel-kicker">PUBLIC LOBBY</div>
              <h2>Open worlds</h2>
            </div>
            <div className="panel-heading-actions">
              <span className="count-pill">{publicWorlds.length} listed</span>
              <button type="button" className="small-btn" onClick={() => void loadPublicWorlds()}>
                Refresh
              </button>
            </div>
          </div>
          {worldsLoading ? (
            <p className="muted">Scanning the airwaves…</p>
          ) : publicWorlds.length === 0 ? (
            <p className="muted">No public worlds yet. Open the first one.</p>
          ) : (
            <div className="public-world-list">
              {publicWorlds.map((world) => (
                <article className="public-world-row" key={world.id}>
                  <div className="world-orbit">◈</div>
                  <div>
                    <strong>{world.name}</strong>
                    <span>Week {world.currentWeek} · {world.humanCount} player{world.humanCount === 1 ? '' : 's'} · {world.companyCount}/{world.maxCompanies} companies</span>
                  </div>
                  <button
                    type="button"
                    className="small-btn"
                    disabled={world.isFull || busy !== null}
                    onClick={() => void joinWorld(world.id)}
                  >
                    {world.isFull ? 'Full' : 'Join'}
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

function CompanyCreation() {
  const createCompany = useGameStore((store) => store.createCompany);
  const busy = useGameStore((store) => store.busy);
  const world = useGameStore((store) => store.state?.world);
  const [form, setForm] = useState<CompanyCreateInput>({
    name: '',
    emblem: EMBLEMS[0]!,
    focus: 'VOCAL',
    genre: 'POP',
    archetype: 'COED',
    difficulty: 'NORMAL',
  });

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    void createCompany({ ...form, name: form.name.trim() });
  };

  return (
    <main className="creation-screen">
      <section className="creation-hero">
        <div className="brand-lockup">
          <span className="brand-mark">✦</span>
          <span>LABEL TYCOON</span>
        </div>
        <h1>
          Build the label.
          <br />
          <em>Make them stars.</em>
        </h1>
        <p className="hero-copy">
          Hire raw talent, shape a group, release music and chase the biggest stages in the
          industry. Your first office is small. Your ambition is not.
        </p>
        <ol className="loop-strip">
          {['Hire', 'Train', 'Form', 'Release', 'Perform', 'Win'].map((step, index) => (
            <li key={step}>
              <span>{String(index + 1).padStart(2, '0')}</span>
              {step}
            </li>
          ))}
        </ol>
        <div className="version-stamp">
          <span className="live-dot" /> v1.1 · Idol Styling
        </div>
      </section>

      <section className="creation-panel">
        <div className="panel-kicker">NEW COMPANY</div>
        <h2>Found your label</h2>
        <p className="muted">This identity is yours for the rest of the run. Choose carefully.</p>
        {world && (
          <div className="world-context">
            <span>JOINING</span>
            <strong>{world.name}</strong>
            <small>{world.companyCount}/{world.maxCompanies} companies · invite {world.inviteCode}</small>
          </div>
        )}

        <form onSubmit={submit} className="creation-form">
          <label className="field">
            <span>Company name</span>
            <input
              value={form.name}
              maxLength={BALANCE.company.maxNameLength}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              placeholder="e.g. Aurora Sound"
              autoFocus
              required
            />
            <small>{form.name.length}/{BALANCE.company.maxNameLength} characters</small>
          </label>

          <fieldset className="field">
            <legend>Company emblem</legend>
            <div className="emblem-row">
              {EMBLEMS.map((emblem) => (
                <button
                  key={emblem}
                  type="button"
                  className={`emblem-choice ${form.emblem === emblem ? 'selected' : ''}`}
                  onClick={() => setForm({ ...form, emblem })}
                  aria-label={`Use emblem ${emblem}`}
                >
                  {emblem}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="field">
            <legend>Starting focus</legend>
            <div className="focus-grid">
              {FOCUSES.map((focus) => (
                <button
                  key={focus}
                  type="button"
                  className={`focus-choice ${form.focus === focus ? 'selected' : ''}`}
                  onClick={() => setForm({ ...form, focus })}
                >
                  <strong>{FOCUS_LABELS[focus]}</strong>
                  <small>Training &amp; talent edge</small>
                </button>
              ))}
            </div>
          </fieldset>

          <div className="two-col">
            <label className="field">
              <span>Preferred genre</span>
              <select
                value={form.genre}
                onChange={(event) => setForm({ ...form, genre: event.target.value as Genre })}
              >
                {GENRES.map((genre) => (
                  <option key={genre} value={genre}>
                    {GENRE_LABELS[genre]}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Group archetype</span>
              <select
                value={form.archetype}
                onChange={(event) =>
                  setForm({ ...form, archetype: event.target.value as Archetype })
                }
              >
                {ARCHETYPES.map((archetype) => (
                  <option key={archetype} value={archetype}>
                    {ARCHETYPE_LABELS[archetype]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <fieldset className="field">
            <legend>Difficulty</legend>
            <div className="difficulty-grid">
              {DIFFICULTIES.map((difficulty) => (
                <button
                  key={difficulty}
                  type="button"
                  className={`difficulty-choice ${form.difficulty === difficulty ? 'selected' : ''}`}
                  onClick={() => setForm({ ...form, difficulty })}
                >
                  <strong>{DIFFICULTY_LABELS[difficulty]}</strong>
                  <span>{formatCr(BALANCE.company.startingCash[difficulty])}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <button type="submit" className="primary-btn big" disabled={busy !== null}>
            {busy === 'create' ? 'Signing the lease…' : `Start with ${formatCr(BALANCE.company.startingCash[form.difficulty])}`}
          </button>
        </form>
      </section>
    </main>
  );
}

function Dashboard({ company }: { company: CompanyView }) {
  const {
    state,
    user,
    busy,
    hire,
    train,
    styleMember,
    createGroup,
    produceRelease,
    advance,
    reset,
    logout,
  } = useGameStore();
  const [trainingMember, setTrainingMember] = useState<MemberView | null>(null);
  const [stylingMember, setStylingMember] = useState<MemberView | null>(null);
  const [showGroupForm, setShowGroupForm] = useState(false);
  const [studioGroup, setStudioGroup] = useState<GroupView | null>(null);
  const [view, setView] = useState<'overview' | 'promotion' | 'schedule' | 'awards'>('overview');
  const [showTutorial, setShowTutorial] = useState(() => {
    try {
      return localStorage.getItem('label-tycoon-tutorial') !== 'done';
    } catch {
      return true;
    }
  });
  const scene =
    view === 'promotion'
      ? 'stage'
      : view === 'schedule'
        ? 'board'
        : view === 'awards'
          ? 'redcarpet'
          : 'office';
  const gameOver = state?.gameOver ?? false;
  const rosterFull = company.members.length >= BALANCE.company.rosterCap;
  const ungroupedCount = company.members.filter((member) => member.groupId === null).length;
  const averageOverall = useMemo(
    () =>
      company.members.length
        ? Math.round(
            company.members.reduce((total, member) => total + overallRating(member.stats), 0) /
              company.members.length,
          )
        : 0,
    [company.members],
  );

  const confirmReset = () => {
    if (window.confirm('Restart this label? Your roster, groups, releases and schedule will be erased. Rivals stay in the world.')) {
      void reset();
    }
  };

  return (
    <div className="game-shell">
      <header className="topbar">
        <div className="topbar-brand">
          <span className="company-emblem">{company.emblem}</span>
          <div>
            <div className="eyebrow">THE LABEL</div>
            <h1>{company.name}</h1>
          </div>
        </div>
        <div className="topbar-metrics">
          <Metric label="Cash" value={formatCr(company.cash)} tone={company.cash < 0 ? 'danger' : 'cash'} />
          <Metric label="Week" value={String(company.week).padStart(2, '0')} />
          <Metric label="Reputation" value={formatNumber(company.reputation)} tone="violet" />
        </div>
        <div className="topbar-actions">
          {user && (
            <span className="user-pill">
              {user.displayName}
              {user.isGuest ? ' · Guest' : ''}
            </span>
          )}
          <span className="save-state"><span className="live-dot" /> CLOUD SAVE</span>
          <SoundToggle />
          <button type="button" className="ghost-btn" onClick={() => setShowTutorial(true)}>
            Guide
          </button>
          <button type="button" className="ghost-btn" onClick={confirmReset}>
            Restart label
          </button>
          <button type="button" className="ghost-btn" onClick={() => void logout()}>
            Log out
          </button>
        </div>
      </header>

      <main className="dashboard">
        <nav className="view-tabs" aria-label="Main sections">
          <button
            type="button"
            className={view === 'overview' ? 'active' : ''}
            onClick={() => setView('overview')}
          >
            Overview
          </button>
          <button
            type="button"
            className={view === 'promotion' ? 'active' : ''}
            onClick={() => setView('promotion')}
          >
            Promotion
          </button>
          <button
            type="button"
            className={view === 'schedule' ? 'active' : ''}
            onClick={() => setView('schedule')}
          >
            Schedule
          </button>
          <button
            type="button"
            className={view === 'awards' ? 'active' : ''}
            onClick={() => setView('awards')}
          >
            Awards
          </button>
          <span className="view-tabs-note">v1.1 · Idol Styling</span>
        </nav>

        <SceneCanvas scene={scene} />

        {view === 'overview' && (
          <>
        <section className="overview-row">
          <div className="welcome-card">
            <div>
              <div className="panel-kicker">WEEK {String(company.week).padStart(2, '0')} BRIEFING</div>
              <h2>Your roster is {company.members.length ? 'taking shape.' : 'still empty.'}</h2>
              <p>
                {company.members.length
                  ? 'Keep energy high, form a lineup, then turn studio time into streaming revenue.'
                  : `Hire your first artists. ${BALANCE.group.minMembers} of them can form a group and enter the studio.`}
              </p>
            </div>
            <div className="welcome-actions">
              <button
                type="button"
                className="primary-btn"
                onClick={() => void hire()}
                disabled={busy !== null || rosterFull}
              >
                {busy === 'hire' ? 'Scouting…' : rosterFull ? 'Roster full' : 'Hire from this week’s pool'}
              </button>
              <button
                type="button"
                className="secondary-btn"
                onClick={() => void advance()}
                disabled={busy !== null || gameOver}
              >
                {busy === 'advance' ? 'Closing the week…' : 'Advance week →'}
              </button>
            </div>
          </div>
          <div className="stat-grid">
            <StatCard label="Weekly upkeep" value={formatCr(state?.upkeep ?? 0)} detail="salaries + facilities" />
            <StatCard label="Roster" value={`${company.members.length} / ${BALANCE.company.rosterCap}`} detail={`${company.members.length} signed artists`} />
            <StatCard label="Average OVR" value={averageOverall ? String(averageOverall) : '—'} detail="team strength" />
            <StatCard
              label="Focus"
              value={FOCUS_LABELS[company.focus]}
              detail={`${GENRE_LABELS[company.genre]} · ${ARCHETYPE_LABELS[company.archetype]}`}
            />
          </div>
        </section>

        <MarketStrip company={company} />

        <section className="main-grid">
          <div className="panel roster-panel">
            <div className="panel-heading">
              <div>
                <div className="panel-kicker">ROSTER</div>
                <h2>Artists</h2>
              </div>
              <span className="count-pill">{company.members.length} signed</span>
            </div>
            {company.members.length === 0 ? (
              <div className="empty-roster">
                <div className="empty-icon">♬</div>
                <h3>No artists yet</h3>
                <p>Your first hire is one click away. Each candidate has different stats, traits and salary expectations.</p>
                <button type="button" className="primary-btn" onClick={() => void hire()} disabled={busy !== null}>
                  {busy === 'hire' ? 'Scouting…' : 'Hire first artist'}
                </button>
              </div>
            ) : (
              <div className="member-list">
                {company.members.map((member) => (
                  <MemberCard
                    key={member.id}
                    member={member}
                    week={company.week}
                    busy={busy === `train:${member.id}`}
                    onTrain={() => setTrainingMember(member)}
                    onStyle={() => setStylingMember(member)}
                  />
                ))}
              </div>
            )}
          </div>

          <aside className="side-stack">
            <section className="panel log-panel">
              <div className="panel-heading">
                <div>
                  <div className="panel-kicker">LIVE FEED</div>
                  <h2>Event log</h2>
                </div>
                <span className="count-pill">{state?.eventLog.length ?? 0}</span>
              </div>
              <div className="log-list">
                {state?.eventLog.length ? (
                  state.eventLog.map((entry) => (
                    <div className="log-entry" key={entry.id}>
                      <span className={`log-dot kind-${entry.kind}`} />
                      <div>
                        <p>{entry.message}</p>
                        <small>Week {entry.week} · {entry.kind}</small>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="muted">Activity will appear here as you play.</p>
                )}
              </div>
            </section>

            <section className="panel tip-panel">
              <div className="panel-kicker">V1.1 SHIPPED</div>
              <h3>The full label loop</h3>
              <p>Hire, train, form, compose, promote, perform, tour the calendar and chase awards.</p>
              <div className="roadmap-line">
                <span className="done">Worlds</span>
                <span className="done">Markets</span>
                <span className="done">Polish</span>
                <span className="done">Live</span>
              </div>
            </section>
          </aside>
        </section>

        <section className="groups-section">
          <div className="panel groups-panel">
            <div className="panel-heading">
              <div>
                <div className="panel-kicker">LINEUPS</div>
                <h2>Groups</h2>
              </div>
              <div className="panel-heading-actions">
                <span className="count-pill">{company.groups.length} formed</span>
                <button
                  type="button"
                  className="small-btn"
                  disabled={busy !== null || ungroupedCount < BALANCE.group.minMembers}
                  onClick={() => setShowGroupForm(true)}
                >
                  + Form group
                </button>
              </div>
            </div>
            {company.groups.length === 0 ? (
              <div className="empty-groups">
                <div className="empty-icon">✦</div>
                <h3>Build your first lineup</h3>
                <p>
                  Pick {BALANCE.group.minMembers}–{BALANCE.group.maxMembers} ungrouped artists. Their
                  stats and traits determine chemistry, image and release quality.
                </p>
                <button
                  type="button"
                  className="primary-btn"
                  disabled={busy !== null || ungroupedCount < BALANCE.group.minMembers}
                  onClick={() => setShowGroupForm(true)}
                >
                  {ungroupedCount < BALANCE.group.minMembers
                    ? `Hire ${BALANCE.group.minMembers - ungroupedCount} more artist${BALANCE.group.minMembers - ungroupedCount === 1 ? '' : 's'}`
                    : 'Form a group'}
                </button>
              </div>
            ) : (
              <div className="group-grid">
                {company.groups.map((group) => (
                  <GroupCard
                    key={group.id}
                    group={group}
                    company={company}
                    busy={busy !== null}
                    onCompose={() => setStudioGroup(group)}
                  />
                ))}
              </div>
            )}
          </div>

          <div className="panel releases-panel">
            <div className="panel-heading">
              <div>
                <div className="panel-kicker">DISCOGRAPHY</div>
                <h2>Releases</h2>
              </div>
              <button
                type="button"
                className="small-btn"
                disabled={busy !== null || company.groups.length === 0}
                onClick={() => setStudioGroup(company.groups[0] ?? null)}
              >
                + Compose
              </button>
            </div>
            <ReleaseList company={company} />
          </div>
        </section>

        <RivalStandings company={company} />
        <WorldPanel />
          </>
        )}

        {view === 'promotion' && <PromotionView company={company} />}
        {view === 'schedule' && <ScheduleView company={company} />}
        {view === 'awards' && <AwardsView company={company} />}
      </main>

      {trainingMember && (
        <TrainingModal
          member={trainingMember}
          company={company}
          onClose={() => setTrainingMember(null)}
          onTrain={async (program) => {
            await train(trainingMember.id, program);
            setTrainingMember(null);
          }}
          busy={busy === `train:${trainingMember.id}`}
        />
      )}

      {stylingMember && (
        <WardrobeModal
          member={stylingMember}
          company={company}
          onClose={() => setStylingMember(null)}
          onStyle={async (outfitId) => {
            await styleMember(stylingMember.id, outfitId);
            setStylingMember(null);
          }}
          busy={busy === `style:${stylingMember.id}`}
        />
      )}

      {showGroupForm && (
        <GroupFormModal
          company={company}
          onClose={() => setShowGroupForm(false)}
          onCreate={async (name, memberIds) => {
            await createGroup({ name, memberIds });
            setShowGroupForm(false);
          }}
          busy={busy === 'group'}
        />
      )}

      {studioGroup && (
        <StudioModal
          company={company}
          initialGroup={studioGroup}
          onClose={() => setStudioGroup(null)}
          onProduce={async (input) => {
            await produceRelease(input);
            setStudioGroup(null);
          }}
          busy={busy === 'release'}
        />
      )}

      {showTutorial && (
        <TutorialPanel
          company={company}
          view={view}
          onView={setView}
          onHire={() => void hire()}
          onFormGroup={() => setShowGroupForm(true)}
          onCompose={() => setStudioGroup(company.groups[0] ?? null)}
          onAdvance={() => void advance()}
          onClose={(finished) => {
            setShowTutorial(false);
            if (finished) {
              try {
                localStorage.setItem('label-tycoon-tutorial', 'done');
              } catch {
                // localStorage may be unavailable.
              }
            }
          }}
        />
      )}

      {gameOver && (
        <div className="gameover-overlay">
          <div className="gameover-card">
            <div className="gameover-kicker">BANKRUPTCY NOTICE</div>
            <h2>The stage went dark.</h2>
            <p>Cash stayed below zero for {BALANCE.company.bankruptcyWeeks} consecutive weeks. The label has been dissolved.</p>
            <button type="button" className="primary-btn big" onClick={() => void reset()}>
              Start a new label
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Metric({ label, value, tone = '' }: { label: string; value: string; tone?: string }) {
  return (
    <div className={`metric ${tone}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function StatCard({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="stat-card">
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{detail}</small>
    </div>
  );
}

function MemberCard({
  member,
  week,
  busy,
  onTrain,
  onStyle,
}: {
  member: MemberView;
  week: number;
  busy: boolean;
  onTrain: () => void;
  onStyle: () => void;
}) {
  const overall = overallRating(member.stats);
  const alreadyTrained = member.lastTrainedWeek >= week;
  const outfit = getOutfitDefinition(member.outfitId);
  return (
    <article className="member-card">
      <div className="member-identity">
        <OutfitAvatar member={member} size="sm" />
        <div>
          <h3>{member.name}</h3>
          <div className="trait-row">
            {member.traits.length ? (
              member.traits.map((trait) => <span className="trait" key={trait}>{traitLabel(trait)}</span>)
            ) : (
              <span className="trait quiet">No standout trait</span>
            )}
            <span className="trait outfit-chip">{outfit.name}</span>
          </div>
        </div>
        <div className="overall-badge"><span>OVR</span>{overall}</div>
      </div>
      <div className="member-stats">
        {(Object.keys(STAT_LABELS) as (keyof typeof STAT_LABELS)[]).map((stat) => (
          <div className="stat-line" key={stat}>
            <span>{STAT_LABELS[stat]}</span>
            <div className="stat-track">
              <i style={{ width: `${(member.stats[stat] / BALANCE.member.statMax) * 100}%` }} />
            </div>
            <strong>{member.stats[stat]}</strong>
          </div>
        ))}
      </div>
      <div className="member-footer">
        <div className="vitals">
          <span title="Stamina">⚡ {member.stamina}</span>
          <span title="Morale">☺ {member.morale}</span>
          <span title="Weekly salary">◈ {formatCr(member.salary)}/wk</span>
        </div>
        <div className="member-actions">
          <button type="button" className="small-btn style-btn" onClick={onStyle} disabled={busy}>
            Style
          </button>
          <button type="button" className="small-btn" onClick={onTrain} disabled={busy || alreadyTrained}>
            {alreadyTrained ? 'Trained this week' : busy ? 'Training…' : 'Train'}
          </button>
        </div>
      </div>
    </article>
  );
}

function WardrobeModal({
  member,
  company,
  onClose,
  onStyle,
  busy,
}: {
  member: MemberView;
  company: CompanyView;
  onClose: () => void;
  onStyle: (outfitId: OutfitId) => Promise<void>;
  busy: boolean;
}) {
  const [selectedId, setSelectedId] = useState<OutfitId>(member.outfitId);
  const selected = getOutfitDefinition(selectedId);
  const owned = company.ownedOutfitIds.includes(selectedId);
  const equipped = member.outfitId === selectedId;
  const canAfford = company.cash >= selected.price;
  const canWear = owned || canAfford;

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="modal-card wardrobe-modal" role="dialog" aria-modal="true" aria-labelledby="wardrobe-title">
        <button type="button" className="modal-close" onClick={onClose} aria-label="Close">×</button>
        <div className="panel-kicker">STYLE LOUNGE</div>
        <h2 id="wardrobe-title">Style {member.name}</h2>
        <p className="muted">
          Unlock an outfit for your label for <strong>{formatCr(BALANCE.style.outfitPrice)}</strong>,
          then switch any idol into owned looks for free.
        </p>

        <div className="wardrobe-layout">
          <section className="wardrobe-preview">
            <div
              className="wardrobe-stage"
              style={{
                background: `radial-gradient(circle at 50% 20%, ${selected.accent}66, transparent 60%), linear-gradient(180deg, #fffefa, #f0ecdF)`,
              }}
            >
              <OutfitAvatar member={member} outfitId={selectedId} size="lg" />
              {equipped && <span className="equipped-badge">WEARING</span>}
            </div>
            <div className="wardrobe-info">
              <div>
                <span>SELECTED LOOK</span>
                <h3>{selected.name}</h3>
              </div>
              <strong className={owned ? 'owned-price' : ''}>
                {owned ? 'OWNED' : formatCr(selected.price)}
              </strong>
            </div>
            <p>{selected.description}</p>
            <div className="wardrobe-cash">
              <span>Label cash</span>
              <strong>{formatCr(company.cash)}</strong>
            </div>
            <button
              type="button"
              className="primary-btn big"
              disabled={busy || equipped || !canWear}
              onClick={() => void onStyle(selectedId)}
            >
              {busy
                ? 'Styling…'
                : equipped
                  ? 'Currently wearing'
                  : !canWear
                    ? `Need ${formatCr(selected.price - company.cash)} more`
                    : owned
                      ? `Wear ${selected.name}`
                      : `Unlock & wear · ${formatCr(selected.price)}`}
            </button>
          </section>

          <section className="outfit-catalog">
            {OUTFIT_CATALOG.map((outfit) => {
              const isOwned = company.ownedOutfitIds.includes(outfit.id);
              const isEquipped = member.outfitId === outfit.id;
              return (
                <button
                  type="button"
                  key={outfit.id}
                  className={`outfit-option ${selectedId === outfit.id ? 'selected' : ''} ${isEquipped ? 'equipped' : ''}`}
                  onClick={() => setSelectedId(outfit.id)}
                >
                  <div className="outfit-option-art">
                    <OutfitAvatar member={member} outfitId={outfit.id} size="sm" />
                  </div>
                  <div className="outfit-option-copy">
                    <strong>{outfit.name}</strong>
                    <span>{isEquipped ? 'Wearing now' : isOwned ? 'Owned' : formatCr(outfit.price)}</span>
                  </div>
                  {isEquipped ? <i className="outfit-mark">✓</i> : !isOwned && <i className="outfit-lock">◈</i>}
                </button>
              );
            })}
          </section>
        </div>
      </div>
    </div>
  );
}

function SoundToggle() {
  const [enabled, setEnabled] = useState(isSoundEnabled());
  return (
    <button
      type="button"
      className="sound-toggle"
      aria-pressed={enabled}
      title={enabled ? 'Mute sound' : 'Enable sound'}
      onClick={() => {
        const next = !enabled;
        setEnabled(next);
        setSoundEnabled(next);
      }}
    >
      {enabled ? '♪' : '♪̸'}
    </button>
  );
}

function TutorialPanel({
  company,
  view,
  onView,
  onHire,
  onFormGroup,
  onCompose,
  onAdvance,
  onClose,
}: {
  company: CompanyView;
  view: string;
  onView: (view: 'overview' | 'promotion' | 'schedule' | 'awards') => void;
  onHire: () => void;
  onFormGroup: () => void;
  onCompose: () => void;
  onAdvance: () => void;
  onClose: (finished: boolean) => void;
}) {
  const [step, setStep] = useState(0);
  const steps = [
    {
      title: 'Sign your first artists',
      text: `Hire at least ${BALANCE.group.minMembers} artists from this week’s talent pool. Their stats and traits shape everything.`,
      action: 'Hire an artist',
      complete: company.members.length >= BALANCE.group.minMembers,
      run: onHire,
    },
    {
      title: 'Form a lineup',
      text: `Create a group of ${BALANCE.group.minMembers}–${BALANCE.group.maxMembers} artists. Chemistry comes from stats, traits and archetype.`,
      action: 'Open group builder',
      complete: company.groups.length > 0,
      run: onFormGroup,
    },
    {
      title: 'Record something',
      text: 'Compose a single or album. Pick a budget, producer and a concept that fits the market.',
      action: 'Open studio',
      complete: company.releases.length > 0,
      run: onCompose,
    },
    {
      title: 'Build the noise',
      text: 'Run a social campaign or book a brand deal. Hype decays every week, so timing matters.',
      action: 'Open Promotion',
      complete: view === 'promotion',
      run: () => onView('promotion'),
    },
    {
      title: 'Close the week',
      text: 'Advance time. Upkeep is paid, releases resolve, events fire and the market rotates.',
      action: 'Advance week',
      complete: company.week > 1,
      run: onAdvance,
    },
  ];
  const current = steps[step]!;
  return (
    <aside className="tutorial-card" aria-label="First week guide">
      <div className="tutorial-head">
        <span>FIRST WEEK GUIDE</span>
        <button type="button" className="tutorial-close" onClick={() => onClose(true)} aria-label="Skip tutorial">×</button>
      </div>
      <div className="tutorial-step-row">
        <span className="tutorial-count">{step + 1}/5</span>
        <div className="tutorial-dots">
          {steps.map((item, index) => (
            <i
              key={item.title}
              className={`${index === step ? 'active' : ''} ${item.complete ? 'complete' : ''}`}
            />
          ))}
        </div>
      </div>
      <h3>{current.title}</h3>
      <p>{current.text}</p>
      <div className="tutorial-actions">
        <button type="button" className="small-btn" onClick={current.run}>
          {current.complete ? '✓ Done — repeat' : current.action}
        </button>
        {step > 0 && (
          <button type="button" className="tutorial-back" onClick={() => setStep(step - 1)}>
            Back
          </button>
        )}
        <button
          type="button"
          className="primary-btn tutorial-next"
          onClick={() => {
            if (step === steps.length - 1) onClose(true);
            else setStep(step + 1);
          }}
        >
          {step === steps.length - 1 ? 'Finish guide' : 'Next'}
        </button>
      </div>
    </aside>
  );
}

function MarketStrip({ company }: { company: CompanyView }) {
  const market = useGameStore((store) => store.state?.market);
  if (!market) return null;
  const current = market.current;
  const aligned = company.genre === current.dominantGenre;
  return (
    <section className="market-strip">
      <div className="market-now">
        <span className="market-pulse" />
        <div>
          <div className="panel-kicker">MARKET TREND · WEEK {current.week}</div>
          <strong>
            {GENRE_LABELS[current.dominantGenre]} <em>/</em>{' '}
            {CONCEPT_LABELS[current.dominantConcept]} is leading
          </strong>
        </div>
      </div>
      <div className="market-modifier">
        <span>MARKET MODIFIER</span>
        <strong>×{current.modifier.toFixed(2)}</strong>
      </div>
      <div className="market-alignment">
        {aligned ? (
          <span className="aligned">Your {GENRE_LABELS[company.genre]} label is aligned</span>
        ) : (
          <span>Your {GENRE_LABELS[company.genre]} label is off-trend</span>
        )}
        <small>Genre matching boosts release quality and revenue; concepts matter too.</small>
      </div>
      <div className="market-history">
        {market.history.slice(-6).map((trend) => (
          <span key={trend.week} title={`${GENRE_LABELS[trend.dominantGenre]} / ${CONCEPT_LABELS[trend.dominantConcept]}`}>
            <em>{trend.week}</em>
            {GENRE_LABELS[trend.dominantGenre].slice(0, 3).toUpperCase()}
          </span>
        ))}
      </div>
    </section>
  );
}

function RivalStandings({ company }: { company: CompanyView }) {
  const rivals = useGameStore((store) => store.state?.rivals ?? []);
  const ownGroup = [...company.groups].sort((a, b) => b.hype - a.hype)[0];
  const rows = [
    {
      id: company.id,
      name: company.name,
      emblem: company.emblem,
      reputation: company.reputation,
      hype: ownGroup?.hype ?? 0,
      fandom: ownGroup?.fandom ?? 0,
      group: ownGroup?.name ?? '—',
      isYou: true,
    },
    ...rivals.map((rival) => ({
      id: rival.id,
      name: rival.name,
      emblem: rival.emblem,
      reputation: rival.reputation,
      hype: rival.topGroupHype,
      fandom: rival.topGroupFandom,
      group: rival.topGroupName ?? '—',
      isYou: false,
    })),
  ].sort((a, b) => b.reputation - a.reputation);

  return (
    <section className="panel standings-panel">
      <div className="panel-heading">
        <div>
          <div className="panel-kicker">INDUSTRY</div>
          <h2>Label standings</h2>
        </div>
        <span className="count-pill">{rows.length} companies</span>
      </div>
      <div className="standings-table">
        <div className="standings-head">
          <span>Label</span>
          <span>Top group</span>
          <span>Reputation</span>
          <span>Hype</span>
          <span>Fandom</span>
        </div>
        {rows.map((row) => (
          <div className={`standings-row ${row.isYou ? 'you' : ''}`} key={row.id}>
            <div className="standings-label">
              <span className="standings-emblem">{row.emblem}</span>
              <div>
                <strong>{row.name}</strong>
                <small>{row.isYou ? 'Your label' : 'AI rival'}</small>
              </div>
            </div>
            <span>{row.group}</span>
            <strong>{formatNumber(row.reputation)}</strong>
            <span>{formatNumber(row.hype)}</span>
            <span>{formatNumber(row.fandom)}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function WorldPanel() {
  const { state, busy, updateWorldFog, notify } = useGameStore();
  const world = state?.world;
  if (!world) return null;
  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(world.inviteCode);
      notify(`Invite code ${world.inviteCode} copied.`);
    } catch {
      notify(`Invite code: ${world.inviteCode}`);
    }
  };
  return (
    <section className="panel world-panel">
      <div className="panel-heading">
        <div>
          <div className="panel-kicker">MULTIPLAYER WORLD</div>
          <h2>{world.name}</h2>
        </div>
        <span className="count-pill">
          {world.isPublic ? 'Public' : 'Invite only'}
        </span>
      </div>
      <div className="world-panel-grid">
        <div className="world-invite">
          <span>INVITE CODE</span>
          <strong>{world.inviteCode}</strong>
          <button type="button" className="small-btn" onClick={() => void copyInvite()}>
            Copy
          </button>
        </div>
        <div><span>Players</span><strong>{world.humanCount}</strong></div>
        <div><span>Companies</span><strong>{world.companyCount}/{world.maxCompanies}</strong></div>
        <div><span>World week</span><strong>{world.currentWeek}</strong></div>
        <div>
          <span>Fog of war</span>
          <strong>{world.fogOfWar ? 'Enabled' : 'Disabled'}</strong>
        </div>
      </div>
      <div className="world-panel-footer">
        <p>
          {world.humanCount > 1
            ? 'Shared worlds enforce a real-time cooldown between advances.'
            : 'Solo worlds can advance freely; the shared cooldown starts when another player joins.'}{' '}
          {world.fogOfWar
            ? 'Rival event details are hidden for everyone.'
            : 'Rival releases and major events are visible to all players.'}
        </p>
        {world.isOwner ? (
          <button
            type="button"
            className="ghost-btn"
            disabled={busy !== null}
            onClick={() => void updateWorldFog(!world.fogOfWar)}
          >
            {busy === 'settings' ? 'Saving…' : world.fogOfWar ? 'Disable fog of war' : 'Enable fog of war'}
          </button>
        ) : (
          <span className="fine-print">Only the world owner controls fog of war.</span>
        )}
      </div>
    </section>
  );
}

function AwardsView({ company }: { company: CompanyView }) {
  const { state, busy, bookScheduleEvent, advance } = useGameStore();
  useEffect(() => {
    trackEvent('award_viewed');
  }, []);
  const [groupId, setGroupId] = useState(company.groups[0]?.id ?? '');
  const group = company.groups.find((item) => item.id === groupId) ?? company.groups[0];
  const awards = state?.awards ?? [];
  const nextWeek = nextAwardWeek(company.week);
  const season = awardSeasonForWeek(nextWeek);
  const upcoming = awards.find((show) => show.week === nextWeek) ?? null;
  const history = awards
    .filter((show) => show.status === 'COMPLETED')
    .sort((a, b) => b.week - a.week);
  const attendance = group
    ? company.scheduleEvents.find(
        (event) =>
          event.groupId === group.id &&
          event.type === 'AWARDS' &&
          event.startWeek === nextWeek &&
          event.status === 'BOOKED',
      )
    : undefined;
  const quote = group ? quoteScheduleEvent('AWARDS', group) : null;
  const canReach = nextWeek <= company.week + BALANCE.schedule.horizonWeeks;
  const canAttend =
    Boolean(group) &&
    Boolean(quote) &&
    !attendance &&
    canReach &&
    company.cash >= quote!.cost &&
    group!.chemistry >= quote!.chemistryMin;

  return (
    <div className="awards-view">
      <section className="awards-hero">
        <div>
          <div className="panel-kicker">SEASON {season} · STARLIGHT AWARDS</div>
          <h2>Prestige is the long game.</h2>
          <p>
            Every {BALANCE.awards.intervalWeeks} weeks the industry gathers to crown its best.
            Nominees are announced {BALANCE.awards.announceWeeksBefore} week
            {BALANCE.awards.announceWeeksBefore === 1 ? '' : 's'} early; winners are decided with a
            ±{BALANCE.awards.rngSwing * 100}% swing.
          </p>
          <div className="award-formula">
            <span>QUALITY <strong>{BALANCE.awards.weights.quality * 100}%</strong></span>
            <span>FANDOM <strong>{BALANCE.awards.weights.fandom * 100}%</strong></span>
            <span>HYPE <strong>{BALANCE.awards.weights.hype * 100}%</strong></span>
            <span>REPUTATION <strong>{BALANCE.awards.weights.reputation * 100}%</strong></span>
            {state?.market?.current && (
              <span>
                TREND <strong>{GENRE_LABELS[state.market.current.dominantGenre]}</strong>
              </span>
            )}
          </div>
        </div>
        <div className="awards-countdown">
          <span>NEXT CEREMONY</span>
          <strong>Week {String(nextWeek).padStart(2, '0')}</strong>
          <small>{nextWeek - company.week} week{nextWeek - company.week === 1 ? '' : 's'} away</small>
          <button type="button" className="secondary-btn" disabled={busy !== null} onClick={() => void advance()}>
            {busy === 'advance' ? 'Closing the week…' : 'Advance week →'}
          </button>
        </div>
      </section>

      <div className="awards-layout">
        <section className="panel awards-main-panel">
          <div className="panel-heading">
            <div>
              <div className="panel-kicker">
                {upcoming?.status === 'NOMINATED' ? 'NOMINEES ANNOUNCED' : 'UPCOMING SHOW'}
              </div>
              <h2>Season {season} nominations</h2>
            </div>
            <span className="count-pill">
              {upcoming?.status === 'NOMINATED' ? 'Announced' : `Announcement week ${nextWeek - 1}`}
            </span>
          </div>
          {upcoming ? (
            <div className="category-list">
              {upcoming.categories.map((category) => (
                <AwardCategoryCard key={category.key} category={category} />
              ))}
            </div>
          ) : (
            <div className="award-empty">
              <div className="empty-icon">✦</div>
              <h3>The red carpet is being prepared</h3>
              <p>
                Nominees for Season {season} will be announced in week {nextWeek - 1}. Build release
                quality, fandom and hype before the industry votes.
              </p>
              <div className="award-readiness">
                {company.groups.map((item) => (
                  <span key={item.id}>
                    {item.name}: hype {formatNumber(item.hype)} · fandom {formatNumber(item.fandom)}
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>

        <aside className="awards-side">
          <section className="panel attendance-panel">
            <div className="panel-kicker">RED CARPET</div>
            <h2>Attend the ceremony</h2>
            {!group ? (
              <p className="muted">Form a group to attend.</p>
            ) : (
              <>
                <label className="field">
                  <span>Attending group</span>
                  <select value={group.id} onChange={(event) => setGroupId(event.target.value)}>
                    {company.groups.map((item) => (
                      <option key={item.id} value={item.id}>{item.name}</option>
                    ))}
                  </select>
                </label>
                <div className="attendance-facts">
                  <div><span>Prep cost</span><strong>{formatCr(quote!.cost)}</strong></div>
                  <div><span>Chemistry needed</span><strong>{quote!.chemistryMin}</strong></div>
                  <div><span>Stamina / member</span><strong>⚡ {quote!.staminaCost}</strong></div>
                  <div><span>Attended bonus</span><strong>+{(BALANCE.awards.attendanceRewardMultiplier - 1) * 100}% win rewards</strong></div>
                </div>
                {attendance ? (
                  <p className="attendance-booked">✓ Attendance booked for week {nextWeek}</p>
                ) : canReach ? (
                  <button
                    type="button"
                    className="primary-btn big"
                    disabled={busy !== null || !canAttend}
                    onClick={() =>
                      void bookScheduleEvent({ groupId: group.id, type: 'AWARDS', startWeek: nextWeek })
                    }
                  >
                    {busy === 'schedule'
                      ? 'Booking seats…'
                      : !canAttend
                        ? 'Not enough cash, stamina or chemistry'
                        : `Book red carpet · ${formatCr(quote!.cost)}`}
                  </button>
                ) : (
                  <p className="fine-print">
                    Booking opens when the ceremony is within {BALANCE.schedule.horizonWeeks} weeks
                    (week {Math.max(company.week + 1, nextWeek - BALANCE.schedule.horizonWeeks)}).
                  </p>
                )}
              </>
            )}
          </section>

          <section className="panel award-odds-panel">
            <div className="panel-kicker">HOW IT WORKS</div>
            <h3>Score, then swing</h3>
            <p>
              Nominees are ranked by the weighted score. At the ceremony each score receives a
              ±{BALANCE.awards.rngSwing * 100}% swing, then the highest wins.
            </p>
            <ul>
              <li>Winners: {formatCr(BALANCE.awards.rewards.winner.cash)} + prestige</li>
              <li>Nominees: {formatCr(BALANCE.awards.rewards.nominee.cash)} consolation</li>
              <li>Attendance boosts a winner’s rewards by {Math.round((BALANCE.awards.attendanceRewardMultiplier - 1) * 100)}%</li>
            </ul>
          </section>
        </aside>
      </div>

      <section className="panel award-history-panel">
        <div className="panel-heading">
          <div>
            <div className="panel-kicker">TROPHY CABINET</div>
            <h2>Awards history</h2>
          </div>
          <span className="count-pill">{history.length} ceremonies</span>
        </div>
        {history.length === 0 ? (
          <p className="muted">No ceremonies have been held yet. Season 1 is coming.</p>
        ) : (
          <div className="award-history-list">
            {history.map((show) => (
              <article className="award-history-card" key={show.id}>
                <div className="award-history-head">
                  <strong>Season {show.season}</strong>
                  <span>Week {show.week}</span>
                </div>
                <div className="award-history-winners">
                  {show.categories.map((category) => {
                    const winner = category.nominees.find((nominee) => nominee.id === category.winnerId);
                    return (
                      <div key={category.key}>
                        <span>{category.label}</span>
                        <strong>{winner?.label ?? 'No winner'}</strong>
                      </div>
                    );
                  })}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function AwardCategoryCard({ category }: { category: AwardCategoryView }) {
  return (
    <article className="award-category">
      <div className="award-category-head">
        <h3>{category.label}</h3>
        <span>{category.nominees.length} nominees</span>
      </div>
      {category.nominees.length === 0 ? (
        <p className="award-no-nominees">No eligible nominees in this category.</p>
      ) : (
        <div className="nominee-list">
          {category.nominees.map((nominee, index) => (
            <div
              className={`nominee-row ${category.winnerId === nominee.id ? 'winner' : ''}`}
              key={nominee.id}
            >
              <span className="nominee-rank">{category.winnerId === nominee.id ? '★' : index + 1}</span>
              <div>
                <strong>{nominee.label}</strong>
                <span>{nominee.groupName} · {nominee.companyName} · Q{nominee.quality}</span>
              </div>
              <span className="nominee-score">{nominee.score.toFixed(1)}</span>
            </div>
          ))}
        </div>
      )}
    </article>
  );
}

function ScheduleView({ company }: { company: CompanyView }) {
  const {
    busy,
    bookScheduleEvent,
    cancelScheduleEvent,
    autoSchedule,
    advance,
  } = useGameStore();
  const [groupId, setGroupId] = useState(company.groups[0]?.id ?? '');
  const [booking, setBooking] = useState<{ week: number; type?: ScheduleEventType } | null>(null);
  const group = company.groups.find((item) => item.id === groupId) ?? company.groups[0];

  if (!group) {
    return (
      <section className="panel empty-promotion">
        <div className="empty-icon">▦</div>
        <h2>No lineup to schedule</h2>
        <p>Form a group from the Overview tab to start booking the calendar.</p>
      </section>
    );
  }

  const booked = company.scheduleEvents.filter(
    (event) => event.groupId === group.id && event.status === 'BOOKED',
  );
  const resolved = company.scheduleEvents
    .filter((event) => event.groupId === group.id && event.status !== 'BOOKED')
    .sort((a, b) => b.startWeek - a.startWeek)
    .slice(0, 6);
  const weeks = Array.from(
    { length: BALANCE.schedule.horizonWeeks },
    (_, index) => company.week + 1 + index,
  );
  const totalCost = booked.reduce((total, event) => total + event.cost, 0);
  const totalReward = booked.reduce((total, event) => total + event.expectedReward, 0);

  const majorIn = (week: number) =>
    booked.find((event) => event.startWeek === week && event.type !== 'REHEARSAL');
  const rehearsalIn = (week: number) =>
    booked.find((event) => event.startWeek === week && event.type === 'REHEARSAL');

  return (
    <div className="schedule-view">
      <section className="schedule-hero">
        <div>
          <div className="panel-kicker">SCHEDULE OFFICE</div>
          <h2>Plan the calendar. Protect the stamina.</h2>
          <p>
            {BALANCE.schedule.majorPerWeek} major event and {BALANCE.schedule.rehearsalPerWeek}{' '}
            rehearsal per group per week. Costs are deducted and rewards land when the week is closed.
          </p>
          <div className="promo-group-picker">
            <label>
              <span>Active group</span>
              <select value={group.id} onChange={(event) => setGroupId(event.target.value)}>
                {company.groups.map((item) => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </select>
            </label>
            <div className="promo-group-stats">
              <span>Chemistry <strong>{group.chemistry}</strong></span>
              <span>Hype <strong>{formatNumber(group.hype)}</strong></span>
              <span>Fandom <strong>{formatNumber(group.fandom)}</strong></span>
              <span>Booked <strong>{booked.length}</strong></span>
            </div>
          </div>
        </div>
        <div className="promo-hero-actions">
          <button
            type="button"
            className="ghost-btn schedule-auto"
            disabled={busy !== null}
            onClick={() => void autoSchedule(group.id, BALANCE.schedule.autoScheduleDefaultWeeks)}
          >
            {busy === 'autoSchedule' ? 'Filling fan meetings…' : 'Auto-schedule fan meetings'}
          </button>
          <button
            type="button"
            className="secondary-btn"
            disabled={busy !== null}
            onClick={() => void advance()}
          >
            {busy === 'advance' ? 'Closing the week…' : 'Advance week →'}
          </button>
        </div>
      </section>

      <section className="schedule-summary">
        <div>
          <span>Booked events</span>
          <strong>{booked.length}</strong>
        </div>
        <div>
          <span>Committed costs</span>
          <strong>{formatCr(totalCost)}</strong>
        </div>
        <div>
          <span>Expected rewards</span>
          <strong>{formatCr(totalReward)}</strong>
        </div>
        <div>
          <span>Projected balance</span>
          <strong className={totalReward - totalCost < 0 ? 'text-danger' : ''}>
            {totalReward - totalCost >= 0 ? '+' : ''}{formatCr(totalReward - totalCost)}
          </strong>
        </div>
      </section>

      <section className="panel calendar-panel">
        <div className="panel-heading">
          <div>
            <div className="panel-kicker">NEXT {BALANCE.schedule.horizonWeeks} WEEKS</div>
            <h2>The calendar</h2>
          </div>
          <span className="count-pill">Current week {company.week}</span>
        </div>
        <div className="calendar-strip">
          {weeks.map((week) => {
            const major = majorIn(week);
            const rehearsal = rehearsalIn(week);
            return (
              <article className="week-column" key={week}>
                <header>
                  <span>WEEK</span>
                  <strong>{String(week).padStart(2, '0')}</strong>
                </header>
                <div className="week-slot major-slot">
                  <span className="slot-label">MAJOR</span>
                  {major ? (
                    <ScheduledEventCard
                      event={major}
                      busy={busy !== null}
                      onCancel={() => void cancelScheduleEvent(major.id)}
                    />
                  ) : (
                    <button
                      type="button"
                      className="empty-slot"
                      onClick={() => setBooking({ week })}
                      disabled={busy !== null}
                    >
                      + Book major
                    </button>
                  )}
                </div>
                <div className="week-slot rehearsal-slot">
                  <span className="slot-label">REHEARSAL</span>
                  {rehearsal ? (
                    <ScheduledEventCard
                      event={rehearsal}
                      busy={busy !== null}
                      onCancel={() => void cancelScheduleEvent(rehearsal.id)}
                    />
                  ) : (
                    <button
                      type="button"
                      className="empty-slot rehearsal"
                      onClick={() => setBooking({ week, type: 'REHEARSAL' })}
                      disabled={busy !== null}
                    >
                      + Rehearsal
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="panel schedule-history-panel">
        <div className="panel-heading">
          <div>
            <div className="panel-kicker">RESOLUTIONS</div>
            <h2>Recent schedule results</h2>
          </div>
          <span className="count-pill">{resolved.length} shown</span>
        </div>
        {resolved.length ? (
          <div className="schedule-history-grid">
            {resolved.map((event) => (
              <div className={`history-card ${event.status.toLowerCase()}`} key={event.id}>
                <div>
                  <strong>{SCHEDULE_TYPE_LABELS[event.type]}</strong>
                  <span>Week {event.startWeek} · {event.title.split(' — ')[1] ?? group.name}</span>
                </div>
                <em>{event.status === 'COMPLETED' ? 'Completed' : 'Missed'}</em>
              </div>
            ))}
          </div>
        ) : (
          <p className="muted">No resolved events for this group yet.</p>
        )}
      </section>

      {booking && (
        <ScheduleBookingModal
          company={company}
          group={group}
          initialWeek={booking.week}
          initialType={booking.type}
          onClose={() => setBooking(null)}
          onBook={async (input) => {
            await bookScheduleEvent(input);
            setBooking(null);
          }}
          busy={busy === 'schedule'}
        />
      )}
    </div>
  );
}

function ScheduledEventCard({
  event,
  busy,
  onCancel,
}: {
  event: ScheduleEventView;
  busy: boolean;
  onCancel: () => void;
}) {
  return (
    <div className={`scheduled-event type-${event.type.toLowerCase()}`}>
      <div>
        <strong>{SCHEDULE_TYPE_LABELS[event.type]}</strong>
        <span>⚡ {event.staminaCost} · {formatCr(event.cost)}</span>
        {event.expectedReward > 0 && <span>≈ {formatCr(event.expectedReward)}</span>}
      </div>
      <button type="button" aria-label="Cancel event" onClick={onCancel} disabled={busy}>×</button>
    </div>
  );
}

function ScheduleBookingModal({
  company,
  group,
  initialWeek,
  initialType,
  onClose,
  onBook,
  busy,
}: {
  company: CompanyView;
  group: GroupView;
  initialWeek: number;
  initialType?: ScheduleEventType;
  onClose: () => void;
  onBook: (input: { groupId: string; type: ScheduleEventType; startWeek: number }) => Promise<void>;
  busy: boolean;
}) {
  const bookableTypes = SCHEDULE_EVENT_TYPES.filter((type) => type !== 'AWARDS');
  const [type, setType] = useState<ScheduleEventType>(initialType ?? 'FANMEETING');
  const [startWeek, setStartWeek] = useState(initialWeek);
  const quote = quoteScheduleEvent(type, group);
  const members = company.members.filter((member) => member.groupId === group.id);
  const minStamina = members.length ? Math.min(...members.map((member) => member.stamina)) : 0;
  const canBook = company.cash >= quote.cost && minStamina >= quote.staminaCost && group.chemistry >= quote.chemistryMin;

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="modal-card modal-wide" role="dialog" aria-modal="true" aria-labelledby="booking-title">
        <button type="button" className="modal-close" onClick={onClose} aria-label="Close">×</button>
        <div className="panel-kicker">BOOKING DESK</div>
        <h2 id="booking-title">Book an event</h2>
        <p className="muted">
          {group.name} · chemistry {group.chemistry} · every member needs stamina for the booking.
        </p>
        <div className="booking-form">
          <div className="two-col">
            <label className="field">
              <span>Week</span>
              <select value={startWeek} onChange={(event) => setStartWeek(Number(event.target.value))}>
                {Array.from({ length: BALANCE.schedule.horizonWeeks }, (_, index) => company.week + 1 + index).map((week) => (
                  <option key={week} value={week}>Week {week}</option>
                ))}
              </select>
            </label>
            <div className="booking-quote">
              <span>Cost</span>
              <strong>{formatCr(quote.cost)}</strong>
              <span>Expected</span>
              <strong>{formatCr(quote.expectedReward)}</strong>
            </div>
          </div>
          <div className="event-type-grid">
            {bookableTypes.map((item) => {
              const itemQuote = quoteScheduleEvent(item, group);
              const locked =
                group.chemistry < itemQuote.chemistryMin || minStamina < itemQuote.staminaCost || company.cash < itemQuote.cost;
              return (
                <button
                  type="button"
                  key={item}
                  className={`event-type-choice ${type === item ? 'selected' : ''} ${locked ? 'locked' : ''}`}
                  onClick={() => setType(item)}
                >
                  <strong>{SCHEDULE_TYPE_LABELS[item]}</strong>
                  <span>{formatCr(itemQuote.cost)} · ⚡ {itemQuote.staminaCost}</span>
                  {itemQuote.chemistryMin > 0 && <small>Chem ≥ {itemQuote.chemistryMin}</small>}
                  {itemQuote.expectedReward > 0 && <small>≈ {formatCr(itemQuote.expectedReward)} back</small>}
                </button>
              );
            })}
          </div>
          {!canBook && (
            <p className="warning-note">
              This booking is currently blocked by cash, stamina or chemistry. The server will
              reject it until the requirement is met.
            </p>
          )}
          <button
            type="submit"
            className="primary-btn big"
            disabled={busy || !canBook}
            onClick={() => void onBook({ groupId: group.id, type, startWeek })}
          >
            {busy ? 'Reserving…' : `Book ${SCHEDULE_TYPE_LABELS[type]} for week ${startWeek}`}
          </button>
        </div>
      </div>
    </div>
  );
}

function PromotionView({ company }: { company: CompanyView }) {
  const {
    busy,
    promote,
    fetchBrandOffers,
    acceptBrandDeal,
    bookPerformance,
    advance,
  } = useGameStore();
  const [groupId, setGroupId] = useState(company.groups[0]?.id ?? '');
  const [spend, setSpend] = useState(800);
  const [offers, setOffers] = useState<BrandOfferView[]>([]);
  const [offersLoading, setOffersLoading] = useState(false);
  const [venue, setVenue] = useState<PerformanceVenue>('THEATER');
  const group = company.groups.find((item) => item.id === groupId) ?? company.groups[0];
  const members = group
    ? company.members.filter((member) => member.groupId === group.id)
    : [];
  const groupStats = averageMemberStats(members);
  const liveDeal = group
    ? company.brandDeals.find((deal) => deal.groupId === group.id && deal.status === 'ACTIVE')
    : undefined;

  useEffect(() => {
    if (!group) {
      setOffers([]);
      return;
    }
    let active = true;
    setOffersLoading(true);
    void fetchBrandOffers(group.id).then((next) => {
      if (active) {
        setOffers(next);
        setOffersLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [group?.id, company.week, fetchBrandOffers]);

  if (!group) {
    return (
      <section className="panel empty-promotion">
        <div className="empty-icon">✦</div>
        <h2>No lineup to promote</h2>
        <p>Form a group from the Overview tab before booking campaigns or stages.</p>
      </section>
    );
  }

  const social = BALANCE.promotion.social;
  const selectedProjection = projectPerformance(venue, groupStats, group);
  const minGroupStamina = members.length ? Math.min(...members.map((member) => member.stamina)) : 0;
  const performanceReady =
    company.cash >= selectedProjection.cost && minGroupStamina >= selectedProjection.staminaCost;

  return (
    <div className="promotion-view">
      <section className="promo-hero">
        <div>
          <div className="panel-kicker">PROMOTION DEPARTMENT</div>
          <h2>Turn attention into momentum.</h2>
          <p>
            Hype fades every week. Stack social campaigns, brand deals and stage shows to keep
            the group in the conversation.
          </p>
          <div className="promo-group-picker">
            <label>
              <span>Active group</span>
              <select value={group.id} onChange={(event) => setGroupId(event.target.value)}>
                {company.groups.map((item) => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </select>
            </label>
            <div className="promo-group-stats">
              <span>Hype <strong>{formatNumber(group.hype)}</strong></span>
              <span>Fandom <strong>{formatNumber(group.fandom)}</strong></span>
              <span>Image <strong>{group.image}</strong></span>
              <span>Chemistry <strong>{group.chemistry}</strong></span>
            </div>
          </div>
        </div>
        <div className="promo-hero-actions">
          <span className="count-pill">Week {company.week}</span>
          <button
            type="button"
            className="secondary-btn"
            disabled={busy !== null}
            onClick={() => void advance()}
          >
            {busy === 'advance' ? 'Closing the week…' : 'Advance week →'}
          </button>
        </div>
      </section>

      <div className="promotion-grid">
        <section className="panel promo-panel">
          <div className="panel-heading">
            <div>
              <div className="panel-kicker">CHANNEL 01</div>
              <h2>Social media</h2>
            </div>
            <span className="count-pill">{social.maxPerGroupPerWeek}/week</span>
          </div>
          <p className="promo-copy">
            Paid posts, teaser clips and fan engagement. Bigger spends reach further — and invite
            more scandal risk.
          </p>
          <label className="field budget-field">
            <span>Campaign spend · {formatCr(spend)}</span>
            <input
              type="range"
              min={social.minSpend}
              max={social.maxSpend}
              step={100}
              value={spend}
              onChange={(event) => setSpend(Number(event.target.value))}
            />
            <small>{formatCr(social.minSpend)} — {formatCr(social.maxSpend)}</small>
          </label>
          <div className="promo-note">
            <span>Expected lift</span>
            <strong>+{(spend * social.hypePerCr).toFixed(1)} hype</strong>
            <strong>+{(spend * social.fandomPerCr).toFixed(1)} fandom</strong>
          </div>
          <button
            type="button"
            className="primary-btn big"
            disabled={busy !== null || company.cash < spend}
            onClick={() => void promote(group.id, spend)}
          >
            {busy === 'promote' ? 'Posting…' : `Run campaign · ${formatCr(spend)}`}
          </button>
          <p className="fine-print">
            Scandal risk rises with spend and falls with chemistry. A scandal costs reputation and morale.
          </p>
        </section>

        <section className="panel promo-panel">
          <div className="panel-heading">
            <div>
              <div className="panel-kicker">CHANNEL 02</div>
              <h2>Brand deals</h2>
            </div>
            <span className="count-pill">
              {liveDeal ? `${BALANCE.promotion.brand.maxActivePerGroup} active` : 'Open'}
            </span>
          </div>
          <p className="promo-copy">
            Brands pay upfront. Image fit below {BALANCE.promotion.brand.minImageFit} is a hard pass.
          </p>
          {liveDeal && (
            <div className="active-deal">
              <span>ACTIVE</span>
              <strong>{liveDeal.brandName}</strong>
              <small>{formatCr(liveDeal.value)} · {liveDeal.durationWeeks} weeks · fit {liveDeal.imageFit}</small>
            </div>
          )}
          <div className="offer-list">
            {offersLoading ? (
              <p className="muted">Calling brand partners…</p>
            ) : offers.length ? (
              offers.map((offer) => {
                const acceptable = offer.imageFit >= BALANCE.promotion.brand.minImageFit;
                return (
                  <article className="offer-card" key={offer.id}>
                    <div>
                      <h3>{offer.brandName}</h3>
                      <p>{offer.durationWeeks} weeks · image fit {offer.imageFit}</p>
                    </div>
                    <div className="offer-value">
                      <strong>{formatCr(offer.value)}</strong>
                      <button
                        type="button"
                        className={`small-btn ${acceptable ? '' : 'muted-btn'}`}
                        disabled={Boolean(liveDeal) || !acceptable || busy !== null}
                        onClick={async () => {
                          await acceptBrandDeal(group.id, offer.id);
                          setOffers(await fetchBrandOffers(group.id));
                        }}
                      >
                        {!acceptable ? 'Pass' : liveDeal ? 'Locked' : busy === 'brandDeal' ? 'Signing…' : 'Accept'}
                      </button>
                    </div>
                  </article>
                );
              })
            ) : (
              <p className="muted">No offers this week.</p>
            )}
          </div>
          <p className="fine-print">
            Offers refresh each week. {BALANCE.promotion.brand.maxActivePerGroup} active deal
            {BALANCE.promotion.brand.maxActivePerGroup === 1 ? '' : 's'} per group.
          </p>
        </section>

        <section className="panel promo-panel">
          <div className="panel-heading">
            <div>
              <div className="panel-kicker">CHANNEL 03</div>
              <h2>Performances</h2>
            </div>
            <span className="count-pill">{BALANCE.promotion.performance.maxPerGroupPerWeek}/week</span>
          </div>
          <p className="promo-copy">
            Live skill drives ticket revenue. Every member spends stamina, so plan around training.
          </p>
          <div className="venue-list">
            {PERFORMANCE_VENUES.map((item) => {
              const projection = projectPerformance(item, groupStats, group);
              const canAfford = company.cash >= projection.cost;
              const minStamina = members.length ? Math.min(...members.map((member) => member.stamina)) : 0;
              const tooTired = minStamina < projection.staminaCost;
              return (
                <button
                  type="button"
                  key={item}
                  className={`venue-card ${venue === item ? 'selected' : ''}`}
                  onClick={() => setVenue(item)}
                >
                  <div>
                    <strong>{VENUE_LABELS[item]}</strong>
                    <small>Live skill {projection.liveSkill} · ⚡ {projection.staminaCost}/member</small>
                  </div>
                  <div>
                    <span>{formatCr(projection.cost)}</span>
                    <small>est. {formatCr(projection.estimatedRevenue)}</small>
                  </div>
                  {(!canAfford || tooTired) && (
                    <em>{!canAfford ? 'Need cash' : 'Too tired'}</em>
                  )}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            className="primary-btn big"
            disabled={busy !== null || !performanceReady}
            onClick={() => void bookPerformance(group.id, venue)}
          >
            {busy === 'performance'
              ? 'On stage…'
              : !performanceReady
                ? 'Not enough cash or stamina'
                : `Book ${VENUE_LABELS[venue]} · ${formatCr(BALANCE.promotion.performance.venues[venue].cost)}`}
          </button>
          <p className="fine-print">Performance rewards resolve immediately and include ticket revenue.</p>
        </section>
      </div>

      {company.brandDeals.length > 0 && (
        <section className="panel deal-history">
          <div className="panel-heading">
            <div>
              <div className="panel-kicker">PARTNERSHIPS</div>
              <h2>Brand history</h2>
            </div>
            <span className="count-pill">{company.brandDeals.length} deals</span>
          </div>
          <div className="deal-history-list">
            {company.brandDeals.map((deal) => (
              <div className="deal-chip" key={deal.id}>
                <strong>{deal.brandName}</strong>
                <span>{company.groups.find((item) => item.id === deal.groupId)?.name ?? '—'}</span>
                <span>{formatCr(deal.value)}</span>
                <em className={deal.status.toLowerCase()}>{deal.status}</em>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function averageMemberStats(members: MemberView[]): Stats {
  if (members.length === 0) {
    return { vocal: 0, dance: 0, rap: 0, visual: 0, charisma: 0 };
  }
  const total = members.reduce(
    (sum, member) => ({
      vocal: sum.vocal + member.stats.vocal,
      dance: sum.dance + member.stats.dance,
      rap: sum.rap + member.stats.rap,
      visual: sum.visual + member.stats.visual,
      charisma: sum.charisma + member.stats.charisma,
    }),
    { vocal: 0, dance: 0, rap: 0, visual: 0, charisma: 0 },
  );
  return {
    vocal: Math.round(total.vocal / members.length),
    dance: Math.round(total.dance / members.length),
    rap: Math.round(total.rap / members.length),
    visual: Math.round(total.visual / members.length),
    charisma: Math.round(total.charisma / members.length),
  };
}

function GroupCard({
  group,
  company,
  busy,
  onCompose,
}: {
  group: GroupView;
  company: CompanyView;
  busy: boolean;
  onCompose: () => void;
}) {
  const members = group.memberIds
    .map((id) => company.members.find((member) => member.id === id))
    .filter((member): member is MemberView => Boolean(member));
  const average = members.length
    ? Math.round(members.reduce((total, member) => total + overallRating(member.stats), 0) / members.length)
    : 0;
  return (
    <article className="group-card">
      <div className="group-top">
        <div className="group-avatar">{group.name.charAt(0)}</div>
        <div>
          <h3>{group.name}</h3>
          <span className="group-meta">{members.length} members · OVR {average} · Image {group.image}</span>
        </div>
        <button type="button" className="small-btn" onClick={onCompose} disabled={busy}>
          Compose
        </button>
      </div>
      <div className="group-meters">
        <div className="group-meter">
          <span className="has-tip" data-tip="Chemistry feeds award scores, event success and release quality.">Chemistry</span>
          <div className="meter-track"><i style={{ width: `${group.chemistry}%` }} /></div>
          <strong>{group.chemistry}</strong>
        </div>
        <div className="group-meter">
          <span className="has-tip" data-tip={`Hype boosts release revenue and decays ${Math.round(BALANCE.promotion.weeklyHypeDecay * 100)}% every week. Promotion keeps it alive.`}>Hype</span>
          <div className="meter-track hype"><i style={{ width: `${Math.min(100, group.hype)}%` }} /></div>
          <strong>{formatNumber(group.hype)}</strong>
        </div>
        <div className="group-meter">
          <span className="has-tip" data-tip="Fandom is your long-term audience. It drives streams, brand offers and award scores.">Fandom</span>
          <div className="meter-track fandom"><i style={{ width: `${Math.min(100, group.fandom / 2)}%` }} /></div>
          <strong>{formatNumber(group.fandom)}</strong>
        </div>
      </div>
      <div className="group-members">
        {members.map((member) => (
          <span key={member.id} className="member-chip">
            <span>{member.name.charAt(0)}</span>
            {member.name}
          </span>
        ))}
      </div>
    </article>
  );
}

function ReleaseList({ company }: { company: CompanyView }) {
  const releases = [...company.releases].sort((a, b) => {
    if (a.status !== b.status) return a.status === 'SCHEDULED' ? -1 : 1;
    return b.releaseWeek - a.releaseWeek;
  });
  if (releases.length === 0) {
    return (
      <div className="empty-releases">
        <div className="empty-icon">◎</div>
        <h3>No releases yet</h3>
        <p>Form a group, then book studio time. Quality depends on skill, lineup fit, budget and chemistry.</p>
      </div>
    );
  }
  return (
    <div className="release-list">
      {releases.map((release) => {
        const group = company.groups.find((item) => item.id === release.groupId);
        return (
          <article className="release-card" key={release.id}>
            <div className="release-cover">
              <span>{release.type === 'ALBUM' ? 'LP' : 'SG'}</span>
            </div>
            <div className="release-body">
              <div className="release-title-row">
                <h3>“{release.title}”</h3>
                <span className={`release-status ${release.status.toLowerCase()}`}>
                  {release.status === 'SCHEDULED' ? `Drops wk ${release.releaseWeek}` : 'Released'}
                </span>
              </div>
              <p className="release-sub">
                {group?.name ?? 'Unknown group'} · {RELEASE_TYPE_LABELS[release.type]} ·{' '}
                {GENRE_LABELS[release.genre]} · {CONCEPT_LABELS[release.concept]}
              </p>
              <div className="release-stats">
                <span className="quality-chip">Q {release.quality}</span>
                {release.status === 'RELEASED' ? (
                  <>
                    <span>{formatNumber(release.streams)} streams</span>
                    <strong>{formatCr(release.revenue)}</strong>
                  </>
                ) : (
                  <span>In production · {formatCr(release.budget)} spent</span>
                )}
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}

function GroupFormModal({
  company,
  onClose,
  onCreate,
  busy,
}: {
  company: CompanyView;
  onClose: () => void;
  onCreate: (name: string, memberIds: string[]) => Promise<void>;
  busy: boolean;
}) {
  const available = company.members.filter((member) => member.groupId === null);
  const [name, setName] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const toggle = (id: string) =>
    setSelected((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (selected.length < BALANCE.group.minMembers || busy) return;
    void onCreate(name, selected);
  };

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="modal-card modal-wide" role="dialog" aria-modal="true" aria-labelledby="group-modal-title">
        <button type="button" className="modal-close" onClick={onClose} aria-label="Close">×</button>
        <div className="panel-kicker">LINEUP BUILDER</div>
        <h2 id="group-modal-title">Form a group</h2>
        <p className="muted">
          Pick {BALANCE.group.minMembers}–{BALANCE.group.maxMembers} free artists. Balanced stats and
          strong charisma raise chemistry.
        </p>
        <form onSubmit={submit} className="group-form">
          <label className="field">
            <span>Group name</span>
            <input
              value={name}
              maxLength={BALANCE.group.nameMaxLength}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Neon Halo"
              required
            />
          </label>
          <div className="select-bar">
            <span>{selected.length} selected · {available.length} available</span>
            <button
              type="button"
              className="small-btn"
              onClick={() => setSelected(available.map((member) => member.id))}
            >
              Select all
            </button>
            <button type="button" className="small-btn" onClick={() => setSelected([])}>
              Clear
            </button>
          </div>
          <div className="lineup-grid">
            {available.map((member) => {
              const isSelected = selected.includes(member.id);
              return (
                <button
                  type="button"
                  key={member.id}
                  className={`lineup-member ${isSelected ? 'selected' : ''}`}
                  onClick={() => toggle(member.id)}
                >
                  <div className="avatar small">{member.name.charAt(0)}</div>
                  <div>
                    <strong>{member.name}</strong>
                    <small>OVR {overallRating(member.stats)} · CHA {member.stats.charisma}</small>
                  </div>
                  <span className="check">{isSelected ? '✓' : '+'}</span>
                </button>
              );
            })}
          </div>
          <button
            type="submit"
            className="primary-btn big"
            disabled={busy || selected.length < BALANCE.group.minMembers || name.trim().length < 2}
          >
            {busy ? 'Signing the lineup…' : `Form group (${selected.length}/${BALANCE.group.maxMembers})`}
          </button>
        </form>
      </div>
    </div>
  );
}

function StudioModal({
  company,
  initialGroup,
  onClose,
  onProduce,
  busy,
}: {
  company: CompanyView;
  initialGroup: GroupView;
  onClose: () => void;
  onProduce: (input: ReleaseInput) => Promise<void>;
  busy: boolean;
}) {
  const [groupId, setGroupId] = useState(initialGroup.id);
  const [type, setType] = useState<ReleaseType>('SINGLE');
  const [title, setTitle] = useState('');
  const [genre, setGenre] = useState<Genre>(company.genre);
  const [concept, setConcept] = useState<Concept>('BRIGHT');
  const [budget, setBudget] = useState<number>(BALANCE.production.types.SINGLE.defaultBudget);
  const [producerLevel, setProducerLevel] = useState(2);
  const market = useGameStore((store) => store.state?.market?.current);
  const group = company.groups.find((item) => item.id === groupId) ?? initialGroup;
  const typeConfig = getReleaseTypeConfig(type);
  const tier = getProducerTier(producerLevel);
  let cost = budget + tier.fee;
  try {
    cost = productionCost(type, budget, producerLevel);
  } catch {
    // Keep the simple preview if the budget temporarily falls outside the range.
  }
  const canAfford = company.cash >= cost;

  const changeType = (nextType: ReleaseType) => {
    setType(nextType);
    setBudget(getReleaseTypeConfig(nextType).defaultBudget);
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (busy || title.trim().length < 2 || !canAfford) return;
    void onProduce({ groupId: group.id, title, type, genre, concept, budget, producerLevel });
  };

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="modal-card modal-wide" role="dialog" aria-modal="true" aria-labelledby="studio-title">
        <button type="button" className="modal-close" onClick={onClose} aria-label="Close">×</button>
        <div className="panel-kicker">STUDIO SESSION</div>
        <h2 id="studio-title">Compose a release</h2>
        <p className="muted">Quality is rolled server-side from producer skill, lineup fit, budget and chemistry.</p>
        <form onSubmit={submit} className="studio-form">
          <div className="two-col">
            <label className="field">
              <span>Group</span>
              <select value={group.id} onChange={(event) => setGroupId(event.target.value)}>
                {company.groups.map((item) => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Release title</span>
              <input
                value={title}
                maxLength={BALANCE.production.titleMaxLength}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="e.g. Afterglow"
                required
              />
            </label>
          </div>
          <div className="release-type-row">
            {RELEASE_TYPES.map((item) => (
              <button
                key={item}
                type="button"
                className={`release-type-choice ${type === item ? 'selected' : ''}`}
                onClick={() => changeType(item)}
              >
                <strong>{RELEASE_TYPE_LABELS[item]}</strong>
                <span>
                  {getReleaseTypeConfig(item).productionWeeks} week
                  {getReleaseTypeConfig(item).productionWeeks === 1 ? '' : 's'} ·{' '}
                  {formatCr(getReleaseTypeConfig(item).minBudget)}–{formatCr(getReleaseTypeConfig(item).maxBudget)}
                </span>
              </button>
            ))}
          </div>
          <div className="two-col">
            <label className="field">
              <span>Genre</span>
              <select value={genre} onChange={(event) => setGenre(event.target.value as Genre)}>
                {GENRES.map((item) => <option key={item} value={item}>{GENRE_LABELS[item]}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Concept</span>
              <select value={concept} onChange={(event) => setConcept(event.target.value as Concept)}>
                {CONCEPTS.map((item) => <option key={item} value={item}>{CONCEPT_LABELS[item]}</option>)}
              </select>
            </label>
          </div>
          <label className="field budget-field">
            <span>Production budget · {formatCr(budget)}</span>
            <input
              type="range"
              min={typeConfig.minBudget}
              max={typeConfig.maxBudget}
              step={500}
              value={budget}
              onChange={(event) => setBudget(Number(event.target.value))}
            />
            <small>{formatCr(typeConfig.minBudget)} minimum · {formatCr(typeConfig.maxBudget)} maximum</small>
          </label>
          <label className="field">
            <span>Producer</span>
            <select
              value={producerLevel}
              onChange={(event) => setProducerLevel(Number(event.target.value))}
            >
              {PRODUCER_TIERS.map((item) => (
                <option key={item.level} value={item.level}>
                  {item.label} · skill {item.skill} · fee {formatCr(item.fee)}
                </option>
              ))}
            </select>
          </label>
          {market && (() => {
            const alignment = marketAlignment(market, genre, concept);
            return (
              <div className={`market-hint ${alignment.genreAligned ? 'aligned' : ''}`}>
                <div>
                  <span>MARKET ALIGNMENT</span>
                  <strong>
                    {GENRE_LABELS[market.dominantGenre]} / {CONCEPT_LABELS[market.dominantConcept]}
                  </strong>
                </div>
                <div>
                  <span>Quality bonus</span>
                  <strong>+{alignment.qualityBonus}</strong>
                </div>
                <div>
                  <span>Revenue</span>
                  <strong>×{(1 + alignment.revenueMultiplier).toFixed(2)}</strong>
                </div>
              </div>
            );
          })()}
          <div className="studio-summary">
            <div>
              <span>Total cost</span>
              <strong>{formatCr(cost)}</strong>
            </div>
            <div>
              <span>Release week</span>
              <strong>Week {projectedReleaseWeek(company.week, type)}</strong>
            </div>
            <div>
              <span>Lineup chemistry</span>
              <strong>{group.chemistry}</strong>
            </div>
            <div>
              <span>Cash after</span>
              <strong className={canAfford ? '' : 'text-danger'}>{formatCr(company.cash - cost)}</strong>
            </div>
          </div>
          <button type="submit" className="primary-btn big" disabled={busy || title.trim().length < 2 || !canAfford}>
            {busy ? 'Recording…' : canAfford ? `Record for ${formatCr(cost)}` : 'Not enough cash'}
          </button>
        </form>
      </div>
    </div>
  );
}

function TrainingModal({
  member,
  company,
  onClose,
  onTrain,
  busy,
}: {
  member: MemberView;
  company: CompanyView;
  onClose: () => void;
  onTrain: (program: Program) => Promise<void>;
  busy: boolean;
}) {
  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="training-title">
        <button type="button" className="modal-close" onClick={onClose} aria-label="Close">×</button>
        <SceneCanvas scene="training" compact />
        <div className="panel-kicker" style={{ marginTop: '0.7rem' }}>TRAINING ROOM</div>
        <h2 id="training-title">Train {member.name}</h2>
        <p className="muted">One program per artist per week. Higher stats yield smaller gains.</p>
        <div className="program-list">
          {PROGRAMS.map((program) => {
            const quote = getTrainingQuote(program, company.focus, company.archetype, company.difficulty);
            const cannotAfford = company.cash < quote.cost;
            const tooTired = member.stamina < quote.staminaCost;
            return (
              <button
                type="button"
                key={program}
                className="program-option"
                disabled={busy || cannotAfford || tooTired}
                onClick={() => void onTrain(program)}
              >
                <div>
                  <strong>{TRAINING_LABELS[program] ?? program}</strong>
                  <small>
                    Current {STAT_LABELS[program.toLowerCase() as keyof typeof STAT_LABELS]}:{' '}
                    {member.stats[program.toLowerCase() as keyof MemberView['stats']]}
                  </small>
                </div>
                <div className="program-cost">
                  <span>{formatCr(quote.cost)}</span>
                  <small>⚡ {quote.staminaCost}</small>
                </div>
              </button>
            );
          })}
        </div>
        {member.stamina < 40 && <p className="warning-note">Low stamina. Training will hit morale hard until the next week.</p>}
      </div>
    </div>
  );
}
