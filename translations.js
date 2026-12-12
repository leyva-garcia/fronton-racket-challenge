/* ==========================================================================
   FRONTON RACKET CHALLENGE - translations
   Every text that the player can read, in each language, and the functions
   that show it. This file is loaded before game.js.

   TO CHANGE A TEXT: edit it here, in every language.
   TO ADD A LANGUAGE: copy the whole "en" block, rename it (for example "pt"),
   change languageName and translate the texts. The selector shows it by itself.

     {name}                  is replaced with a value (do not translate it)
     { one: ..., other: ... } singular and plural, chosen by {count}
     ''                       this language does not show that line

   The names CLASSIC, FIRE and CONTROL and the word RIVAL on the rival's paddle
   are the same in every language: they are in CONFIG (game.js).
   ========================================================================== */
'use strict';

const TRANSLATIONS = {
  /* ------------------------------ ESPAÑOL ------------------------------ */
  es: {
    languageName: 'Español',

    meta: {
      description: 'Jugá al frontón desde el navegador y descubrí las paletas artesanales de Fronton Racket, fabricadas en Montevideo, Uruguay.'
    },

    common: {
      play: 'Jugar',
      back: 'Volver',
      close: 'Cerrar',
      mainMenu: 'Menú principal',
      slogan: 'Del juego virtual a la cancha real.',
      options: 'Opciones',
      court: 'Cancha de frontón'
    },

    menu: {
      paddles: 'Elegir paleta',
      help: 'Cómo jugar',
      records: 'Mis récords',
      settings: 'Configuración',
      explore: 'Conocé nuestras paletas'
    },

    settings: {
      title: 'Configuración',
      language: 'Idioma',
      sound: 'Sonido',
      soundDescription: 'Golpes, piques y avisos del juego.',
      soundOn: 'Sonido: activado',
      soundOff: 'Sonido: silenciado',
      mute: 'Silenciar sonido',
      unmute: 'Activar sonido',
      assist: 'Ayuda para principiantes',
      assistDescription: 'La paleta golpea sola cuando la pelota está a tu alcance.'
    },

    modes: {
      title: 'Elegí el modo',
      training: {
        name: 'Entrenamiento',
        description: 'Practicá sin límites y mejorá tu racha de golpes consecutivos.'
      },
      challenge: {
        name: 'Desafío de 60 segundos',
        description: '¿Cuántas devoluciones podés conseguir en 60 segundos?'
      },
      survival: {
        name: 'Supervivencia',
        description: 'Tenés tres vidas. ¿Cuántos golpes podés conseguir?'
      },
      duel: {
        name: 'Partido individual',
        description: 'Enfrentate a un rival virtual. El primero en llegar a {points} puntos con dos de ventaja gana.'
      }
    },

    levels: {
      rules: 'Cada jugada ganada suma un punto. Los dos le pegan una vez cada uno, y gana el primero en llegar a {points} puntos con {lead} de ventaja.',
      wonMatches: 'Ganados',
      easy: { name: 'Fácil', description: 'Se mueve despacio y se equivoca seguido.' },
      medium: { name: 'Intermedio', description: 'Busca los ángulos y a veces usa la pared izquierda.' },
      hard: { name: 'Difícil', description: 'Rápido, preciso y con muchas variantes de tiro.' }
    },

    paddles: {
      title: 'Elegí tu paleta',
      selected: 'Elegida',
      power: 'Potencia',
      control: 'Control',
      agility: 'Maniobrabilidad',
      disclaimer: 'Las estadísticas son ficticias y solo sirven para equilibrar el juego. No describen los productos reales.',
      descriptions: {
        classic: 'Potencia y control en equilibrio. Madera natural.',
        fire: 'Tiros más veloces, con menos precisión.',
        control: 'Zona de golpe más grande y tiros precisos, con menos potencia.'
      }
    },

    help: {
      title: '¿CÓMO JUGAR?',
      introduction: '',
      wall: 'Golpeá la pelota contra la pared frontal por encima de la línea roja.',
      leftWall: 'Podés utilizar la pared izquierda antes o después de golpear la pared frontal.',
      bounce: 'Devolvé la pelota en el aire o después de un solo pique.',
      secondBounce: '',
      pointsTitle: 'Los puntos',
      arcadePoint: 'Cada devolución válida suma un punto en los modos de práctica y desafío.',
      duelPoint: 'En Partido individual, cada jugada ganada suma un punto.',
      duelWin: '',
      tipsTitle: 'Consejos',
      tipRing: 'Golpeá cuando el aro de la pelota se ponga',
      tipRingColor: 'verde',
      tipAim: 'Con la parte de arriba de la paleta el tiro sale alto; con el borde, más abierto. Cuidado: a la derecha no hay pared.',
      tipServe: 'En Partido individual, golpeá para sacar y dejá pasar la pelota cuando es el turno del rival.',
      desktopTitle: 'En la computadora',
      keyMove: 'Mouse o flechas',
      keyMoveText: 'Mover la paleta',
      keySwing: 'Clic o Espacio',
      keySwingText: 'Golpear',
      keyPause: 'Esc o P',
      keyPauseText: 'Pausar o continuar',
      keySoundText: 'Activar o silenciar el sonido',
      keyEnterText: 'Empezar o volver a jugar',
      mobileTitle: 'En el celular',
      touchMove: 'Arrastrá un dedo',
      touchMoveText: 'Mover la paleta',
      touchSwing: 'Botón Golpear',
      touchSwingText: 'Golpear con el otro pulgar',
      touchTap: 'Toque rápido',
      touchTapText: 'También golpea',
      touchPause: '',
      touchPauseText: ''
    },

    records: {
      title: 'Mis récords',
      duel: 'Partido {level}',
      duelValue: '{won} G · {lost} P',
      gamesPlayed: 'Partidas jugadas',
      onlyHere: 'Se guardan solo en este dispositivo.'
    },

    hud: {
      score: 'Puntos',
      streak: 'Racha',
      longestRally: 'Mejor racha',
      time: 'Tiempo',
      lives: 'Vidas',
      unlimited: 'Ilimitadas',
      best: 'Récord',
      wins: 'Victorias',
      you: 'Vos',
      rival: 'Rival',
      swing: 'Golpear',
      pause: 'Pausar'
    },

    duel: {
      yourTurn: 'Tu turno',
      wait: 'Esperá al rival',
      yourServe: 'Tu saque',
      yourServeNow: 'Tu saque: golpeá',
      rivalServe: 'Saque del rival',
      matchPoint: '¡Punto de partido!',
      yourPoint: '¡Punto para vos!',
      rivalPoint: 'Punto para el rival',
      won: '¡Ganaste el partido!',
      lost: 'El rival ganó el partido'
    },

    feedback: {
      volley: '¡Volea!',
      excellent: '¡Excelente!',
      greatReturn: '¡Gran devolución!',
      wallShot: '¡Tiro de pared!',
      streak: '¡{count} golpes consecutivos!',
      newRecord: '¡Nuevo récord!',
      timeUp: '¡Tiempo!'
    },

    fault: {
      low: '¡Abajo de la línea roja!',
      out: '¡Afuera!',
      floorFirst: '¡Picó antes de la pared!',
      doubleBounce: '¡Doble pique!',
      missed: '¡Se te escapó!',
      rivalMissed: 'Se le escapó al rival'
    },

    pause: {
      title: 'JUEGO EN PAUSA',
      resume: 'Continuar',
      restart: 'Reiniciar',
      finish: 'Terminar partida',
      hint: 'Presioná ESC para continuar'
    },

    results: {
      title: 'Fin del partido',
      timeUp: '¡Tiempo!',
      newRecord: '¡Nuevo récord personal!',
      points: { one: 'punto', other: 'puntos' },
      mode: 'Modo',
      paddle: 'Paleta',
      playAgain: 'Volver a jugar',
      rematch: 'Revancha',
      changeLevel: 'Cambiar dificultad',
      tryReal: 'Probar una paleta real',
      duration: 'Duración',
      duelLongestRally: 'Peloteo más largo',
      returns: 'Devoluciones válidas',
      volleys: 'Voleas exitosas',
      errors: 'Errores no forzados',
      rivalLevel: 'Dificultad del rival'
    },

    share: {
      button: 'Compartir resultado',
      whatsapp: 'Enviar por WhatsApp',
      download: 'Descargar imagen',
      textLabel: 'Texto para compartir',
      shared: '¡Gracias por compartir!',
      copied: 'Texto copiado. Pegalo donde quieras compartirlo.',
      manual: 'No se pudo copiar solo. Copiá este texto:',
      downloaded: 'Imagen descargada.',
      downloadFailed: 'No se pudo crear la imagen en este navegador.',
      training: {
        one: '¡Conseguí {count} golpe consecutivo en Fronton Racket Challenge! ¿Podés superarme?',
        other: '¡Conseguí {count} golpes consecutivos en Fronton Racket Challenge! ¿Podés superarme?'
      },
      challenge: {
        one: '¡Conseguí {count} devolución en {seconds} segundos! ¿Podés superar mi récord?',
        other: '¡Conseguí {count} devoluciones en {seconds} segundos! ¿Podés superar mi récord?'
      },
      survival: {
        one: '¡Conseguí {count} devolución con solo tres vidas! ¿Te animás al desafío?',
        other: '¡Conseguí {count} devoluciones con solo tres vidas! ¿Te animás al desafío?'
      },
      duelWon: '¡Le gané {player}–{bot} al rival en Fronton Racket Challenge! ¿Te animás a jugar?',
      duelLost: 'Perdí {player}–{bot} contra el rival en Fronton Racket Challenge. ¿Vos le podés ganar?'
    },

    card: {
      returns: { one: 'devolución', other: 'devoluciones' },
      streak: { one: 'golpe consecutivo', other: 'golpes consecutivos' },
      points: { one: '{count} punto', other: '{count} puntos' },
      paddle: 'Paleta {name}',
      longestRally: 'Mejor racha: {count}',
      questions: {
        training: '¿Podés superarme?',
        challenge: '¿Podés superar mi récord?',
        survival: '¿Te animás al desafío?'
      },
      fileName: 'fronton-racket-{score}-puntos.png'
    },

    promo: {
      title: '¿Te animás a jugar de verdad?',
      text: 'Descubrí nuestras paletas artesanales, fabricadas en Montevideo, Uruguay.',
      whatsapp: 'Consultar por WhatsApp',
      learn: 'Quiero aprender a jugar',
      website: 'Ver el sitio web',
      map: 'Mapa de frontones y paredes',
      wall: 'Paletas artesanales · Montevideo, Uruguay',
      // Messages that open already written in WhatsApp
      paddlesMessage: 'Hola, estuve jugando Fronton Racket Challenge y me gustaría conocer más sobre las paletas.',
      learnMessage: 'Hola, me interesa aprender a jugar al frontón en Montevideo. ¿Cómo puedo participar?'
    },

    install: {
      button: 'Instalar aplicación',
      title: 'Instalá Fronton Racket Challenge',
      ios1: 'Abrí el juego en Safari.',
      ios2: 'Tocá el botón Compartir.',
      ios3: 'Seleccioná "Agregar a pantalla de inicio".',
      ios4: 'Activá "Abrir como app web", si aparece.',
      ios5: 'Tocá "Agregar".',
      iosDone: '¡Listo! Ya podés abrir el juego desde tu pantalla de inicio.',
      android1: 'Abrí el menú del navegador.',
      android2: 'Tocá "Instalar app" o "Agregar a la pantalla principal".',
      android3: 'Confirmá con "Instalar" o "Agregar".',
      desktop1: 'Buscá el ícono de instalar al final de la barra de direcciones.',
      desktop2: 'Si no aparece, abrí el menú del navegador y buscá la opción de instalar esta página como app.',
      desktop3: 'Confirmá con "Instalar".',
      mac1: 'En Safari, abrí el menú Archivo.',
      mac2: 'Elegí "Agregar al Dock".',
      mac3: 'Hacé clic en "Agregar".',
      already: 'Si ya la instalaste, abrila desde su ícono.'
    },

    pwa: {
      offline: 'Sin conexión',
      needsConnection: 'Necesitás conexión a internet para utilizar esta opción.',
      updateAvailable: 'Hay una nueva versión disponible.',
      update: 'Actualizar',
      later: 'Más tarde',
      otherWindow: 'Hay un partido abierto en otra ventana del juego. Terminalo para poder actualizar.'
    },

    // Panel of the F3 key
    debug: {
      depth: 'Profundidad: {depth} m (zona: {from} a -{to})',
      ball: 'Pelota: {place}',
      paddle: 'Paleta: {place}',
      contact: 'En zona: {zone}   Toca la paleta: {reach}',
      swing: 'Golpe activo: {time} ms   Piques: {bounces}',
      last: 'Último golpe: {hit}',
      volley: 'volea',
      bounce: 'tras pique',
      yes: 'sí',
      no: 'no'
    }
  },

  /* ------------------------------ ENGLISH ------------------------------ */
  en: {
    languageName: 'English',

    meta: {
      description: 'Play fronton in your browser and discover the handmade wooden paddles of Fronton Racket, crafted in Montevideo, Uruguay.'
    },

    common: {
      play: 'Play',
      back: 'Back',
      close: 'Close',
      mainMenu: 'Main Menu',
      slogan: 'From the virtual game to the real court.',
      options: 'Options',
      court: 'Fronton court'
    },

    menu: {
      paddles: 'Choose Paddle',
      help: 'How to Play',
      records: 'My Records',
      settings: 'Settings',
      explore: 'Explore Our Paddles'
    },

    settings: {
      title: 'Settings',
      language: 'Language',
      sound: 'Sound',
      soundDescription: 'Hits, bounces and game alerts.',
      soundOn: 'Sound: On',
      soundOff: 'Sound: Off',
      mute: 'Turn sound off',
      unmute: 'Turn sound on',
      assist: 'Automatic Assistance',
      assistDescription: 'For beginners: the paddle swings by itself when the ball is within reach.'
    },

    modes: {
      title: 'Choose a Mode',
      training: {
        name: 'Training',
        description: 'Practice without limits and improve your longest rally.'
      },
      challenge: {
        name: '60-Second Challenge',
        description: 'How many successful returns can you make in 60 seconds?'
      },
      survival: {
        name: 'Survival',
        description: 'You have three lives. How many successful returns can you make?'
      },
      duel: {
        name: 'Single Match',
        description: 'Play against a computer opponent. First to {points} points wins, with a two-point lead required.'
      }
    },

    levels: {
      rules: 'Each rally won earns one point. Players take turns hitting the ball. The first to reach {points} points with a lead of {lead} wins.',
      wonMatches: 'Won',
      easy: { name: 'Easy', description: 'Moves slowly and makes frequent mistakes.' },
      medium: { name: 'Medium', description: 'Looks for angles and sometimes uses the left wall.' },
      hard: { name: 'Hard', description: 'Fast, precise and full of different shots.' }
    },

    paddles: {
      title: 'Choose Your Paddle',
      selected: 'Selected',
      power: 'Power',
      control: 'Control',
      agility: 'Maneuverability',
      disclaimer: 'These stats are fictional and only balance the game. They do not describe the real products.',
      descriptions: {
        classic: 'A balance of power and control. Natural wood.',
        fire: 'Faster shots, with less accuracy.',
        control: 'Larger hitting area and accurate shots, with less power.'
      }
    },

    help: {
      title: 'HOW TO PLAY',
      introduction: 'Fronton is a racket sport in which players return a ball against a front wall. You can also use the left wall to create angled shots and challenge your opponent.',
      wall: 'Hit the ball against the front wall above the red line.',
      leftWall: 'You may use the left wall before or after hitting the front wall.',
      bounce: 'Return the ball in the air or after one floor bounce.',
      secondBounce: 'A second floor bounce ends the rally.',
      pointsTitle: 'Scoring',
      arcadePoint: 'Each successful return earns one point in the arcade modes.',
      duelPoint: 'In Single Match, each rally won earns one point.',
      duelWin: 'Win the match by reaching at least {points} points with a two-point advantage.',
      tipsTitle: 'Tips',
      tipRing: 'Swing when the ring around the ball turns',
      tipRingColor: 'green',
      tipAim: 'Hit with the top of the paddle for a high shot, or with the edge for a wider one. Careful: there is no wall on the right.',
      tipServe: 'In Single Match, swing to serve, and let the ball go by when it is your opponent\'s turn.',
      desktopTitle: 'On a computer',
      keyMove: 'Mouse or arrow keys',
      keyMoveText: 'Move your paddle',
      keySwing: 'Left-click or Space',
      keySwingText: 'Swing',
      keyPause: 'Esc or P',
      keyPauseText: 'Pause or resume',
      keySoundText: 'Turn sound on or off',
      keyEnterText: 'Start or play again',
      mobileTitle: 'On a phone',
      touchMove: 'Drag your finger',
      touchMoveText: 'Move the paddle',
      touchSwing: 'Swing button',
      touchSwingText: 'Hit the ball with your other thumb',
      touchTap: 'Quick tap',
      touchTapText: 'Also swings',
      touchPause: 'Pause button',
      touchPauseText: 'Pause the game'
    },

    records: {
      title: 'My Records',
      duel: 'Single Match: {level}',
      duelValue: '{won} W · {lost} L',
      gamesPlayed: 'Matches Played',
      onlyHere: 'Saved only on this device.'
    },

    hud: {
      score: 'Score',
      streak: 'Streak',
      longestRally: 'Longest Rally',
      time: 'Time',
      lives: 'Lives',
      unlimited: 'Unlimited',
      best: 'Best Score',
      wins: 'Wins',
      you: 'You',
      rival: 'Opponent',
      swing: 'Swing',
      pause: 'Pause'
    },

    duel: {
      yourTurn: 'Your Turn',
      wait: 'Wait for Your Opponent',
      yourServe: 'Your Serve',
      yourServeNow: 'Your Serve: Swing!',
      rivalServe: 'Opponent\'s Serve',
      matchPoint: 'Match Point!',
      yourPoint: 'Your Point!',
      rivalPoint: 'Opponent\'s Point',
      won: 'You Won the Match!',
      lost: 'Your Opponent Won'
    },

    feedback: {
      volley: 'Volley!',
      excellent: 'Excellent!',
      greatReturn: 'Great Return!',
      wallShot: 'Great Bank Shot!',
      streak: '{count} Consecutive Returns!',
      newRecord: 'New Record!',
      timeUp: 'Time\'s Up!'
    },

    fault: {
      low: 'Below the Red Line!',
      out: 'Out!',
      floorFirst: 'Floor Before the Wall!',
      doubleBounce: 'Double Bounce!',
      missed: 'You Missed It!',
      rivalMissed: 'Your Opponent Missed It'
    },

    pause: {
      title: 'GAME PAUSED',
      resume: 'Resume',
      restart: 'Restart',
      finish: 'End Game',
      hint: 'Press ESC to resume'
    },

    results: {
      title: 'Game Over',
      timeUp: 'Time\'s Up!',
      newRecord: 'New Personal Record!',
      points: { one: 'point', other: 'points' },
      mode: 'Mode',
      paddle: 'Paddle',
      playAgain: 'Play Again',
      rematch: 'Rematch',
      changeLevel: 'Change Difficulty',
      tryReal: 'Try a Real Paddle',
      duration: 'Duration',
      duelLongestRally: 'Longest Rally',
      returns: 'Successful Returns',
      volleys: 'Successful Volleys',
      errors: 'Unforced Errors',
      rivalLevel: 'Opponent Difficulty'
    },

    share: {
      button: 'Share Result',
      whatsapp: 'Send on WhatsApp',
      download: 'Download Image',
      textLabel: 'Text to share',
      shared: 'Thanks for sharing!',
      copied: 'Text copied. Paste it wherever you want to share it.',
      manual: 'It could not be copied automatically. Copy this text:',
      downloaded: 'Image downloaded.',
      downloadFailed: 'The image could not be created in this browser.',
      training: {
        one: 'I made {count} return in a row in Fronton Racket Challenge! Can you beat me?',
        other: 'I achieved a rally of {count} consecutive returns in Fronton Racket Challenge! Can you beat me?'
      },
      challenge: {
        one: 'I made {count} successful return in {seconds} seconds! Can you beat my score?',
        other: 'I made {count} successful returns in {seconds} seconds! Can you beat my score?'
      },
      survival: {
        one: 'I made {count} successful return with only three lives! Are you up for the challenge?',
        other: 'I made {count} successful returns with only three lives! Are you up for the challenge?'
      },
      duelWon: 'I won {player}–{bot} in Fronton Racket Challenge! Think you can beat me?',
      duelLost: 'I lost {player}–{bot} in Fronton Racket Challenge. Think you can beat my opponent?'
    },

    card: {
      returns: { one: 'successful return', other: 'successful returns' },
      streak: { one: 'consecutive return', other: 'consecutive returns' },
      points: { one: '{count} point', other: '{count} points' },
      paddle: '{name} Paddle',
      longestRally: 'Longest rally: {count}',
      questions: {
        training: 'Can you beat me?',
        challenge: 'Can you beat my score?',
        survival: 'Are you up for the challenge?'
      },
      fileName: 'fronton-racket-{score}-points.png'
    },

    promo: {
      title: 'Ready to play for real?',
      text: 'Discover our handmade wooden paddles, crafted in Montevideo, Uruguay.',
      whatsapp: 'Contact Us on WhatsApp',
      learn: 'I Want to Learn to Play',
      website: 'Visit Our Website',
      map: 'Find Fronton Courts and Practice Walls',
      wall: 'Handmade paddles · Montevideo, Uruguay',
      paddlesMessage: 'Hello! I played Fronton Racket Challenge and would like to learn more about your handmade wooden paddles.',
      learnMessage: 'Hello! I am interested in learning how to play fronton in Montevideo. How can I join?'
    },

    install: {
      button: 'Install App',
      title: 'Install Fronton Racket Challenge',
      ios1: 'Open the game in Safari.',
      ios2: 'Tap the Share button.',
      ios3: 'Select "Add to Home Screen".',
      ios4: 'Enable "Open as Web App", if available.',
      ios5: 'Tap "Add".',
      iosDone: 'You\'re ready to play directly from your home screen!',
      android1: 'Open the browser menu.',
      android2: 'Tap "Install app" or "Add to Home screen".',
      android3: 'Confirm with "Install" or "Add".',
      desktop1: 'Look for the install icon at the end of the address bar.',
      desktop2: 'If it is not there, open the browser menu and look for the option to install this page as an app.',
      desktop3: 'Confirm with "Install".',
      mac1: 'In Safari, open the File menu.',
      mac2: 'Choose "Add to Dock".',
      mac3: 'Click "Add".',
      already: 'If you have already installed it, open it from its icon.'
    },

    pwa: {
      offline: 'Offline',
      needsConnection: 'An internet connection is required to use this feature.',
      updateAvailable: 'A new version is available.',
      update: 'Update',
      later: 'Later',
      otherWindow: 'A match is open in another window of the game. Finish it to be able to update.'
    },

    debug: {
      depth: 'Depth: {depth} m (zone: {from} to -{to})',
      ball: 'Ball: {place}',
      paddle: 'Paddle: {place}',
      contact: 'In zone: {zone}   Touches paddle: {reach}',
      swing: 'Active swing: {time} ms   Bounces: {bounces}',
      last: 'Last hit: {hit}',
      volley: 'volley',
      bounce: 'after bounce',
      yes: 'yes',
      no: 'no'
    }
  }
};

