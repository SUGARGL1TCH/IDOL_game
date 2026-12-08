import { useEffect, useMemo, useState } from 'react';
import {
  ARCHETYPE_LABELS,
  BALANCE,
  DIFFICULTY_LABELS,
  FOCUS_LABELS,
  GENRE_LABELS,
  TRAINING_LABELS,
  getTrainingQuote,
  overallRating,
  traitLabel,
} from '@label/game-core';
import {
  ARCHETYPES,
  DIFFICULTIES,
  FOCUSES,
  GENRES,
  PROGRAMS,
  type Archetype,
  type CompanyCreateInput,
  type Difficulty,
  type Focus,
  type Genre,
  type MemberView,
  type Program,
  type CompanyView,
} from '@label/shared-types';
import { useGameStore } from './store';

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
  const { state, loading, error, clearError, load } = useGameStore();

  useEffect(() => {
    void load();
  }, [load]);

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
      {state?.company ? <Dashboard company={state.company} /> : <CompanyCreation />}
    </div>
  );
}

function CompanyCreation() {
  const createCompany = useGameStore((store) => store.createCompany);
  const busy = useGameStore((store) => store.busy);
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
          <span className="live-dot" /> v0.1 · Shell &amp; Numbers
        </div>
      </section>

      <section className="creation-panel">
        <div className="panel-kicker">NEW COMPANY</div>
        <h2>Found your label</h2>
        <p className="muted">This identity is yours for the rest of the run. Choose carefully.</p>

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
  const { state, busy, hire, train, advance, reset } = useGameStore();
  const [trainingMember, setTrainingMember] = useState<MemberView | null>(null);
  const gameOver = state?.gameOver ?? false;
  const rosterFull = company.members.length >= BALANCE.company.rosterCap;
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
    if (window.confirm('Start a brand-new label? The current in-memory save will be erased.')) {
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
          <span className="save-state"><span className="live-dot" /> MEMORY SAVE</span>
          <button type="button" className="ghost-btn" onClick={confirmReset}>
            New label
          </button>
        </div>
      </header>

      <main className="dashboard">
        <section className="overview-row">
          <div className="welcome-card">
            <div>
              <div className="panel-kicker">WEEK {String(company.week).padStart(2, '0')} BRIEFING</div>
              <h2>Your roster is {company.members.length ? 'taking shape.' : 'still empty.'}</h2>
              <p>
                {company.members.length
                  ? 'Keep energy high, build skills early, and protect the bank balance.'
                  : 'Hire your first artists. In the next version they will form a group and hit the studio.'}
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
              <div className="panel-kicker">NEXT UP</div>
              <h3>Group &amp; release</h3>
              <p>v0.2 unlocks group chemistry, recording sessions and your first release cycle.</p>
              <div className="roadmap-line">
                <span className="done">Roster</span>
                <span>Groups</span>
                <span>Release</span>
                <span>Awards</span>
              </div>
            </section>
          </aside>
        </section>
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
}: {
  member: MemberView;
  week: number;
  busy: boolean;
  onTrain: () => void;
}) {
  const overall = overallRating(member.stats);
  const alreadyTrained = member.lastTrainedWeek >= week;
  return (
    <article className="member-card">
      <div className="member-identity">
        <div className="avatar">{member.name.charAt(0)}</div>
        <div>
          <h3>{member.name}</h3>
          <div className="trait-row">
            {member.traits.length ? (
              member.traits.map((trait) => <span className="trait" key={trait}>{traitLabel(trait)}</span>)
            ) : (
              <span className="trait quiet">No standout trait</span>
            )}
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
        <button type="button" className="small-btn" onClick={onTrain} disabled={busy || alreadyTrained}>
          {alreadyTrained ? 'Trained this week' : busy ? 'Training…' : 'Train'}
        </button>
      </div>
    </article>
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
        <div className="panel-kicker">TRAINING ROOM</div>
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
