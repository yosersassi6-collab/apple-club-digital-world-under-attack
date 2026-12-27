import React, { useEffect, useMemo, useState } from 'react';
import { isSupabaseConfigured, supabase } from './supabase.js';

const blankPerson = () => ({ full_name: '', email: '', phone: '', class_name: '' });
const initialSchedule = [
  { id: 1, time_label: '10h00 - 14h00', activity: 'Formation', place: 'À confirmer' },
  { id: 2, time_label: '14h00 - 16h30', activity: 'Jeux au stade & stands', place: 'Stade EPI' },
  { id: 3, time_label: '16h30 - 17h30', activity: 'Pause', place: 'À confirmer' },
  { id: 4, time_label: '17h30', activity: 'Présentation du thème & briefing — Répartition des équipes', place: 'À confirmer' },
  { id: 5, time_label: '18h30 - 20h00', activity: 'Dinner', place: 'À confirmer' },
  { id: 6, time_label: '21h00 - 00h00', activity: 'Soirée DJ', place: 'À confirmer' },
  { id: 7, time_label: '00h00 - 01h00', activity: 'Petite jeu', place: 'À confirmer' },
  { id: 8, time_label: '01h00 - 04h00', activity: 'Développement des défis', place: 'À confirmer' },
  { id: 9, time_label: '04h00 - 05h00', activity: 'Pause café', place: 'À confirmer' },
  { id: 10, time_label: '08h00', activity: 'Remise des prix & clôture', place: 'À confirmer' },
];

async function postJson(url, body) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || 'The request could not be completed.');
  return payload;
}

function Header({ onRegister, onLookup, admin = false }) {
  return (
    <header className="site-header">
      <a className="brand" href="https://apple-club-epi.lovable.app/" aria-label="Apple Club EPI home">
        <span className="brand-mark"><span>Ａ</span></span>
        <span className="brand-copy"><strong>APPLE CLUB</strong><small>EPI DIGITAL SCHOOL</small></span>
      </a>
      <nav className="nav-links" aria-label="Main navigation">
        <a className={!admin ? 'nav-active' : ''} href="/event">Event</a>
        {!admin && <button className="nav-text-button" onClick={onLookup}>Already registered?</button>}
        <a className={admin ? 'nav-active' : ''} href="/admin">Admin</a>
      </nav>
    </header>
  );
}

function VideoBackdrop() {
  return (
    <div className="video-backdrop" aria-hidden="true">
      <video className="background-video" autoPlay muted loop playsInline preload="auto" poster="/event-poster.jpg">
        <source src="/event-bg.mp4" type="video/mp4" />
      </video>
      <div className="video-shade" />
      <div className="video-grid" />
      <div className="video-scanline" />
    </div>
  );
}

function Field({ label, value, onChange, type = 'text', placeholder, autoComplete }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder || label}
        autoComplete={autoComplete}
        required
      />
    </label>
  );
}

function PersonFields({ person, onChange, heading, index }) {
  const update = (key, value) => onChange({ ...person, [key]: value });
  return (
    <section className="person-card">
      <div className="person-heading"><span className="person-number">{String(index + 1).padStart(2, '0')}</span><strong>{heading}</strong></div>
      <div className="form-grid">
        <Field label="Full name" value={person.full_name} onChange={(v) => update('full_name', v)} placeholder="Full name" autoComplete="name" />
        <Field label="Email" type="email" value={person.email} onChange={(v) => update('email', v)} placeholder="name@example.com" autoComplete="email" />
        <Field label="Phone" type="tel" value={person.phone} onChange={(v) => update('phone', v)} placeholder="+216 ..." autoComplete="tel" />
        <Field label="Class" value={person.class_name} onChange={(v) => update('class_name', v)} placeholder="e.g. 2 LSI" />
      </div>
    </section>
  );
}