/* ==========================================================================
   FUNCTIONS
     t(key, values)              the text in the current language
     getLanguage()               'es', 'en'...
     setLanguage(language)       changes it at once and remembers it
     updateInterfaceLanguage()   writes the texts of the page again
     onLanguageChange(callback)  for texts that are not in the HTML (canvas)

   In the HTML:
     <button data-i18n="common.play">Jugar</button>
     <canvas data-i18n-attr="aria-label:common.court">
     data-i18n-values='{"points":11}'   values for the {names}, if any
   ========================================================================== */
const LANGUAGE_KEY = 'fronton_language'; // localStorage
const FALLBACK_LANGUAGE = 'en';          // for browsers in any other language

const languageListeners = [];
const warnedTexts = new Set();
let currentLanguage = readSavedLanguage() || detectLanguage();

function isLanguage(language) {
  return typeof language === 'string' && Object.prototype.hasOwnProperty.call(TRANSLATIONS, language);
}

/** The language chosen before, or null. Storage can be blocked or damaged. */
function readSavedLanguage() {
  try {
    const saved = window.localStorage.getItem(LANGUAGE_KEY);
    return isLanguage(saved) ? saved : null;
  } catch (error) {
    return null;
  }
}

/** The first language of the browser's list that the game speaks. */
function detectLanguage() {
  const list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language];
  const codes = Array.from(list, (item) => String(item || '').toLowerCase().split(/[-_]/)[0]);
  return codes.find(isLanguage) || FALLBACK_LANGUAGE;
}

