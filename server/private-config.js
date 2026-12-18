'use strict';
// ============================================================
//  PRIVATE: this file stays on the server and is never sent to the browser.
//  Answers and reveal messages live here. The page (public/config.js) only
//  holds questions and options, so F12 / view-source shows no answers.
//  Text answers ignore capital letters, spaces and punctuation.
// ============================================================
module.exports = {
  // Puzzle 1. Sample card to hand her (Caesar shift of 3): qdqglql / vklyd
  login: {
    username: 'nandini',
    password: 'shiva'
  },

  // One entry per question in public/config.js (same order).
  // answer = position of the right option, starting from 0.
  quiz: [
    {
      answer: 2, // Avengers: Doomsday
      rightMsg: 'Correct! \uD83D\uDD25 Avengers: Doomsday!',
      wrongMsg: 'Ninna Avengers movie choosi ilane yedcha \uD83D\uDE02',
      wrongNote: 'Still, I\'ll give you one more chance. Click Next.'
    },
    {
      answer: 0, // Naa Peru Surya Naa Illu India
      rightMsg: 'Wowww, superrr! \uD83E\uDD29',
      wrongMsg: 'Adhi Bhai image, Bhai act chesina cinema okate petta ikkada \uD83D\uDE44',
      wrongNote: 'Ok, one last chance. Click Next.'
    },
    {
      answer: 2, // Paradise
      rightMsg: 'Fantastic! \uD83C\uDF89',
      wrongMsg: '\uD83E\uDD72 Paradise movie choosi ilane padukunna',
      wrongNote: 'Sarle, I\'ll still reveal my hint.'
    }
  ],

  // Sent to the browser only after the last question is answered.
  seat: {
    title: 'My hint',
    formula: 'I\'m at \u03C0 \u2212 0.15',
    instructions: 'Work it out, round it to 2 decimals, ignore the dot and type the number.',
    answer: '299',
    wrongMessage: 'Not quite! \u03C0 is 3.14159\u2026 do the subtraction again.',
    foundMessage: '\uD83D\uDCBA Yes! That\'s my seat number!'
  },

  // Sent to the browser only after the seat number is correct.
  final: {
    title: 'Happy Christmas, Nandini! \uD83C\uDF84',
    message: 'If you watch Marvel: Avengers Doomsday lo Thor chanipoyadu'
  }
};
