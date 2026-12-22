export type IdJuego = 'adivina' | 'grid' | 'escena' | 'fruta' | 'recompensas' | 'cronologia' | 'pasapalabra' | 'conexiones' | 'bingo' | 'quien' | 'torres' | 'impostor' | 'quiensoy'

export type Juego = {
  id: IdJuego
  ruta: string
  nombre: string
  descripcion: string
  /** Color propio del juego (icono y detalles). */
  color: string
  listo: boolean
  diario: boolean
  /** Pasos de «Cómo se juega». */
  reglas: string[]
  pistas?: string
  /** Qué mide el valor del resultado diario (para las estadísticas). */
  valor?: string
  /** Se juega con otras personas (sección propia en la portada). */
  multijugador?: string
  /** Ocupa dos columnas en la portada. */
  ancho?: boolean
}

export const JUEGOS: Juego[] = [
  {
    id: 'adivina', valor: 'Intentos', ruta: '/adivina', nombre: 'Adivina el personaje', color: '#f5b83d', listo: true, diario: true, ancho: true,
    descripcion: 'Descubre al personaje oculto comparando sus datos con los tuyos.',
    reglas: [
      'Escribe el nombre de cualquier personaje y elígelo de la lista.',
      'Cada dato se colorea: verde si coincide con el personaje oculto, amarillo si coincide en parte (por ejemplo, comparte una de sus afiliaciones) y rojo si no.',
      'En debut, altura y recompensa, la flecha indica si el personaje oculto tiene más (▲) o menos (▼).',
      'No hay límite de intentos: gana quien lo encuentre con menos.',
    ],
    pistas: 'A los 4, 7 y 10 intentos se desbloquean pistas: un dato que no sale en la tabla, la inicial de su nombre y su retrato difuminado.',
  },
  {
    id: 'grid', valor: 'Casillas acertadas', ruta: '/grid', nombre: 'Grid', color: '#4fb8d9', listo: true, diario: true,
    descripcion: 'Un tablero 3×3 donde cada casilla cruza dos condiciones.',
    reglas: [
      'Cada casilla pide un personaje que cumpla la condición de su fila y la de su columna a la vez.',
      'Pulsa una casilla y escribe el personaje. Cada personaje solo se puede usar una vez.',
      'Tienes 12 intentos para las 9 casillas: cada fallo gasta uno.',
      'Todas las casillas tienen al menos tres respuestas válidas.',
    ],
    pistas: 'Tienes 3 pistas por tablero: al abrir una casilla, te enseñan la inicial y el arco de debut de una respuesta válida.',
  },
  {
    id: 'conexiones', valor: 'Fallos', ruta: '/conexiones', nombre: 'Conexiones', color: '#8a5bd6', listo: true, diario: true,
    descripcion: 'Dieciséis personajes, cuatro grupos con algo en común.',
    reglas: [
      'Selecciona cuatro personajes que creas que comparten algo y pulsa Enviar.',
      'Si aciertas, el grupo se revela con su conexión. Si te falta uno, te avisamos.',
      'Cada personaje pertenece a un solo grupo. Puedes fallar cuatro veces.',
    ],
    pistas: 'Dos pistas por partida: cada una revela qué tiene en común uno de los grupos que te faltan.',
  },
  {
    id: 'bingo', valor: 'Casillas completadas', ruta: '/bingo', nombre: 'Bingo', color: '#2c9f68', listo: true, diario: true,
    descripcion: 'Coloca a cada personaje que sale en una casilla que cumpla.',
    reglas: [
      'Van saliendo personajes de un mazo de 40, de uno en uno.',
      'Coloca cada uno en una casilla del cartón cuya condición cumpla, o pásalo.',
      'Si lo colocas donde no cumple, lo pierdes.',
      'Completa las 16 casillas antes de que se acabe el mazo.',
    ],
    pistas: 'Tres pistas por cartón: iluminan las casillas donde encaja el personaje que ha salido.',
  },
  {
    id: 'fruta', valor: 'Aciertos', ruta: '/fruta', nombre: 'Adivina la fruta', color: '#e0343f', listo: true, diario: true,
    descripcion: 'De la fruta del diablo a su usuario, y al revés.',
    reglas: [
      'Son cinco preguntas. En unas te damos una fruta y escribes quién la comió; en otras, al revés.',
      'Tienes tres intentos por pregunta.',
      'Si una fruta ha tenido varios usuarios, vale cualquiera.',
    ],
    pistas: 'Cada fallo te da una pista: primero el arco o el tipo, después las primeras letras de la respuesta.',
  },
  {
    id: 'escena', valor: 'Aciertos', ruta: '/escena', nombre: 'Recuerda esta escena', color: '#7fb3ff', listo: true, diario: true,
    descripcion: 'Una escena a la que le faltan personajes: ¿quiénes eran?',
    reglas: [
      'Te enseñamos una escena del anime en la que se han borrado uno o varios personajes.',
      'Escribe quiénes faltan, de uno en uno.',
      'Puedes fallar tres veces. Al terminar verás la escena completa.',
    ],
    pistas: 'Al primer fallo aparece la frase de la escena; al segundo, la inicial de uno de los que faltan.',
  },  {
    id: 'pasapalabra', valor: 'Aciertos', ruta: '/pasapalabra', nombre: 'Pasapalabra', color: '#2f5bd3', listo: true, diario: true, ancho: true,
    descripcion: 'Un rosco de la A a la Z con personajes de One Piece.',
    reglas: [
      'Cada letra tiene una definición: la respuesta empieza por esa letra (o la contiene, si así se indica).',
      'Escribe la respuesta y pulsa Responder. Con un personaje vale su nombre completo o uno de sus nombres.',
      'Si no la sabes, di Pasapalabra: volverás a ella en la siguiente vuelta.',
      'Tienes 5 minutos para completar el rosco.',
    ],
    pistas: 'Tres pistas por rosco: muestran las dos primeras letras de la respuesta y su longitud.',
  },  {
    id: 'recompensas', ruta: '/recompensas', nombre: 'Mayor o menor', color: '#f08a4b', listo: true, diario: false, ancho: true,
    descripcion: 'Dos carteles de Se Busca: ¿cuál vale más?',
    reglas: [
      'Ves la recompensa del primer personaje. Decide si la del segundo es mayor o menor.',
      'Si aciertas, el segundo pasa a ser el primero y sale otro cartel.',
      'Un fallo termina la racha. Se guarda tu récord.',
    ],
    pistas: 'Un comodín por racha: te dice a qué afiliación pertenece el personaje del segundo cartel y en qué arco debutó.',
  },
  {
    id: 'cronologia', valor: 'Intentos', ruta: '/cronologia', nombre: 'Cronología', color: '#5fc9a8', listo: true, diario: true,
    descripcion: 'Ordena a seis personajes por su primera aparición.',
    reglas: [
      'Ordena a los seis personajes del que apareció antes en el manga al que apareció después.',
      'Arrastra cada fila desde ⠿ (también en el móvil) o usa las flechas para moverla.',
      'Pulsa Comprobar: las filas bien colocadas se ponen en verde. Repite hasta acertar.',
    ],
    pistas: 'Tras el primer fallo puedes ver el arco de debut de cada personaje.',
  },




  {
    id: 'quien', ruta: '/quien', nombre: 'Quién es quién', color: '#ff7aa8', listo: true, diario: false, multijugador: '2 jugadores',
    descripcion: 'Veinte personajes en la mesa: adivina cuál ha elegido tu rival.',
    reglas: [
      'Uno crea la partida y dicta el código; el otro lo escribe en su móvil. Los dos veréis los mismos 20 personajes.',
      'Cada uno elige en secreto su personaje.',
      'Por turnos, haced preguntas de sí o no en voz alta (o por llamada). Pulsa un personaje para tumbarlo.',
      'Gana quien adivine primero el personaje del otro.',
    ],
    pistas: 'Elige la pregunta que te han hecho en «Responder» y verás la respuesta correcta para tu personaje. Al apuntar la respuesta del rival en «Preguntar», se tumban solos los que no encajan.',
  },
  {
    id: 'torres', ruta: '/torres', nombre: 'Torres', color: '#c9a36b', listo: true, diario: false, multijugador: '2 o más jugadores',
    descripcion: 'Cada torre tiene una temática secreta: descubre la del rival.',
    reglas: [
      'Cada jugador elige en su móvil una temática secreta para su torre: normal («Haki del Conquistador»), difícil («Ha tenido una meito») o propia («Es rubio»).',
      'Por turnos, dile un personaje a tu rival. Él lo escribe en «Mi torre» y la app le dice si entra o no (con una temática propia, lo decide él): te lo tiene que decir.',
      'Apunta en «Torre del rival» lo que te diga. Los que entran van subiendo su torre.',
      'Gana quien adivine primero la temática del otro.',
    ],
    pistas: 'En «Torre del rival» puedes ver qué temáticas encajan con lo que has apuntado.',
  },
  {
    id: 'impostor', ruta: '/impostor', nombre: 'El impostor', color: '#9aa4c8', listo: true, diario: false, multijugador: '3 a 12 jugadores',
    descripcion: 'Todos tienen el mismo personaje menos el impostor. ¿Quién es?',
    reglas: [
      'Cada uno en su móvil: uno crea la sala y los demás entran con el código (o el enlace) escribiendo su nombre. Cuando estéis todos, el anfitrión empieza.',
      'Con un solo móvil: escribid los nombres y pasadlo para que cada uno mire su carta en secreto.',
      'El impostor recibe una pista o un personaje parecido, según elijáis.',
      'Por turnos, cada uno dice una palabra o frase sobre su personaje, sin decir el nombre.',
      'Votad a quién expulsar (en línea, cada uno desde su móvil). El juego dice si era el impostor. Si no lo era, otra ronda con los que quedan.',
      'Ganáis si expulsáis a todos los impostores. Ganan ellos si quedan tantos impostores como inocentes.',
    ],
  },
  {
    id: 'quiensoy', ruta: '/quien-soy', nombre: '¿Quién soy?', color: '#2dd4bf', listo: true, diario: false, multijugador: '2 a 12 jugadores',
    descripcion: 'Todos ven tu personaje menos tú. Pregunta hasta adivinar quién eres.',
    reglas: [
      'A cada jugador le toca un personaje al azar de la dificultad elegida.',
      'Cada uno en su móvil: uno crea la sala y los demás entran con el código. En tu móvil ves los personajes de los demás, pero el tuyo sale tapado.',
      'Por turnos, haz una pregunta de sí o no sobre tu personaje («¿Soy un pirata?», «¿Tengo fruta del diablo?») y los demás responden. Luego pasa el turno.',
      'En tu turno también puedes intentar adivinarlo escribiendo el nombre. Si fallas, pierdes el turno.',
      'Gana quien acierte antes. Con un solo móvil: por turnos, cada uno se lo pone en la frente y gana quien tarde menos.',
    ],
  },
]

export const juego = (id: IdJuego) => JUEGOS.find((j) => j.id === id)!