/** The entry of a key such as 'common.play': a text or { one, other }. */
function findText(language, key) {
  const entry = String(key).split('.').reduce((node, part) => (
    node && Object.prototype.hasOwnProperty.call(node, part) ? node[part] : undefined
  ), TRANSLATIONS[language]);
  return typeof entry === 'string' || (entry && typeof entry.other === 'string') ? entry : undefined;
}

/** Message for developers, once per text. Players never see it. */
function warnText(message) {
  if (warnedTexts.has(message)) return;
  warnedTexts.add(message);
  console.warn(`[translations.js] ${message}`);
}

/**
 * The text of a key. If the current language does not have it, the fallback
 * language is used, then any other. The key itself is never shown.
 */
function t(key, values = {}) {
  const languages = new Set([currentLanguage, FALLBACK_LANGUAGE, ...Object.keys(TRANSLATIONS)]);
  for (const language of languages) {
    let text = findText(language, key);
    if (text === undefined) {
      warnText(`"${key}" is missing in "${language}"`);
      continue;
    }
    if (typeof text !== 'string') {
      const form = new Intl.PluralRules(language).select(Number(values.count) || 0);
      text = text[form] || text.other;
    }
    return text.replace(/\{(\w+)\}/g, (match, name) => {
      if (values[name] !== undefined && values[name] !== null) return String(values[name]);
      warnText(`"${key}" needs a value for ${match}`);
      return '';
    });
  }
  return '';
}

