import React, { useState, useEffect, useCallback, useRef } from 'react';

const App = () => {
  const [score, setScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [winner, setWinner] = useState(null);

  const [leftStats, setLeftStats] = useState({
    strength: 0.1,
    team: 1,
    frozen: false,
  });
  const [rightStats, setRightStats] = useState({
    strength: 0.1,
    team: 1,
    frozen: false,
  });

  const [powerUp, setPowerUp] = useState(null);
  const [toast, setToast] = useState(null);
  const [confetti, setConfetti] = useState([]);

  const lastPullRef = useRef(null);
  const scoreRef = useRef(0);
  const containerRef = useRef(null);

  const WIN_THRESHOLD = 3;
  const UNIT_SCALE = 150;

  // Keep refs perfectly synced
  useEffect(() => {
    scoreRef.current = score;
  }, [score]);

  const triggerConfetti = useCallback(() => {
    const particles = Array.from({ length: 50 }).map((_, i) => ({
      id: i,
      x: Math.random() * 100,
      delay: Math.random() * 2,
      duration: 2 + Math.random() * 3,
      size: 8 + Math.random() * 8,
      color: ['#000', '#fff', '#9ab7b8', '#d8472b'][Math.floor(Math.random() * 4)],
    }));
    setConfetti(particles);
  }, []);

  // Spawning logic
  useEffect(() => {
    if (gameOver) return;
    const interval = setInterval(() => {
      setPowerUp((current) => {
        if (current) return current;
        const types = ['CLONE', 'FREEZE'];
        const type = types[Math.floor(Math.random() * types.length)];
        let pos = Math.random() * 4 - 2;
        if (Math.abs(pos - scoreRef.current) < 0.5) {
          pos += pos < 0 ? -0.8 : 0.8;
        }
        return { type, pos, id: Date.now() };
      });
    }, 5000);
    return () => clearInterval(interval);
  }, [gameOver]);

  // Collection logic & Toast
  useEffect(() => {
    if (powerUp && !gameOver) {
      if (Math.abs(score - powerUp.pos) < 0.15) {
        const collector = lastPullRef.current;
        let message = '';
        let colors = { bg: '#000', text: '#fff' };

        if (collector === 'left') {
          if (powerUp.type === 'CLONE') {
            setLeftStats((s) => ({ ...s, team: s.team + 1, strength: s.strength + 0.04 }));
            message = 'TEAM CLONED (+)';
          } else {
            setRightStats((s) => ({ ...s, frozen: true }));
            setTimeout(() => setRightStats((s) => ({ ...s, frozen: false })), 2500);
            message = 'ENEMY FROZEN (||)';
            colors = { bg: '#fff', text: '#000' };
          }
        } else if (collector === 'right') {
          if (powerUp.type === 'CLONE') {
            setRightStats((s) => ({ ...s, team: s.team + 1, strength: s.strength + 0.04 }));
            message = 'TEAM CLONED (+)';
          } else {
            setLeftStats((s) => ({ ...s, frozen: true }));
            setTimeout(() => setLeftStats((s) => ({ ...s, frozen: false })), 2500);
            message = 'ENEMY FROZEN (||)';
            colors = { bg: '#fff', text: '#000' };
          }
        }

        setToast({ msg: message, ...colors });
        setTimeout(() => setToast(null), 2000);
        setPowerUp(null);
      }
    }
  }, [score, powerUp, gameOver]);

  const pull = (side) => {
    if (gameOver) return;
    if (side === 'left' && !leftStats.frozen) {
      lastPullRef.current = 'left';
      setScore((prev) => Math.max(-WIN_THRESHOLD, prev - leftStats.strength));
    } else if (side === 'right' && !rightStats.frozen) {
      lastPullRef.current = 'right';
      setScore((prev) => Math.min(WIN_THRESHOLD, prev + rightStats.strength));
    }
  };

  useEffect(() => {
    if (score <= -WIN_THRESHOLD && !gameOver) {
      setGameOver(true);
      setWinner('Left Player');
      triggerConfetti();
    }
    if (score >= WIN_THRESHOLD && !gameOver) {
      setGameOver(true);
      setWinner('Right Player');
      triggerConfetti();
    }
  }, [score, gameOver, triggerConfetti]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      const key = e.key.toLowerCase();
      if (['w', 'a', 's', 'd'].includes(key)) pull('left');
      else if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) pull('right');
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameOver, leftStats.frozen, rightStats.frozen]);

  const resetGame = () => {
    setScore(0);
    setGameOver(false);
    setWinner(null);
    setLeftStats({ strength: 0.1, team: 1, frozen: false });
    setRightStats({ strength: 0.1, team: 1, frozen: false });
    setPowerUp(null);
    setToast(null);
    setConfetti([]);
  };

  // UI & Rope Positions
  const knotX = 500 + score * UNIT_SCALE;
  const sagY = 500 + Math.abs(score) * 2; // Taut between teams, very minimal sag
  const ropeStartX = knotX - 40 - leftStats.team * 45;
  const ropeEndX = knotX + 40 + rightStats.team * 45;

  // SVG Path: Short droop behind the teams, ending abruptly on the floor
  const ropePath = `
    M ${ropeStartX - 70} 550
    C ${ropeStartX - 40} 550, ${ropeStartX - 20} 500, ${ropeStartX} 500
    Q ${knotX} ${sagY} ${ropeEndX} 500
    C ${ropeEndX + 20} 500, ${ropeEndX + 40} 550, ${ropeEndX + 70} 550
  `;

  return (
    <div
      ref={containerRef}
      className="relative flex h-screen w-screen select-none touch-none overflow-hidden bg-[#f1eadd] font-sans outline-none"
    >
      <style>{`
        @keyframes fall {
          0% { transform: translateY(-10vh) rotate(0deg); opacity: 1; }
          100% { transform: translateY(110vh) rotate(720deg); opacity: 0; }
        }
        .confetti-particle {
          position: absolute;
          top: -20px;
          animation: fall linear forwards;
        }
      `}</style>

      {/* Confetti Overlay */}
      {confetti.map((p) => (
        <div
          key={p.id}
          className="confetti-particle pointer-events-none z-[60]"
          style={{
            left: `${p.x}%`,
            width: `${p.size}px`,
            height: `${p.size}px`,
            backgroundColor: p.color,
            animationDuration: `${p.duration}s`,
            animationDelay: `${p.delay}s`,
          }}
        />
      ))}

      {/* Toast */}
      <div
        className={`absolute left-1/2 top-10 z-50 -translate-x-1/2 rounded-full border-4 border-black px-8 py-4 text-lg font-black shadow-2xl transition-all duration-300 ${toast ? 'scale-100 opacity-100' : 'pointer-events-none scale-90 opacity-0'}`}
        style={{ backgroundColor: toast?.bg, color: toast?.text }}
      >
        {toast?.msg}
      </div>

      <div className="flex h-full w-full">
        <div
          onPointerDown={() => pull('left')}
          className={`flex-1 bg-[#9ab7b8] transition-all ${leftStats.frozen ? 'brightness-75 grayscale' : 'active:brightness-95'}`}
        />
        <div
          onPointerDown={() => pull('right')}
          className={`flex-1 bg-[#d8472b] transition-all ${rightStats.frozen ? 'brightness-75 grayscale' : 'active:brightness-95'}`}
        />
      </div>

      <div className="pointer-events-none absolute inset-0">
        <div className="absolute bottom-0 left-1/2 top-0 w-[2px] -translate-x-1/2 bg-black/10" />

        {/* Hardware Accelerated SVG Rope */}
        <svg
          viewBox="0 0 1000 1000"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full overflow-visible"
        >
          <defs>
            <pattern
              id="ropeTexture"
              x="0"
              y="0"
              width="20"
              height="20"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <rect width="10" height="20" fill="rgba(0,0,0,0.1)" />
            </pattern>
          </defs>
          <path
            d={ropePath}
            fill="none"
            stroke="rgba(0,0,0,0.15)"
            strokeWidth="16"
            strokeLinecap="round"
            strokeLinejoin="round"
            transform="translate(0, 10)"
            className="transition-all duration-150 ease-out"
          />
          <path
            d={ropePath}
            fill="none"
            stroke="#3a3532"
            strokeWidth="12"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="transition-all duration-150 ease-out"
          />
          <path
            d={ropePath}
            fill="none"
            stroke="url(#ropeTexture)"
            strokeWidth="12"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="transition-all duration-150 ease-out"
          />
        </svg>

        <div className="absolute inset-0">
          {[-2, -1, 0, 1, 2].map((val) => (
            <div
              key={val}
              className="absolute flex flex-col items-center opacity-30"
              style={{
                left: `${50 + (val * UNIT_SCALE) / 10}%`,
                top: '50%',
                transform: 'translate(-50%, 10px)',
              }}
            >
              <div className="h-4 w-[2px] bg-black" />
              <span className="text-[12px] font-black">{val}</span>
            </div>
          ))}

          {/* Player Teams */}
          <div
            className="absolute flex gap-4 transition-all duration-150"
            style={{
              left: `${ropeStartX / 10}%`,
              top: '50%',
              transform: 'translate(calc(-100% + 10px), -100%)',
            }}
          >
            {Array.from({ length: leftStats.team }).map((_, i) => (
              <StickFigure key={`l-${i}`} />
            ))}
          </div>
          <div
            className="absolute flex gap-4 transition-all duration-150"
            style={{ left: `${ropeEndX / 10}%`, top: '50%', transform: 'translate(-10px, -100%)' }}
          >
            {Array.from({ length: rightStats.team }).map((_, i) => (
              <StickFigure key={`r-${i}`} />
            ))}
          </div>

          {powerUp && (
            <div
              className="absolute z-30 flex h-12 w-12 animate-bounce items-center justify-center rounded-full border-4 border-black shadow-2xl"
              style={{
                left: `${50 + (powerUp.pos * UNIT_SCALE) / 10}%`,
                top: '50%',
                transform: 'translate(-50%, -50%)',
                backgroundColor: powerUp.type === 'CLONE' ? '#000' : '#fff',
                color: powerUp.type === 'CLONE' ? '#fff' : '#000',
              }}
            >
              <span className="text-2xl font-black">{powerUp.type === 'CLONE' ? '+' : '||'}</span>
            </div>
          )}

          {/* The Knot (Pointy Vertical Line) */}
          <div
            className="absolute z-40 h-[36px] w-[4px] rounded-full border-[1px] border-black bg-white shadow-sm transition-all duration-150 ease-out"
            style={{ left: `${knotX / 10}%`, top: `${sagY / 10}%`, transform: 'translate(-50%, -50%)' }}
          />
        </div>
      </div>

      <div className="pointer-events-none absolute bottom-12 left-12 opacity-10">
        <h2 className="text-[12rem] leading-none tracking-tighter italic font-black">
          {Math.abs(Math.round(score))}
        </h2>
      </div>

      {gameOver && (
        <div className="absolute inset-0 z-[100] flex items-center justify-center bg-black/70 p-6 backdrop-blur-md">
          <div className="w-full max-w-sm bg-[#f1eadd] border-[12px] border-black p-12 text-center">
            <h3 className="mb-2 text-6xl leading-none font-black uppercase">{winner}</h3>
            <p className="mb-10 text-sm font-bold tracking-widest text-black/50">VICTORY SECURED</p>
            <button
              onClick={resetGame}
              className="w-full bg-black py-6 font-black tracking-widest text-white transition-all hover:invert active:scale-95"
            >
              REMATCH
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

const StickFigure = () => (
  <div className="relative flex flex-col items-center">
    <div className="mb-1 h-6 w-6 rounded-full bg-black shadow-sm" />
    <div className="relative h-14 w-5 rounded-sm bg-black shadow-sm">
      <div className="absolute -bottom-5 left-0 h-5 w-2 bg-black" />
      <div className="absolute -bottom-5 right-0 h-5 w-2 bg-black" />
    </div>
    <div className="absolute -bottom-10 h-3 w-14 rounded-full bg-black/10 blur-[4px]" />
  </div>
);

export default App;
