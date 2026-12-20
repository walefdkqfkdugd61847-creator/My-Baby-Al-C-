import { useState } from 'react';
import { RPS, RPS_ICON, rpsOutcome, randomRps, pickWyr, guessOutcome } from '../lib/games.js';

// onFinish(game, result) lets the app give XP and let her react.
export function GamesSheet({ lang, onFinish }) {
  const [game, setGame] = useState(null);
  return (
    <>
      {!game && (
        <div className="game-menu">
          <button onClick={() => setGame('rps')}><span>✊✋✌️</span><b>Rock · Paper · Scissors</b></button>
          <button onClick={() => setGame('guess')}><span>🔢</span><b>Guess the number</b></button>
          <button onClick={() => setGame('wyr')}><span>🤔</span><b>Would you rather</b></button>
        </div>
      )}
      {game === 'rps' && <Rps onFinish={onFinish} onBack={() => setGame(null)} />}
      {game === 'guess' && <Guess onFinish={onFinish} onBack={() => setGame(null)} />}
      {game === 'wyr' && <Wyr lang={lang} onFinish={onFinish} onBack={() => setGame(null)} />}
    </>
  );
}

function Rps({ onFinish, onBack }) {
  const [round, setRound] = useState(null);
  const play = (p) => {
    const her = randomRps();
    const result = rpsOutcome(p, her);
    setRound({ p, her, result });
    onFinish('rps', result);
  };
  return (
    <>
      <button className="link-btn back" onClick={onBack}>← Games</button>
      <div className="rps-row">{RPS.map((r) => <button key={r} onClick={() => play(r)} aria-label={r}>{RPS_ICON[r]}</button>)}</div>
      {round && (
        <p className="game-result" role="status">
          You {RPS_ICON[round.p]} vs her {RPS_ICON[round.her]} — <b>{round.result === 'win' ? 'You win! 🎉' : round.result === 'lose' ? 'She wins 😝' : 'Draw 💞'}</b>
        </p>
      )}
    </>
  );
}

function Guess({ onFinish, onBack }) {
  const fresh = () => ({ secret: 1 + Math.floor(Math.random() * 10), tries: 3, msg: 'I picked a number from 1 to 10. You have 3 tries!', over: false });
  const [g, setG] = useState(fresh);
  const guess = (n) => {
    if (g.over) return;
    const o = guessOutcome(n, g.secret);
    if (o === 'win') { setG({ ...g, over: true, msg: `Yes! It was ${n} 🎉` }); onFinish('guess', 'win'); return; }
    const tries = g.tries - 1;
    if (tries === 0) { setG({ ...g, tries, over: true, msg: `Out of tries. It was ${g.secret}.` }); onFinish('guess', 'lose'); return; }
    setG({ ...g, tries, msg: `${n} is too ${o}. ${tries} ${tries === 1 ? 'try' : 'tries'} left.` });
  };
  return (
    <>
      <button className="link-btn back" onClick={onBack}>← Games</button>
      <p className="game-result" role="status">{g.msg}</p>
      <div className="num-grid">{Array.from({ length: 10 }, (_, i) => <button key={i} disabled={g.over} onClick={() => guess(i + 1)}>{i + 1}</button>)}</div>
      {g.over && <button className="file-btn" onClick={() => setG(fresh())}>Play again</button>}
    </>
  );
}

function Wyr({ lang, onFinish, onBack }) {
  const [q, setQ] = useState(() => pickWyr());
  const [picked, setPicked] = useState(null);
  const opts = lang === 'ar' ? q.ar : q.en;
  const pick = (i) => { setPicked(i); onFinish('wyr', 'done'); };
  return (
    <>
      <button className="link-btn back" onClick={onBack}>← Games</button>
      <p className="game-result">{lang === 'ar' ? 'تفضّل إيه؟' : 'Would you rather…'}</p>
      <div className="wyr">
        {opts.map((o, i) => <button key={o} className={picked === i ? 'on' : ''} disabled={picked !== null} onClick={() => pick(i)}>{o}</button>)}
      </div>
      {picked !== null && <button className="file-btn" onClick={() => { setQ(pickWyr()); setPicked(null); }}>Next</button>}
    </>
  );
}