function getLanguage() { return currentLanguage; }

function onLanguageChange(callback) { languageListeners.push(callback); }

/** Choice of the player: from now on the browser's language is ignored. */
function setLanguage(language) {
  if (!isLanguage(language)) return;
  try {
    window.localStorage.setItem(LANGUAGE_KEY, language);
  } catch (error) {
    // Storage not available: the choice lasts until the page is closed.
  }
  if (language === currentLanguage) return;
  currentLanguage = language;
  updateInterfaceLanguage();
}

/** Only writes texts. It never creates, removes or resets anything. */
function updateInterfaceLanguage() {
  document.documentElement.lang = currentLanguage;
  document.querySelectorAll('[data-i18n]').forEach((element) => {
    const { i18n, i18nValues } = element.dataset;
    element.textContent = t(i18n, i18nValues ? JSON.parse(i18nValues) : {});
  });
  document.querySelectorAll('[data-i18n-attr]').forEach((element) => {
    for (const pair of element.dataset.i18nAttr.split(';')) {
      const [attribute, key] = pair.split(':');
      element.setAttribute(attribute, t(key));
    }
  });
  document.querySelectorAll('[data-action="language"]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.language === currentLanguage));
  });
  languageListeners.forEach((callback) => callback(currentLanguage));
}

/** While developing: lists in the console what a language does not have yet. */
function checkTranslations() {
  const keysOf = (node, path = '') => Object.entries(node).flatMap(([name, value]) => (
    typeof value === 'string' || typeof value.other === 'string' ? [path + name] : keysOf(value, `${path}${name}.`)));
  const allKeys = new Set(Object.values(TRANSLATIONS).flatMap((texts) => keysOf(texts)));
  for (const language of Object.keys(TRANSLATIONS)) {
    for (const key of allKeys) {
      if (findText(language, key) === undefined) warnText(`"${key}" is missing in "${language}"`);
    }
  }
}
if (['localhost', '127.0.0.1', ''].includes(window.location.hostname)) checkTranslations();
