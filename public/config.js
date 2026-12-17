// Public page text only. NO answers here: anyone can read this file in the browser.
// Answers, reveal messages and the login live in ../server/private-config.js.
window.SANTA_CONFIG = {
  login: {
    title: 'Santa\'s Secret Workshop',
    subtitle: 'Only the clever may enter. Decode the card you were given.',
    wrongMessage: 'The elves say no. Check your decoding!'
  },

  love: {
    question: 'Do you love movies?',
    yesLabel: 'Yes! \uD83C\uDF7F',
    noLabel: 'No \uD83D\uDE12'
  },

  // Same order as "quiz" in private-config.js. Spaces in file names are written as %20.
  movieQuiz: [
    {
      image: 'movie-images/chennai-love%20story.jpeg',
      question: 'Guess the movie!',
      options: ['Chennai Love Story', 'Avengers: Abbavaram Day', 'Avengers: Doomsday', 'Nandini from Aparichithudu']
    },
    {
      image: 'movie-images/nno.jpeg',
      question: 'Guess the movie!',
      options: ['Naa Peru Surya Naa Illu India', 'Nuvvu Vasthanante Nenu Odhantana', 'Sye Raa Narasimha Reddy', 'Kisi Ka Bhai Kisi Ki Jaan']
    },
    {
      image: 'movie-images/paradise.jpeg',
      question: 'Guess the movie!',
      options: ['Pilli Puranam', 'Neninthe', 'Paradise', 'Mehfil'],
      nextLabel: 'Reveal the hint \uD83D\uDD0D'
    }
  ],

  poni: {
    image: 'movie-images/poni-meme.jpeg',
    buttonLabel: 'Yes'
  }
};
