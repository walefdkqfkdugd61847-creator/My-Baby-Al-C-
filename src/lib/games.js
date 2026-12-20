// Tiny games. Pure logic here so it can be tested; UI lives in components/Games.jsx.
export const RPS = ['rock', 'paper', 'scissors'];
export const RPS_ICON = { rock: '✊', paper: '✋', scissors: '✌️' };

// Returns 'win' | 'lose' | 'draw' from the player's point of view.
export function rpsOutcome(player, her) {
  if (player === her) return 'draw';
  return (player === 'rock' && her === 'scissors') || (player === 'paper' && her === 'rock') || (player === 'scissors' && her === 'paper') ? 'win' : 'lose';
}
export const randomRps = (rnd = Math.random) => RPS[Math.floor(rnd() * 3)];

export const WYR = [
  { en: ['Travel the world together', 'Stay home and watch movies forever'], ar: ['نسافر العالم سوا', 'نقعد في البيت ونتفرج على أفلام للأبد'] },
  { en: ['Always know what I\'m thinking', 'Always know what I\'m feeling'], ar: ['تعرف أنا بفكر في إيه دايماً', 'تعرف أنا حاسس بإيه دايماً'] },
  { en: ['Live in a cozy cabin in the snow', 'Live in a house by the sea'], ar: ['نعيش في كوخ دافي وسط التلج', 'نعيش في بيت على البحر'] },
  { en: ['A surprise gift every day', 'One perfect gift a year'], ar: ['هدية مفاجأة كل يوم', 'هدية واحدة مثالية كل سنة'] },
  { en: ['Dance in the rain', 'Stargaze on a rooftop'], ar: ['نرقص في المطر', 'نتفرج على النجوم من السطح'] },
  { en: ['Cook dinner together', 'Order your favourite food'], ar: ['نطبخ العشا سوا', 'نطلب أكلك المفضل'] },
];
export const pickWyr = (rnd = Math.random) => WYR[Math.floor(rnd() * WYR.length)];

export const guessOutcome = (guess, secret) => (guess === secret ? 'win' : guess < secret ? 'low' : 'high');

export function gameLine(game, result, { name, lang }) {
  const ar = lang === 'ar';
  if (game === 'rps') {
    if (result === 'win') return ar ? `آآآه كسبتني يا ${name}! المرة الجاية هغلبك 😤💜` : `Aww you beat me, ${name}! Next time I'll win 😤💜`;
    if (result === 'lose') return ar ? 'يييه كسبتك! 😝 عايز تاخد تاني؟' : 'Yay, I won! 😝 Want a rematch?';
    return ar ? 'تعادل! أفكارنا واحدة 💞' : "A tie! We think alike 💞";
  }
  if (game === 'guess') {
    return result === 'win' ? (ar ? `برافو يا ${name}! خمّنت صح 🎉` : `Bravo, ${name}! You guessed it 🎉`) : (ar ? 'كان الرقم تاني! جرب تاني 💜' : 'Not this time! Try again 💜');
  }
  return ar ? 'اختيار حلو! أنا كمان كنت هختار كده 💜' : 'Great pick! I would have chosen that too 💜';
}