function Timeline({ schedule }) {
  return (
    <section className="timeline-section">
      <div className="section-kicker"><span className="pulse-dot" /> EVENT INTELLIGENCE / PLANNING</div>
      <h2>Mission timeline<span className="cyan-dot">.</span></h2>
      <p className="section-lead">Your access is confirmed. Follow the timeline and stay one step ahead.</p>
      <div className="timeline">
        {schedule.map((item, index) => (
          <article className="timeline-item" key={item.id ?? `${item.time_label}-${index}`}>
            <div className="timeline-rail"><span className="timeline-node">{String(index + 1).padStart(2, '0')}</span></div>
            <div className="timeline-content">
              <span className="timeline-time">{item.time_label}</span>
              <h3>{item.activity}</h3>
              <span className="timeline-place"><span className="pin-dot" />{item.place || 'À confirmer'}</span>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function EventPage() {
  const [view, setView] = useState('hero');
  const [registrationType, setRegistrationType] = useState('solo');
  const [solo, setSolo] = useState(blankPerson());
  const [groupName, setGroupName] = useState('');
  const [members, setMembers] = useState([blankPerson(), blankPerson()]);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [code, setCode] = useState('');
  const [registeredEmail, setRegisteredEmail] = useState('');
  const [lookupEmail, setLookupEmail] = useState('');
  const [lookupCode, setLookupCode] = useState('');
  const [schedule, setSchedule] = useState([]);
  const [planVisible, setPlanVisible] = useState(false);

  const updateMember = (index, value) => setMembers((current) => current.map((member, i) => i === index ? value : member));
  const openRegister = () => { setError(''); setView('register'); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const openLookup = () => { setError(''); setView('lookup'); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const returnHome = () => { setError(''); setView('hero'); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  async function revealPlanning(email, registrationCode) {
    const result = await postJson('/api/planning', { email, code: registrationCode });
    setSchedule(result.schedule || []);
    setPlanVisible(true);
  }

  async function submitRegistration(event) {
    event.preventDefault();
    setError('');
    if (!consent) { setError('Please accept the event data-use consent to continue.'); return; }
    const primaryEmail = registrationType === 'solo' ? solo.email : members[0]?.email;
    setBusy(true);
    try {
      const payload = registrationType === 'solo'
        ? { type: 'solo', participant: solo, consent }
        : { type: 'group', group_name: groupName, participants: members, consent };
      const result = await postJson('/api/register', payload);
      setCode(result.code);
      setRegisteredEmail(primaryEmail);
      setView('success');
      try {
        await revealPlanning(primaryEmail, result.code);
      } catch {
        setPlanVisible(false);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function submitLookup(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await revealPlanning(lookupEmail, lookupCode);
      setRegisteredEmail(lookupEmail);
      setCode(lookupCode.toUpperCase());
      setView('planning');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setError('');
    } catch {
      setError('Clipboard access is unavailable. Select the code and copy it manually.');
    }
  }

  function saveCode() {
    const contents = `Digital World Under Attack\nApple Club EPI\n\nRegistration email: ${registeredEmail}\nRegistration code: ${code}\n\nKeep this code safe. Every member of a group can use the group code with their own email address.`;
    const blob = new Blob([contents], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'apple-epi-registration-code.txt';
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <main className="event-page">
      <VideoBackdrop />
      <div className="page-shell">
        <Header onRegister={openRegister} onLookup={openLookup} />

        {view === 'hero' && (
          <section className="hero-section">
            <div className="hero-copy">
              <div className="event-tag"><span className="tag-dot" /> APPLE CLUB EPI PRESENTS <span className="tag-line" /></div>
              <p className="hero-pretitle">THE SYSTEM HAS BEEN BREACHED</p>
              <h1>Digital World<br /><span>Under Attack</span><i className="title-cursor">_</i></h1>
              <div className="story-card">
                <span className="story-label">INCIDENT REPORT / 001</span>
                <p>“EPI Digital School has been attacked. <strong>One of us is the hacker.</strong>”</p>
              </div>
              <div className="hero-actions">
                <button className="button button-primary" onClick={openRegister}>Register <span>↗</span></button>
                <button className="button button-ghost" onClick={openLookup}>Already registered? <span>→</span></button>
              </div>
              <div className="hero-footnote"><span className="pulse-dot" /> CONNECTION ENCRYPTED <span className="foot-divider">/</span> EVENT ACCESS PORTAL</div>
            </div>
            <div className="hero-aside" aria-hidden="true">
              <div className="target-ring ring-one" /><div className="target-ring ring-two" /><div className="target-center"><span>!</span></div>
              <div className="side-code">EPI // SECURE NETWORK<br />STATUS: <em>COMPROMISED</em><br />TRACE: <b>UNKNOWN</b></div>
              <div className="side-index">DWUA<span>2026</span></div>
            </div>
            <div className="hero-bottomline"><span>01 — DETECT</span><span>02 — INVESTIGATE</span><span>03 — DEFEND</span></div>
          </section>
        )}

        {view === 'register' && (
          <section className="form-page page-content">
            <button className="back-link" onClick={returnHome}>← Back to event</button>
            <div className="section-kicker"><span className="pulse-dot" /> ACCESS REQUEST / NEW IDENTITY</div>
            <h1 className="page-title">Join the <span>mission.</span></h1>
            <p className="section-lead">Choose your registration type and enter the details exactly as they should appear.</p>
            <div className="choice-switch" role="group" aria-label="Registration type">
              <button className={registrationType === 'solo' ? 'choice-active' : ''} onClick={() => { setRegistrationType('solo'); setError(''); }} type="button"><span>01</span> Solo</button>
              <button className={registrationType === 'group' ? 'choice-active' : ''} onClick={() => { setRegistrationType('group'); setError(''); }} type="button"><span>02</span> Group</button>
            </div>
            <form className="event-form" onSubmit={submitRegistration}>
              {registrationType === 'solo' ? (
                <PersonFields person={solo} onChange={setSolo} heading="Participant details" index={0} />
              ) : (
                <>
                  <div className="group-meta">
                    <Field label="Group name" value={groupName} onChange={setGroupName} placeholder="Your team name" />
                    <div className="member-counter"><strong>{members.length}<span>/10</span></strong><small>TEAM MEMBERS</small></div>
                  </div>
                  {members.map((person, index) => (
                    <div className="member-wrap" key={index}>
                      <PersonFields person={person} onChange={(value) => updateMember(index, value)} heading={index === 0 ? 'Group leader' : `Member ${index + 1}`} index={index} />
                      {index > 0 && <button type="button" className="remove-member" onClick={() => setMembers((current) => current.filter((_, i) => i !== index))}>− Remove member</button>}
                    </div>
                  ))}
                  <button type="button" className="add-member" disabled={members.length >= 10} onClick={() => setMembers((current) => [...current, blankPerson()])}>＋ Add member <span>{members.length}/10</span></button>
                  <p className="form-hint">Groups must have between 2 and 10 people, including the leader. Each person must use a unique email address.</p>
                </>
              )}
              <label className="consent-row">
                <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} required />
                <span>My information will be used only for this event.</span>
              </label>
              {error && <div className="error-message" role="alert">{error}</div>}
              <button className="button button-primary submit-button" type="submit" disabled={busy || !consent}>
                {busy ? <><span className="spinner" /> Registering...</> : <>Confirm registration <span>↗</span></>}
              </button>
              <p className="privacy-note"><span>▣</span> Your details are private and accessible only to event organizers.</p>
            </form>
          </section>
        )}

        {view === 'success' && (
          <section className="page-content success-page">
            <div className="success-icon"><span>✓</span></div>
            <div className="section-kicker"><span className="pulse-dot" /> IDENTITY VERIFIED / REGISTRATION COMPLETE</div>
            <h1 className="page-title">You are <span>in.</span></h1>
            <p className="section-lead">Keep this access code safe. For a group, every member can use the same code with their own registered email.</p>
            <div className="code-panel">
              <span className="code-label">YOUR REGISTRATION CODE</span>
              <strong className="registration-code">{code}</strong>
              <div className="code-actions">
                <button type="button" className="button button-primary" onClick={copyCode}>Copy code <span>▣</span></button>
                <button type="button" className="button button-ghost" onClick={saveCode}>Save this code <span>↓</span></button>
              </div>
            </div>
            <div className="registered-email"><span>REGISTERED EMAIL</span><strong>{registeredEmail}</strong></div>
            {!planVisible && <div className="notice-message">Your registration is saved. Planning access can be opened with your email and code below.</div>}
            {planVisible && <Timeline schedule={schedule} />}
            <button className="back-link" onClick={openLookup}>Open planning with another group member’s email →</button>
          </section>
        )}

        {view === 'lookup' && (
          <section className="page-content lookup-page">
            <button className="back-link" onClick={returnHome}>← Back to event</button>
            <div className="section-kicker"><span className="pulse-dot" /> RETURNING PARTICIPANT / SECURE CHECK</div>
            <h1 className="page-title">Access the <span>planning.</span></h1>
            <p className="section-lead">Enter the email address you registered with and your 8-character registration code.</p>
            <form className="event-form lookup-form" onSubmit={submitLookup}>
              <Field label="Registered email" type="email" value={lookupEmail} onChange={setLookupEmail} placeholder="name@example.com" autoComplete="email" />
              <Field label="Registration code" value={lookupCode} onChange={(v) => setLookupCode(v.toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g, '').slice(0, 8))} placeholder="XXXXXXXX" autoComplete="one-time-code" />
              <p className="form-hint">Group members share one code. Each member must enter their own registered email.</p>
              {error && <div className="error-message" role="alert">{error}</div>}
              <button className="button button-primary submit-button" type="submit" disabled={busy || lookupCode.length !== 8}>
                {busy ? <><span className="spinner" /> Checking...</> : <>Verify & view planning <span>↗</span></>}
              </button>
            </form>
          </section>
        )}

        {view === 'planning' && (
          <section className="page-content planning-page">
            <button className="back-link" onClick={returnHome}>← Event home</button>
            <div className="section-kicker"><span className="pulse-dot" /> ACCESS GRANTED / VERIFIED PARTICIPANT</div>
            <h1 className="page-title">Mission <span>planning.</span></h1>
            <div className="verified-banner"><span>✓</span><div><strong>Identity verified</strong><small>{registeredEmail}</small></div></div>
            <Timeline schedule={schedule} />
            <button className="button button-ghost" onClick={openLookup}>Verify another participant <span>→</span></button>
          </section>
        )}

        <footer className="site-footer"><span>© 2026 APPLE CLUB EPI</span><span>DIGITAL WORLD UNDER ATTACK <b>●</b></span><a href="/admin">ORGANIZER ACCESS</a></footer>
      </div>
    </main>
  );
}

function AdminPage() {
  const [session, setSession] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [registrations, setRegistrations] = useState([]);
  const [schedule, setSchedule] = useState([]);
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState('registrations');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function loadData(accessToken) {
    const response = await fetch('/api/admin-data', { headers: { Authorization: `Bearer ${accessToken}` } });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Organizer data could not be loaded.');
    setRegistrations(data.registrations || []);
    setSchedule(data.schedule || []);
  }

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!active || !data.session) return;
      try {
        await loadData(data.session.access_token);
        if (active) setSession(data.session);
      } catch (err) {
        if (active) setError(err.message);
        await supabase.auth.signOut();
      }
    });
    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      if (!nextSession) setSession(null);
      else if (event === 'TOKEN_REFRESHED') setSession(nextSession);
    });
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, []);

  async function login(event) {
    event.preventDefault();
    setError(''); setNotice(''); setBusy(true);
    if (!supabase) { setBusy(false); setError('Supabase is not configured. Add the Vercel environment variables first.'); return; }
    try {
      const { data, error: authError } = await supabase.auth.signInWithPassword({ email, password });
      if (authError) throw authError;
      await loadData(data.session.access_token);
      setSession(data.session);
    } catch (err) {
      await supabase.auth.signOut();
      setSession(null);
      setError('Organizer sign-in failed. Check your credentials and confirm the account is allow-listed.');
    } finally { setBusy(false); }
  }

  async function logout() {
    await supabase?.auth.signOut();
    setSession(null); setRegistrations([]); setSchedule([]); setPassword('');
  }

  const peopleTotal = registrations.reduce((sum, item) => sum + (item.participants?.length || 0), 0);
  const soloTotal = registrations.filter((item) => item.registration_type === 'solo').length;
  const groupTotal = registrations.filter((item) => item.registration_type === 'group').length;
  const filtered = registrations.filter((item) => {
    const query = search.trim().toLowerCase();
    if (!query) return true;
    return [item.group_name, item.registration_type, ...(item.participants || []).flatMap((p) => [p.full_name, p.email, p.phone, p.class_name])]
      .filter(Boolean).some((value) => String(value).toLowerCase().includes(query));
  });

  function exportCsv() {
    const rows = [['Registration type', 'Group name', 'Full name', 'Email', 'Phone', 'Class', 'Role', 'Registered at']];
    registrations.forEach((entry) => (entry.participants || []).forEach((person) => rows.push([
      entry.registration_type, entry.group_name || '', person.full_name, person.email, person.phone,
      person.class_name, person.is_leader ? 'Leader' : 'Participant', entry.created_at,
    ])));
    const csv = rows.map((row) => row.map((value) => `"${String(value ?? '').replaceAll('"', '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'apple-epi-registrations.csv'; anchor.click(); URL.revokeObjectURL(url);
  }

  function updateScheduleRow(index, key, value) {
    setSchedule((current) => current.map((row, i) => i === index ? { ...row, [key]: value } : row));
  }

  function addScheduleRow() {
    setSchedule((current) => [...current, { id: 0, time_label: '', activity: '', place: 'À confirmer' }]);
  }

  function removeScheduleRow(index) {
    setSchedule((current) => current.filter((_, i) => i !== index));
  }

  async function saveSchedule() {
    if (!session) return;
    setError(''); setNotice(''); setBusy(true);
    try {
      const response = await fetch('/api/admin-schedule', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ schedule }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Planning could not be saved.');
      setNotice('Planning saved successfully.');
      await loadData(session.access_token);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return (
    <main className="admin-page">
      <div className="admin-glow" />
      <div className="admin-shell">
        <Header admin />
        {!session ? (
          <section className="admin-login page-content">
            <div className="section-kicker"><span className="pulse-dot" /> RESTRICTED AREA / ORGANIZERS ONLY</div>
            <h1 className="page-title">Command <span>center.</span></h1>
            <p className="section-lead">Organizer access only. Accounts are created and allow-listed by the project owner; public sign-up is disabled.</p>
            <form className="event-form" onSubmit={login}>
              <Field label="Organizer email" type="email" value={email} onChange={setEmail} placeholder="organizer@..." autoComplete="username" />
              <Field label="Password" type="password" value={password} onChange={setPassword} placeholder="Password" autoComplete="current-password" />
              {error && <div className="error-message" role="alert">{error}</div>}
              {!isSupabaseConfigured && <div className="notice-message">Supabase environment variables are missing. Configure them in Vercel to enable organizer sign-in.</div>}
              <button className="button button-primary submit-button" type="submit" disabled={busy || !isSupabaseConfigured}>{busy ? <><span className="spinner" /> Checking...</> : <>Organizer sign in <span>↗</span></>}</button>
            </form>
          </section>
        ) : (
          <section className="admin-dashboard page-content">
            <div className="admin-topline"><div><div className="section-kicker"><span className="pulse-dot" /> AUTHENTICATED ORGANIZER</div><h1 className="page-title">Control <span>room.</span></h1></div><button className="button button-ghost" onClick={logout}>Sign out ↗</button></div>
            <div className="stats-grid">
              <div className="stat-card"><small>SOLO REGISTRATIONS</small><strong>{soloTotal}</strong></div>
              <div className="stat-card"><small>GROUP REGISTRATIONS</small><strong>{groupTotal}</strong></div>
              <div className="stat-card stat-highlight"><small>TOTAL PEOPLE</small><strong>{peopleTotal}</strong></div>
            </div>
            <div className="admin-tabs"><button className={tab === 'registrations' ? 'tab-active' : ''} onClick={() => setTab('registrations')}>Registrations</button><button className={tab === 'schedule' ? 'tab-active' : ''} onClick={() => setTab('schedule')}>Planning editor</button></div>
            {tab === 'registrations' ? (
              <section className="admin-section">
                <div className="admin-section-heading"><div><h2>Registered participants</h2><p>{filtered.length} registration records</p></div><button className="button button-primary export-button" onClick={exportCsv}>Export CSV ↓</button></div>
                <input className="search-input" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, email, class or group..." />
                <div className="table-wrap"><table className="registrations-table"><thead><tr><th>Registration</th><th>Participant</th><th>Email</th><th>Phone</th><th>Class</th><th>Role</th></tr></thead><tbody>
                  {filtered.flatMap((entry) => (entry.participants || []).map((person) => <tr key={person.id}><td><span className="type-pill">{entry.registration_type}</span><small>{entry.group_name || '—'}</small></td><td>{person.full_name}</td><td>{person.email}</td><td>{person.phone}</td><td>{person.class_name}</td><td>{person.is_leader ? 'Leader' : 'Member'}</td></tr>))}
                  {filtered.length === 0 && <tr><td colSpan="6" className="empty-table">No registrations match your search.</td></tr>}
                </tbody></table></div>
              </section>
            ) : (
              <section className="admin-section">
                <div className="admin-section-heading"><div><h2>Event planning</h2><p>Edit time, activity and place. Changes are visible after email + code verification.</p></div><button className="button button-ghost" onClick={addScheduleRow}>＋ Add activity</button></div>
                <div className="schedule-editor">{schedule.map((item, index) => <div className="schedule-edit-row" key={`${item.id}-${index}`}>
                  <label><span>TIME</span><input value={item.time_label} onChange={(e) => updateScheduleRow(index, 'time_label', e.target.value)} /></label>
                  <label><span>ACTIVITY</span><input value={item.activity} onChange={(e) => updateScheduleRow(index, 'activity', e.target.value)} /></label>
                  <label><span>PLACE</span><input value={item.place} onChange={(e) => updateScheduleRow(index, 'place', e.target.value)} /></label>
                  <button className="delete-row" aria-label="Remove activity" onClick={() => removeScheduleRow(index)}>×</button>
                </div>)}</div>
                <button className="button button-primary submit-button" onClick={saveSchedule} disabled={busy || schedule.length === 0}>{busy ? <><span className="spinner" /> Saving...</> : <>Save planning <span>↗</span></>}</button>
              </section>
            )}
            {error && <div className="error-message" role="alert">{error}</div>}
            {notice && <div className="success-message" role="status">{notice}</div>}
          </section>
        )}
        <footer className="site-footer"><span>© 2026 APPLE CLUB EPI</span><span>RESTRICTED ORGANIZER CONSOLE</span><a href="/event">BACK TO EVENT</a></footer>
      </div>
    </main>
  );
}

export default function App() {
  const path = window.location.pathname.replace(/\/$/, '') || '/';
  if (path === '/admin') return <AdminPage />;
  return <EventPage />;
}
