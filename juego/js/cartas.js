// Todas las cartas del juego. Para balancear, se cambian estos números.
//
// hp: vida · dano: daño por golpe · cadencia: segundos entre golpes · carga: demora del primer golpe
// alcance: casillas (de borde a borde) · vel: casillas por segundo · vision: hasta dónde busca enemigos
// objetivos: 'tierra' | 'ambos' (tierra y aire) | 'edificios' · area: radio del daño en área
// radio y masa: tamaño y peso para empujarse · despliegue: segundos que tarda en entrar a pelear
// alcanceMin: no le puede pegar a lo que está más cerca · embestida: sale al galope si camina sin pelear
// genera: el edificio saca tropas cada tantos segundos · oculta: no es una carta, la crea otra carta

export const RAREZAS = {
  comun: { nombre: 'Común', color: '#9fb4cf' },
  especial: { nombre: 'Especial', color: '#ffa53a' },
  epica: { nombre: 'Épica', color: '#c167ff' },
};

export const CARTAS = {
  escudero: {
    nombre: 'Escudero', costo: 3, rareza: 'comun', tipo: 'tropa', arena: 0,
    desc: 'Guerrero de escudo y espada. Aguanta golpes y pega firme. Ideal para frenar ataques.',
    rol: ['tanqueChico', 'defensa'],
    stats: { hp: 1450, dano: 160, cadencia: 1.2, carga: 0.5, alcance: 0.6, vel: 1.0, vision: 5.5, objetivos: 'tierra', radio: 0.45, masa: 6, despliegue: 1 },
  },
  honderos: {
    nombre: 'Honderos', costo: 3, rareza: 'comun', tipo: 'tropa', arena: 0, cantidad: 2,
    offsets: [[-0.65, 0], [0.65, 0]],
    desc: 'Dos tiradores con honda. Le pegan a lo que vuela y a lo que camina, desde lejos.',
    rol: ['apoyo', 'antiaereo', 'distancia'],
    stats: { hp: 265, dano: 78, cadencia: 1.0, carga: 0.4, alcance: 5.0, vel: 1.0, vision: 5.5, objetivos: 'ambos', radio: 0.35, masa: 3, despliegue: 1, proyectil: { vel: 10, visual: 'piedra' } },
  },
  ratas: {
    nombre: 'Ratas ninja', costo: 2, rareza: 'comun', tipo: 'tropa', arena: 0, cantidad: 3,
    offsets: [[0, -0.45], [-0.5, 0.35], [0.5, 0.35]],
    desc: 'Tres ratas veloces con dagas. Baratas y con mucho daño, pero caen con cualquier daño en área.',
    rol: ['dps', 'enjambre', 'barata'],
    stats: { hp: 190, dano: 105, cadencia: 1.0, carga: 0.3, alcance: 0.5, vel: 2.0, vision: 5.5, objetivos: 'tierra', radio: 0.3, masa: 2, despliegue: 1 },
  },
  gauchos: {
    nombre: 'Gauchos', costo: 5, rareza: 'especial', tipo: 'tropa', arena: 0, cantidad: 3,
    offsets: [[0, -0.55], [-0.6, 0.4], [0.6, 0.4]],
    desc: 'Tres gauchos con facón. Pelean cuerpo a cuerpo y derriten a las tropas grandes.',
    rol: ['dps', 'defensa', 'grupo'],
    stats: { hp: 790, dano: 175, cadencia: 1.3, carga: 0.5, alcance: 0.6, vel: 1.0, vision: 5.5, objetivos: 'tierra', radio: 0.45, masa: 6, despliegue: 1 },
  },
  torreta: {
    nombre: 'Torreta', costo: 3, rareza: 'comun', tipo: 'edificio', arena: 0,
    desc: 'Cañón defensivo. Dura 30 segundos y atrae a las tropas que solo atacan edificios.',
    rol: ['edificio', 'defensa'],
    stats: { hp: 950, dano: 135, cadencia: 0.9, carga: 0.3, alcance: 5.5, objetivos: 'tierra', radio: 0.95, masa: 99, vida: 30, despliegue: 1, proyectil: { vel: 12, visual: 'bala' } },
  },
  abejas: {
    nombre: 'Enjambre de abejas', costo: 3, rareza: 'comun', tipo: 'tropa', arena: 0, cantidad: 6,
    offsets: [[0, -0.6], [-0.55, -0.2], [0.55, -0.2], [-0.35, 0.4], [0.35, 0.4], [0, 0.05]],
    desc: 'Seis abejas que vuelan y pican rápido. Pasan por arriba del río y de las tropas de tierra.',
    rol: ['enjambre', 'antiaereo', 'aereo', 'dps'],
    stats: { hp: 100, dano: 80, cadencia: 1.0, carga: 0.3, alcance: 0.4, vel: 2.0, vision: 5.5, objetivos: 'ambos', aereo: true, radio: 0.25, masa: 1, despliegue: 1 },
  },
  chispas: {
    nombre: 'Lluvia de chispas', costo: 3, rareza: 'comun', tipo: 'hechizo', arena: 0,
    desc: 'Tres oleadas de chispas en un área grande. Limpia enjambres en un segundo.',
    rol: ['hechizo', 'antienjambre'],
    stats: { dano: 112, pulsos: 3, intervalo: 0.33, area: 3.5, demora: 0.45 },
  },
  meteorito: {
    nombre: 'Meteorito', costo: 4, rareza: 'especial', tipo: 'hechizo', arena: 0,
    desc: 'Una roca en llamas que cae del cielo. Mucho daño en área y empuja a las tropas.',
    rol: ['hechizo', 'remate'],
    stats: { dano: 560, area: 2.5, empuje: 1.2, velViaje: 14 },
  },
  carpincho: {
    nombre: 'Jinete de carpincho', costo: 4, rareza: 'especial', tipo: 'tropa', arena: 1,
    desc: 'Rápido y duro. Solo ataca edificios y cruza el río nadando por donde quiera.',
    rol: ['ataque', 'rapido'],
    stats: { hp: 1500, dano: 245, cadencia: 1.5, carga: 0.6, alcance: 0.7, vel: 2.0, vision: 9.5, objetivos: 'edificios', radio: 0.6, masa: 8, despliegue: 1, cruzaRio: true },
  },
  buho: {
    nombre: 'Búho de fuego', costo: 4, rareza: 'especial', tipo: 'tropa', arena: 1,
    desc: 'Vuela y escupe bolas de fuego que queman en área. Gran defensa contra grupos.',
    rol: ['area', 'antiaereo', 'aereo', 'apoyo'],
    stats: { hp: 920, dano: 108, cadencia: 1.6, carga: 0.5, alcance: 3.5, vel: 1.5, vision: 5.5, objetivos: 'ambos', area: 1.1, aereo: true, radio: 0.55, masa: 5, despliegue: 1, proyectil: { vel: 8, visual: 'fuego' } },
  },
  hechicera: {
    nombre: 'Hechicera de hielo', costo: 5, rareza: 'epica', tipo: 'tropa', arena: 2,
    desc: 'Lanza cristales de hielo que dañan en área y ralentizan a todos los que toca.',
    rol: ['area', 'antiaereo', 'apoyo', 'distancia'],
    stats: { hp: 560, dano: 142, cadencia: 1.6, carga: 0.5, alcance: 5.5, vel: 1.0, vision: 5.5, objetivos: 'ambos', area: 1.4, lento: { factor: 0.7, dur: 2.0 }, radio: 0.4, masa: 4, despliegue: 1, proyectil: { vel: 9, visual: 'hielo' } },
  },
  mole: {
    nombre: 'Mole de roca', costo: 6, rareza: 'epica', tipo: 'tropa', arena: 2,
    desc: 'Un gigante de piedra lento y casi indestructible. Solo va a los edificios y al caer revienta en pedazos.',
    rol: ['tanque', 'ataque'],
    stats: { hp: 3750, dano: 200, cadencia: 1.5, carga: 0.6, alcance: 0.75, vel: 0.75, vision: 7, objetivos: 'edificios', radio: 0.85, masa: 20, despliegue: 3, dmgMuerte: { dano: 220, area: 2.2 } },
  },

  // ---------------------------------------------------------------- cartas nuevas (v1.3)
  pomberitos: {
    nombre: 'Pomberitos', costo: 1, rareza: 'comun', tipo: 'tropa', arena: 0, cantidad: 3,
    offsets: [[0, -0.4], [-0.45, 0.3], [0.45, 0.3]],
    desc: 'Tres duendecitos del monte. Por un solo elixir distraen a cualquier grandote y lo pinchan.',
    rol: ['enjambre', 'barata', 'dps'],
    stats: { hp: 75, dano: 70, cadencia: 1.0, carga: 0.3, alcance: 0.5, vel: 1.5, vision: 5.5, objetivos: 'tierra', radio: 0.3, masa: 1.5, despliegue: 1 },
  },
  fardo: {
    nombre: 'Fardo rodante', costo: 2, rareza: 'comun', tipo: 'hechizo', arena: 0,
    desc: 'Un fardo de pasto gigante que rueda hacia adelante, aplasta a las tropas de tierra y las empuja para atrás.',
    rol: ['hechizo', 'antienjambre'],
    stats: { dano: 200, ancho: 3.8, recorrido: 10, velRueda: 7.5, empuje: 0.9, area: 1.9 },
  },
  tatu: {
    nombre: 'Tatú petardero', costo: 3, rareza: 'comun', tipo: 'tropa', arena: 0,
    desc: 'Tira petardos por arriba de todo. Hace daño en área a las tropas de tierra y limpia grupos chicos.',
    rol: ['area', 'apoyo', 'distancia'],
    stats: { hp: 420, dano: 160, cadencia: 1.7, carga: 0.6, alcance: 4.5, vel: 1.0, vision: 5.5, objetivos: 'tierra', area: 1.3, radio: 0.42, masa: 4, despliegue: 1, proyectil: { vel: 7, visual: 'petardo' } },
  },
  condor: {
    nombre: 'Cóndor', costo: 3, rareza: 'comun', tipo: 'tropa', arena: 0,
    desc: 'Planea por arriba del río y pega fuerte con el pico. Ataca a lo que vuela y a lo que camina.',
    rol: ['dps', 'antiaereo', 'aereo'],
    stats: { hp: 600, dano: 170, cadencia: 1.5, carga: 0.4, alcance: 0.9, vel: 1.5, vision: 5.5, objetivos: 'ambos', aereo: true, radio: 0.5, masa: 4, despliegue: 1 },
  },
  yaguarete: {
    nombre: 'Yaguareté', costo: 4, rareza: 'especial', tipo: 'tropa', arena: 1,
    desc: 'El felino más bravo del monte. Rápido y con zarpazos que destrozan a las tropas grandes.',
    rol: ['dps', 'defensa', 'rapido'],
    stats: { hp: 1150, dano: 330, cadencia: 1.6, carga: 0.4, alcance: 0.6, vel: 1.5, vision: 5.5, objetivos: 'tierra', radio: 0.5, masa: 6, despliegue: 1 },
  },
  granadero: {
    nombre: 'Granadero', costo: 5, rareza: 'especial', tipo: 'tropa', arena: 1,
    desc: 'Jinete con lanza. Si camina un trecho sin pelear sale al galope, y su primer golpe hace el doble de daño.',
    rol: ['ataque', 'dps'],
    stats: { hp: 1400, dano: 290, cadencia: 1.5, carga: 0.5, alcance: 1.1, vel: 1.0, vision: 5.5, objetivos: 'tierra', radio: 0.6, masa: 8, despliegue: 1, embestida: { dist: 2.5, vel: 2.0, mult: 2 } },
  },
  hormiguero: {
    nombre: 'Hormiguero', costo: 5, rareza: 'especial', tipo: 'edificio', arena: 1,
    desc: 'Saca dos hormigas guerreras cada 4 segundos mientras dura. Presión que no para.',
    rol: ['edificio', 'presion'],
    stats: { hp: 1100, dano: 0, cadencia: 1, carga: 0, alcance: 0, objetivos: 'tierra', radio: 1.0, masa: 99, vida: 40, despliegue: 1, genera: { carta: 'hormiga', cada: 4, cant: 2 } },
  },
  hormiga: {
    nombre: 'Hormiga guerrera', plural: 'hormigas', costo: 0, rareza: 'comun', tipo: 'tropa', arena: 1, oculta: true,
    desc: 'Sale del hormiguero.', rol: [],
    stats: { hp: 175, dano: 70, cadencia: 1.0, carga: 0.3, alcance: 0.5, vel: 1.5, vision: 5.5, objetivos: 'tierra', radio: 0.3, masa: 2, despliegue: 0.5 },
  },
  relampago: {
    nombre: 'Relámpago', costo: 2, rareza: 'comun', tipo: 'hechizo', arena: 1,
    desc: 'Un rayo al instante: daña y deja aturdido todo lo que toca medio segundo. Corta las cargas y los ataques.',
    rol: ['hechizo', 'antienjambre'],
    stats: { dano: 175, area: 2.3, aturde: 0.5 },
  },
  catapulta: {
    nombre: 'Catapulta', costo: 4, rareza: 'especial', tipo: 'edificio', arena: 2,
    desc: 'Tira rocas enormes desde muy lejos, hasta las torres de enfrente. No le puede pegar a lo que tiene muy cerca.',
    rol: ['edificio', 'asedio'],
    stats: { hp: 900, dano: 190, cadencia: 4.5, carga: 1.0, alcance: 11, alcanceMin: 3, area: 1.4, objetivos: 'tierra', radio: 0.95, masa: 99, vida: 30, despliegue: 1, proyectil: { vel: 6, visual: 'roca', fijo: true } },
  },
  globo: {
    nombre: 'Globo bombardero', costo: 5, rareza: 'epica', tipo: 'tropa', arena: 2,
    desc: 'Flota directo a los edificios y suelta bombas enormes. Cuando lo bajan, cae y explota.',
    rol: ['ataque', 'aereo'],
    stats: { hp: 1250, dano: 540, cadencia: 3.0, carga: 0.8, alcance: 0.3, vel: 1.0, vision: 9.5, objetivos: 'edificios', aereo: true, area: 1.2, radio: 0.6, masa: 6, despliegue: 1, alturaVuelo: 1.6, proyectil: { vel: 5, visual: 'bomba' }, dmgMuerte: { dano: 220, area: 2.0, visual: 'bomba' } },
  },
  mate: {
    nombre: 'Ronda de mate', costo: 2, rareza: 'epica', tipo: 'hechizo', arena: 2,
    desc: 'Un mate cebado para tus tropas y edificios: durante 6 segundos caminan y atacan un 40% más rápido.',
    rol: ['hechizo', 'apoyo'],
    stats: { area: 3.2, dur: 6, factor: 1.4 },
  },
  helada: {
    nombre: 'Helada', costo: 4, rareza: 'epica', tipo: 'hechizo', arena: 2,
    desc: 'Congela todo lo que toca, tropas, edificios y torres, durante 3 segundos.',
    rol: ['hechizo', 'congela'],
    stats: { dano: 90, area: 3.0, congela: 3 },
  },

  // ---------------------------------------------------------------- cartas nuevas (v1.7)
  // mixta: true → mezcla de tropa y hechizo (se tira en cualquier lado, cae pegando o invoca tropas)
  // dondeSea: se puede tirar en cualquier parte de la arena (menos el río y las torres)
  // alAparecer: golpe en área al terminar de desplegarse · factorTorre: cuánto le pega a las torres
  // veneno: daño por segundo durante un rato · aura: apura a las tropas propias de alrededor
  // cura: cura a las tropas propias de alrededor · cadena: el rayo salta a otros enemigos
  // kamikaze: explota contra el primer edificio · furia: con poca vida pega y camina más rápido
  // muerteCrea: al caer salen otras tropas · trampa: explota cuando pasa un enemigo · elixir: da elixir

  // Pampa Verde
  nandu: {
    nombre: 'Ñandú', costo: 2, rareza: 'comun', tipo: 'tropa', arena: 0,
    desc: 'Corre como el viento directo a los edificios. Barato y molesto: si no lo frenás, picotea la torre.',
    rol: ['ataque', 'rapido', 'barata'],
    stats: { hp: 690, dano: 105, cadencia: 1.0, carga: 0.3, alcance: 0.6, vel: 2.0, vision: 9.5, objetivos: 'edificios', radio: 0.45, masa: 4, despliegue: 1 },
  },
  tucan: {
    nombre: 'Tucán', costo: 2, rareza: 'comun', tipo: 'tropa', arena: 0,
    desc: 'Vuela y escupe semillas desde lejos. Barato para cuidar el cielo.',
    rol: ['antiaereo', 'aereo', 'barata', 'apoyo'],
    stats: { hp: 360, dano: 86, cadencia: 1.1, carga: 0.4, alcance: 3.0, vel: 1.5, vision: 5.5, objetivos: 'ambos', aereo: true, radio: 0.4, masa: 3, despliegue: 1, proyectil: { vel: 10, visual: 'semilla' } },
  },
  murcielagos: {
    nombre: 'Murciélagos', costo: 2, rareza: 'comun', tipo: 'tropa', arena: 0, cantidad: 4,
    offsets: [[-0.5, -0.4], [0.5, -0.4], [-0.5, 0.4], [0.5, 0.4]],
    desc: 'Cuatro murciélagos que vuelan rapidísimo y muerden. Caen con un soplido, pero pican fuerte.',
    rol: ['enjambre', 'aereo', 'antiaereo', 'barata', 'dps'],
    stats: { hp: 78, dano: 72, cadencia: 1.0, carga: 0.25, alcance: 0.4, vel: 2.0, vision: 5.5, objetivos: 'ambos', aereo: true, radio: 0.25, masa: 1, despliegue: 1 },
  },
  cerbatanera: {
    nombre: 'Cerbatanera', costo: 3, rareza: 'comun', tipo: 'tropa', arena: 0,
    desc: 'Sopla dardos con puntería de lince, tan lejos como una torre. Frágil si la alcanzan.',
    rol: ['apoyo', 'antiaereo', 'distancia'],
    stats: { hp: 320, dano: 122, cadencia: 1.4, carga: 0.5, alcance: 6.0, vel: 1.0, vision: 6.5, objetivos: 'ambos', radio: 0.38, masa: 3, despliegue: 1, proyectil: { vel: 14, visual: 'dardo' } },
  },
  llama: {
    nombre: 'Llama escupidora', costo: 3, rareza: 'comun', tipo: 'tropa', arena: 0,
    desc: 'Lanuda y aguantadora. Escupe a lo que camina y a lo que vuela. Ideal para tapar el frente.',
    rol: ['apoyo', 'antiaereo', 'tanqueChico'],
    stats: { hp: 900, dano: 100, cadencia: 1.5, carga: 0.5, alcance: 3.5, vel: 1.0, vision: 5.5, objetivos: 'ambos', radio: 0.5, masa: 6, despliegue: 1, proyectil: { vel: 8, visual: 'escupida' } },
  },
  vizcachas: {
    nombre: 'Vizcachas cavadoras', costo: 3, rareza: 'comun', tipo: 'tropa', arena: 0, cantidad: 3, mixta: true, dondeSea: true,
    offsets: [[0, -0.5], [-0.55, 0.35], [0.55, 0.35]],
    desc: 'Mixta: cavan un túnel y salen donde quieras, hasta al lado de la torre rival, tirando tierra a los que están cerca. A las torres les pegan poco.',
    rol: ['dps', 'asedio', 'grupo'],
    stats: { hp: 300, dano: 85, cadencia: 1.0, carga: 0.3, alcance: 0.5, vel: 1.5, vision: 5.5, objetivos: 'tierra', radio: 0.35, masa: 3, despliegue: 1.3, factorTorre: 0.4, alAparecer: { dano: 45, area: 1.1, visual: 'tierra' } },
  },
  yuyos: {
    nombre: 'Yuyos curativos', costo: 2, rareza: 'comun', tipo: 'hechizo', arena: 0,
    desc: 'Un té de yuyos del monte para tus tropas: les devuelve vida al instante.',
    rol: ['hechizo', 'apoyo'],
    stats: { cura: 600, area: 3.2 },
  },
  cepo: {
    nombre: 'Cepo', costo: 2, rareza: 'comun', tipo: 'edificio', arena: 0, mixta: true, dondeSea: true,
    desc: 'Mixta: una trampa que se pone en cualquier lado. Cuando pasa una tropa enemiga de tierra, se cierra, la aturde y lastima a las de alrededor.',
    rol: ['trampa', 'defensa'],
    stats: { hp: 300, dano: 330, cadencia: 1, carga: 0, alcance: 0, objetivos: 'tierra', radio: 0.55, masa: 99, vida: 40, despliegue: 1, trampa: { area: 1.8, aturde: 1.5, dispara: 0.9 } },
  },
  boleador: {
    nombre: 'Boleador', costo: 4, rareza: 'especial', tipo: 'tropa', arena: 0,
    desc: 'Revolea las boleadoras y se las enreda en las patas al enemigo: cada golpe lo deja aturdido un ratito.',
    rol: ['apoyo', 'distancia', 'control'],
    stats: { hp: 620, dano: 108, cadencia: 1.6, carga: 0.5, alcance: 5.0, vel: 1.0, vision: 5.5, objetivos: 'tierra', aturde: 0.4, radio: 0.42, masa: 5, despliegue: 1, proyectil: { vel: 9, visual: 'boleadora' } },
  },
  mangrullo: {
    nombre: 'Mangrullo', costo: 4, rareza: 'especial', tipo: 'edificio', arena: 0,
    desc: 'Torre de vigía con un arquero arriba. Le tira flechas a lo que vuela y a lo que camina durante 35 segundos.',
    rol: ['edificio', 'defensa', 'antiaereo'],
    stats: { hp: 1000, dano: 88, cadencia: 0.9, carga: 0.3, alcance: 6.0, objetivos: 'ambos', radio: 0.9, masa: 99, vida: 35, despliegue: 1, proyectil: { vel: 14, visual: 'flecha' } },
  },

  // Quebrada Roja
  yarara: {
    nombre: 'Yarará', costo: 3, rareza: 'especial', tipo: 'tropa', arena: 1,
    desc: 'Víbora rápida de mordida venenosa: lo que muerde sigue perdiendo vida un rato.',
    rol: ['dps', 'defensa'],
    stats: { hp: 700, dano: 85, cadencia: 1.0, carga: 0.3, alcance: 0.5, vel: 1.5, vision: 5.5, objetivos: 'tierra', radio: 0.4, masa: 4, despliegue: 1, veneno: { dps: 36, dur: 4 } },
  },
  mula: {
    nombre: 'Mula polvorera', costo: 3, rareza: 'especial', tipo: 'tropa', arena: 1,
    desc: 'Una mula cargada de pólvora que trota hasta el primer edificio y explota con todo.',
    rol: ['ataque', 'rapido'],
    stats: { hp: 900, dano: 440, cadencia: 1, carga: 0, alcance: 0.4, vel: 1.5, vision: 9.5, objetivos: 'edificios', radio: 0.5, masa: 6, despliegue: 1, kamikaze: { area: 1.8 } },
  },
  sismo: {
    nombre: 'Sismo', costo: 3, rareza: 'especial', tipo: 'hechizo', arena: 1,
    desc: 'La tierra tiembla tres veces. A las tropas de tierra las lastima un poco; a los edificios los destroza.',
    rol: ['hechizo', 'antiedificio'],
    stats: { dano: 60, pulsos: 3, intervalo: 0.7, demora: 0.3, area: 3.0, objetivos: 'tierra', factorEdificio: 4, factorTorre: 1 },
  },
  poncho: {
    nombre: 'Poncho protector', costo: 2, rareza: 'especial', tipo: 'hechizo', arena: 1,
    desc: 'Abriga a tus tropas con un poncho mágico: les da un escudo que se come los golpes hasta romperse.',
    rol: ['hechizo', 'apoyo'],
    stats: { escudo: 400, area: 3.0 },
  },
  lluviaSapos: {
    nombre: 'Lluvia de sapos', costo: 3, rareza: 'especial', tipo: 'hechizo', arena: 1, mixta: true,
    desc: 'Mixta: caen cuatro sapos del cielo donde quieras. Aplastan al caer y después se quedan peleando. A las torres les pegan poco.',
    rol: ['hechizo', 'antienjambre', 'asedio'],
    stats: { area: 1.8, demora: 0.55, invoca: { carta: 'sapo', cant: 4 } },
  },
  sapo: {
    nombre: 'Sapo', plural: 'sapos', costo: 0, rareza: 'comun', tipo: 'tropa', arena: 1, oculta: true,
    desc: 'Cae en la lluvia de sapos.', rol: [],
    stats: { hp: 170, dano: 58, cadencia: 1.0, carga: 0.3, alcance: 0.5, vel: 1.5, vision: 5.5, objetivos: 'tierra', radio: 0.32, masa: 2, despliegue: 0.35, factorTorre: 0.5, alAparecer: { dano: 50, area: 0.9, visual: 'sapo' } },
  },
  payador: {
    nombre: 'Payador', costo: 4, rareza: 'especial', tipo: 'tropa', arena: 1,
    desc: 'Toca la guitarra y canta: las tropas propias que lo rodean caminan y atacan un 35% más rápido.',
    rol: ['apoyo'],
    stats: { hp: 900, dano: 85, cadencia: 1.2, carga: 0.4, alcance: 0.7, vel: 1.0, vision: 5.5, objetivos: 'tierra', radio: 0.45, masa: 5, despliegue: 1, aura: { factor: 1.35, area: 3.2 } },
  },
  yacare: {
    nombre: 'Yacaré', costo: 4, rareza: 'especial', tipo: 'tropa', arena: 1,
    desc: 'Cruza el río nadando por donde quiere y muerde con fuerza a todo lo que camina.',
    rol: ['dps', 'defensa'],
    stats: { hp: 1300, dano: 255, cadencia: 1.8, carga: 0.5, alcance: 0.6, vel: 1.0, vision: 5.5, objetivos: 'tierra', radio: 0.55, masa: 8, despliegue: 1, cruzaRio: true },
  },
  luzMala: {
    nombre: 'Luz mala', costo: 4, rareza: 'especial', tipo: 'tropa', arena: 1,
    desc: 'Una luz fantasma que flota de noche. Su rayo salta del primer enemigo a dos más que estén cerca.',
    rol: ['area', 'antiaereo', 'aereo', 'apoyo'],
    stats: { hp: 560, dano: 110, cadencia: 1.6, carga: 0.5, alcance: 3.5, vel: 1.5, vision: 5.5, objetivos: 'ambos', aereo: true, radio: 0.45, masa: 4, despliegue: 1, cadena: { n: 2, dist: 2.6 } },
  },
  fogon: {
    nombre: 'Fogón', costo: 4, rareza: 'especial', tipo: 'edificio', arena: 1,
    desc: 'Un fogón criollo que quema todo lo que camina a su alrededor. Dura 35 segundos.',
    rol: ['edificio', 'defensa', 'area'],
    stats: { hp: 1250, dano: 112, cadencia: 1.0, carga: 0.2, alcance: 2.2, objetivos: 'tierra', radio: 0.9, masa: 99, vida: 35, despliegue: 1, quemaAlrededor: true, area: 2.2 },
  },
  jejenes: {
    nombre: 'Nube de jejenes', costo: 4, rareza: 'especial', tipo: 'hechizo', arena: 1,
    desc: 'Una nube de bichitos que pica sin parar durante 6 segundos y frena un poco a los que encierra.',
    rol: ['hechizo', 'antienjambre', 'area'],
    stats: { dano: 38, pulsos: 12, intervalo: 0.5, demora: 0.2, area: 2.8, lento: { factor: 0.85, dur: 0.7 } },
  },

  // Glaciar Austral
  trochita: {
    nombre: 'La Trochita', costo: 5, rareza: 'especial', tipo: 'tropa', arena: 2,
    desc: 'Un tren a vapor que va derecho a los edificios. Cuando lo rompen, se bajan dos fogoneros a pelear.',
    rol: ['ataque'],
    stats: { hp: 1750, dano: 265, cadencia: 2.0, carga: 0.6, alcance: 0.6, vel: 1.5, vision: 9.5, objetivos: 'edificios', radio: 0.75, masa: 14, despliegue: 1, muerteCrea: { carta: 'fogonero', cant: 2 } },
  },
  fogonero: {
    nombre: 'Fogonero', plural: 'fogoneros', costo: 0, rareza: 'comun', tipo: 'tropa', arena: 2, oculta: true,
    desc: 'Se baja de la Trochita.', rol: [],
    stats: { hp: 420, dano: 95, cadencia: 1.1, carga: 0.3, alcance: 0.6, vel: 1.0, vision: 5.5, objetivos: 'tierra', radio: 0.4, masa: 4, despliegue: 0.4 },
  },
  curandera: {
    nombre: 'Curandera', costo: 4, rareza: 'epica', tipo: 'tropa', arena: 2,
    desc: 'Sabe de yuyos y de rezos: cada segundo cura a las tropas propias que tiene alrededor, y les tira hojas a los enemigos.',
    rol: ['apoyo'],
    stats: { hp: 760, dano: 70, cadencia: 1.3, carga: 0.4, alcance: 3.5, vel: 1.0, vision: 5.5, objetivos: 'ambos', radio: 0.42, masa: 4, despliegue: 1, cura: { cant: 72, cada: 1, area: 3.2 }, proyectil: { vel: 9, visual: 'hoja' } },
  },
  gliptodonte: {
    nombre: 'Gliptodonte', costo: 7, rareza: 'epica', tipo: 'tropa', arena: 2,
    desc: 'Un tatú gigante de la prehistoria. Lentísimo y acorazado, revolea la cola como un mazo y aplasta a todos los de alrededor.',
    rol: ['tanque', 'area'],
    stats: { hp: 4150, dano: 215, cadencia: 1.8, carga: 0.7, alcance: 0.9, vel: 0.6, vision: 5.5, objetivos: 'tierra', area: 1.4, radio: 0.95, masa: 24, despliegue: 2 },
  },
  lobizon: {
    nombre: 'Lobizón', costo: 5, rareza: 'epica', tipo: 'tropa', arena: 2,
    desc: 'El séptimo hijo convertido en lobo. Cuando le queda menos de la mitad de vida se enfurece: ataca y corre mucho más rápido.',
    rol: ['dps', 'defensa'],
    stats: { hp: 1650, dano: 195, cadencia: 1.3, carga: 0.4, alcance: 0.6, vel: 1.5, vision: 5.5, objetivos: 'tierra', radio: 0.55, masa: 8, despliegue: 1, furia: { umbral: 0.5, factor: 1.6 } },
  },
  yerbatal: {
    nombre: 'Yerbatal', costo: 6, rareza: 'epica', tipo: 'edificio', arena: 2,
    desc: 'Una plantación de yerba que te da 1 de elixir cada 8,5 segundos mientras dure. Si la cuidás, devuelve 8.',
    rol: ['edificio', 'elixir'],
    stats: { hp: 820, dano: 0, cadencia: 1, carga: 0, alcance: 0, objetivos: 'tierra', radio: 0.95, masa: 99, vida: 70, despliegue: 1, elixir: { cada: 8.5, cant: 1 } },
  },
  zonda: {
    nombre: 'Viento Zonda', costo: 3, rareza: 'epica', tipo: 'hechizo', arena: 2,
    desc: 'Un viento caliente que arremolina a los enemigos hacia el centro durante 2,5 segundos, lastimándolos de a poco.',
    rol: ['hechizo', 'control'],
    stats: { dano: 45, pulsos: 5, intervalo: 0.5, demora: 0.1, area: 3.3, atrae: 2.6, dur: 2.6 },
  },
  granizo: {
    nombre: 'Granizo', costo: 5, rareza: 'epica', tipo: 'hechizo', arena: 2,
    desc: 'Una tormenta de granizo: cuatro golpes en un área grande que además frenan a los que agarra.',
    rol: ['hechizo', 'remate', 'area'],
    stats: { dano: 160, pulsos: 4, intervalo: 0.45, demora: 0.5, area: 3.0, lento: { factor: 0.75, dur: 1.5 } },
  },
  espejismo: {
    nombre: 'Espejismo', costo: 3, rareza: 'epica', tipo: 'hechizo', arena: 2,
    desc: 'Duplica a tus tropas del área con copias de aire caliente: pegan igual, pero se deshacen con un solo golpe.',
    rol: ['hechizo', 'apoyo'],
    stats: { area: 3.6 },
  },
  salamanca: {
    nombre: 'Salamanca', costo: 4, rareza: 'epica', tipo: 'hechizo', arena: 2, mixta: true,
    desc: 'Mixta: abre la cueva encantada donde quieras y de ella salen diez pomberitos en 3 segundos.',
    rol: ['hechizo', 'asedio'],
    stats: { area: 2.6, dur: 3, demora: 0.5, invoca: { carta: 'pomberitos', cant: 10 } },
  },
  pampero: {
    nombre: 'Jinete del Pampero', costo: 5, rareza: 'epica', tipo: 'tropa', arena: 2, mixta: true,
    desc: 'Mixta: llega montado en una ráfaga de viento que lastima y empuja a todos los de alrededor, y después pelea con su facón.',
    rol: ['dps', 'defensa', 'rapido'],
    stats: { hp: 1300, dano: 205, cadencia: 1.2, carga: 0.4, alcance: 0.8, vel: 2.0, vision: 5.5, objetivos: 'tierra', radio: 0.6, masa: 8, despliegue: 1, alAparecer: { dano: 220, area: 2.2, empuje: 1.3, visual: 'viento' } },
  },

  // Cartas pedidas (siempre al final: el online usa el índice)
  fisura: {
    nombre: 'El Fisura', costo: 10, rareza: 'epica', tipo: 'tropa', arena: 0,
    desc: 'Llega a toda velocidad en la moto haciendo willy, se baja con el fierro y grita «¡Muerte a la gorra!»: los que están cerca se quedan duros del susto y se hace de noche hasta que lo bajan.',
    rol: ['tanque', 'dps', 'distancia'],
    stats: { hp: 2000, dano: 150, cadencia: 0.9, carga: 0.25, alcance: 5.0, vel: 1.0, vision: 6.5, objetivos: 'ambos', radio: 0.5, masa: 10, despliegue: 2.2, proyectil: { vel: 20, visual: 'bala' }, grito: { area: 3.5, aturde: 1.5 } },
  },

  // v2.9 · bajan: al terminar de llegar se bajan otras tropas (el patrullero)
  tanque: {
    nombre: 'Tanque', costo: 8, rareza: 'epica', tipo: 'tropa', arena: 0,
    desc: 'Un tanque de guerra lento y blindado. Dispara obuses que revientan en área a todo lo que camina, y al caer explota.',
    rol: ['tanque', 'area', 'distancia'],
    stats: { hp: 3000, dano: 250, cadencia: 2.6, carga: 0.8, alcance: 4.5, vel: 0.6, vision: 6, objetivos: 'tierra', area: 1.3, radio: 0.95, masa: 24, despliegue: 2, proyectil: { vel: 9, visual: 'obus' }, dmgMuerte: { dano: 200, area: 2.0, visual: 'bomba' } },
  },
  helicoptero: {
    nombre: 'Helicóptero', costo: 6, rareza: 'epica', tipo: 'tropa', arena: 0,
    desc: 'Pasa volando por arriba del río y de todo, y barre con la ametralladora a lo que camina y a lo que vuela.',
    rol: ['dps', 'aereo', 'antiaereo', 'apoyo'],
    stats: { hp: 1100, dano: 39, cadencia: 0.3, carga: 0.4, alcance: 4.0, vel: 1.5, vision: 6, objetivos: 'ambos', aereo: true, radio: 0.75, masa: 8, despliegue: 1, alturaVuelo: 1.9, proyectil: { vel: 24, visual: 'metralla' } },
  },
  patrullero: {
    nombre: 'Patrullero', costo: 6, rareza: 'especial', tipo: 'tropa', arena: 0,
    desc: 'Llega con la sirena prendida, clava los frenos y se bajan dos milicos con escopeta. Después el auto sigue derecho a los edificios.',
    rol: ['ataque', 'grupo'],
    stats: { hp: 950, dano: 130, cadencia: 1.4, carga: 0.5, alcance: 0.6, vel: 1.5, vision: 9.5, objetivos: 'edificios', radio: 0.75, masa: 14, despliegue: 1.6, bajan: { carta: 'milico', cant: 2 } },
  },
  milico: {
    nombre: 'Milico', plural: 'milicos', costo: 0, rareza: 'comun', tipo: 'tropa', arena: 0, oculta: true,
    desc: 'Se baja del patrullero.', rol: [],
    stats: { hp: 400, dano: 82, cadencia: 1.1, carga: 0.4, alcance: 4.5, vel: 1.0, vision: 5.5, objetivos: 'ambos', radio: 0.42, masa: 5, despliegue: 0.4, proyectil: { vel: 22, visual: 'metralla' } },
  },
  motochorros: {
    nombre: 'Motochorros', costo: 4, rareza: 'especial', tipo: 'tropa', arena: 0, cantidad: 2,
    offsets: [[-0.65, 0], [0.65, 0]],
    desc: 'Cuatro pibes en dos motos, de a dos por moto. Llegan rapidísimo y el de atrás revolea piedras a lo que camina y a lo que vuela.',
    rol: ['dps', 'rapido', 'antiaereo', 'apoyo'],
    stats: { hp: 450, dano: 78, cadencia: 1.0, carga: 0.3, alcance: 3.5, vel: 2.0, vision: 6, objetivos: 'ambos', radio: 0.55, masa: 6, despliegue: 1, proyectil: { vel: 10, visual: 'piedra' } },
  },

  // ---------------------------------------------------------------- modo Zombis (v3.0)
  // zombi: true → solo se juegan en el modo Zombis (no salen en cofres, tienda ni colección)
  caminantes: {
    nombre: 'Caminantes', plural: 'caminantes', costo: 3, rareza: 'comun', tipo: 'tropa', arena: 0, zombi: true, cantidad: 3,
    offsets: [[0, -0.55], [-0.6, 0.4], [0.6, 0.4]],
    desc: 'Tres zombis lentos que no se cansan nunca. Aguantan bastante y arañan a todo lo que camina.',
    rol: ['grupo', 'defensa', 'tanqueChico'],
    stats: { hp: 600, dano: 112, cadencia: 1.3, carga: 0.5, alcance: 0.6, vel: 0.8, vision: 5.5, objetivos: 'tierra', radio: 0.42, masa: 5, despliegue: 1 },
  },
  corredor: {
    nombre: 'Zombi corredor', costo: 2, rareza: 'comun', tipo: 'tropa', arena: 0, zombi: true,
    desc: 'Un zombi fresquito que todavía corre. Barato y rápido para cortar ataques.',
    rol: ['dps', 'rapido', 'barata', 'defensa'],
    stats: { hp: 616, dano: 132, cadencia: 1.0, carga: 0.3, alcance: 0.5, vel: 2.0, vision: 5.5, objetivos: 'tierra', radio: 0.4, masa: 4, despliegue: 1 },
  },
  perrosZ: {
    nombre: 'Perros zombi', costo: 3, rareza: 'comun', tipo: 'tropa', arena: 0, zombi: true, cantidad: 3,
    offsets: [[0, -0.45], [-0.5, 0.35], [0.5, 0.35]],
    desc: 'Tres perros podridos que muerden rapidísimo. Le arrancan la vida a los grandotes.',
    rol: ['enjambre', 'dps', 'rapido'],
    stats: { hp: 275, dano: 110, cadencia: 1.0, carga: 0.3, alcance: 0.5, vel: 2.0, vision: 5.5, objetivos: 'tierra', radio: 0.35, masa: 2.5, despliegue: 1 },
  },
  cuervosZ: {
    nombre: 'Cuervos zombi', costo: 2, rareza: 'comun', tipo: 'tropa', arena: 0, zombi: true, cantidad: 4,
    offsets: [[-0.5, -0.4], [0.5, -0.4], [-0.5, 0.4], [0.5, 0.4]],
    desc: 'Cuatro cuervos sin plumas que vuelan y picotean. Para cuidar el cielo por poco.',
    rol: ['enjambre', 'aereo', 'antiaereo', 'barata', 'dps'],
    stats: { hp: 94, dano: 77, cadencia: 1.0, carga: 0.25, alcance: 0.4, vel: 2.0, vision: 5.5, objetivos: 'ambos', aereo: true, radio: 0.25, masa: 1, despliegue: 1 },
  },
  escupidor: {
    nombre: 'Escupidor', costo: 3, rareza: 'comun', tipo: 'tropa', arena: 0, zombi: true,
    desc: 'Escupe ácido desde lejos a lo que camina y a lo que vuela. Lo que toca sigue perdiendo vida un rato.',
    rol: ['apoyo', 'antiaereo', 'distancia'],
    stats: { hp: 418, dano: 97, cadencia: 1.3, carga: 0.4, alcance: 5.0, vel: 1.0, vision: 5.5, objetivos: 'ambos', radio: 0.4, masa: 3, despliegue: 1, veneno: { dps: 22, dur: 3 }, proyectil: { vel: 9, visual: 'acido' } },
  },
  hinchado: {
    nombre: 'Hinchado', costo: 4, rareza: 'especial', tipo: 'tropa', arena: 0, zombi: true,
    desc: 'Un zombi lleno de gases. Aguanta mucho y, cuando lo revientan, salpica ácido a todos los de alrededor.',
    rol: ['tanqueChico', 'area', 'defensa'],
    stats: { hp: 1650, dano: 99, cadencia: 1.5, carga: 0.5, alcance: 0.6, vel: 0.75, vision: 5.5, objetivos: 'tierra', radio: 0.6, masa: 10, despliegue: 1, dmgMuerte: { dano: 396, area: 2.5, visual: 'toxico' } },
  },
  blindado: {
    nombre: 'Zombi obrero', costo: 3, rareza: 'comun', tipo: 'tropa', arena: 0, zombi: true,
    desc: 'Murió en la obra con el casco puesto. Duro como una pared y pega con la pala.',
    rol: ['tanqueChico', 'defensa'],
    stats: { hp: 1650, dano: 160, cadencia: 1.3, carga: 0.5, alcance: 0.6, vel: 1.0, vision: 5.5, objetivos: 'tierra', radio: 0.45, masa: 6, despliegue: 1 },
  },
  gigante: {
    nombre: 'Gigante podrido', costo: 7, rareza: 'epica', tipo: 'tropa', arena: 0, zombi: true,
    desc: 'Un zombi enorme que solo va a los edificios. Cuando cae, se levantan dos caminantes de adentro.',
    rol: ['tanque', 'ataque'],
    stats: { hp: 4550, dano: 242, cadencia: 1.6, carga: 0.7, alcance: 0.8, vel: 0.6, vision: 7, objetivos: 'edificios', radio: 0.95, masa: 24, despliegue: 3, muerteCrea: { carta: 'caminantes', cant: 2 } },
  },
  lapida: {
    nombre: 'Cementerio', costo: 5, rareza: 'especial', tipo: 'edificio', arena: 0, zombi: true,
    desc: 'Una tumba que no para de abrirse: cada 4 segundos sale un caminante mientras dure.',
    rol: ['edificio', 'presion'],
    stats: { hp: 1200, dano: 0, cadencia: 1, carga: 0, alcance: 0, objetivos: 'tierra', radio: 0.95, masa: 99, vida: 40, despliegue: 1, genera: { carta: 'caminantes', cada: 4.2, cant: 1 } },
  },
  nigromante: {
    nombre: 'Nigromante', costo: 5, rareza: 'epica', tipo: 'tropa', arena: 0, zombi: true,
    desc: 'El brujo que levanta a los muertos. Tira calaveras de fuego verde que revientan en área, al aire y a la tierra.',
    rol: ['area', 'antiaereo', 'apoyo', 'distancia'],
    stats: { hp: 660, dano: 152, cadencia: 1.6, carga: 0.5, alcance: 5.0, vel: 1.0, vision: 5.5, objetivos: 'ambos', area: 1.3, radio: 0.42, masa: 4, despliegue: 1, proyectil: { vel: 8, visual: 'calavera' } },
  },
  enterrados: {
    nombre: 'Desenterrados', plural: 'desenterrados', costo: 3, rareza: 'comun', tipo: 'tropa', arena: 0, zombi: true, cantidad: 2, mixta: true, dondeSea: true,
    offsets: [[-0.5, 0], [0.5, 0]],
    desc: 'Mixta: dos zombis salen de abajo de la tierra donde quieras, hasta al lado de la torre rival, tirando barro a los de alrededor. A las torres les pegan poco.',
    rol: ['dps', 'asedio', 'grupo'],
    stats: { hp: 500, dano: 120, cadencia: 1.1, carga: 0.3, alcance: 0.5, vel: 1.0, vision: 5.5, objetivos: 'tierra', radio: 0.4, masa: 4, despliegue: 1.3, factorTorre: 0.4, alAparecer: { dano: 66, area: 1.2, visual: 'tierra' } },
  },
  jinete: {
    nombre: 'Jinete sin cabeza', costo: 4, rareza: 'especial', tipo: 'tropa', arena: 0, zombi: true,
    desc: 'Galopa en un caballo muerto directo a los edificios. Rápido y duro de bajar.',
    rol: ['ataque', 'rapido'],
    stats: { hp: 1595, dano: 264, cadencia: 1.5, carga: 0.6, alcance: 0.7, vel: 2.0, vision: 9.5, objetivos: 'edificios', radio: 0.6, masa: 8, despliegue: 1 },
  },
  vampiro: {
    nombre: 'Vampiro', costo: 4, rareza: 'especial', tipo: 'tropa', arena: 0, zombi: true,
    desc: 'Vuela con su capa y muerde fuerte a lo que camina y a lo que vuela.',
    rol: ['dps', 'aereo', 'antiaereo'],
    stats: { hp: 860, dano: 200, cadencia: 1.3, carga: 0.4, alcance: 0.7, vel: 1.5, vision: 5.5, objetivos: 'ambos', aereo: true, radio: 0.5, masa: 5, despliegue: 1 },
  },
  llorona: {
    nombre: 'La Llorona', costo: 4, rareza: 'especial', tipo: 'tropa', arena: 0, zombi: true,
    desc: 'Llega flotando y pega un grito que deja duros del miedo a los de alrededor. Después tira lágrimas heladas.',
    rol: ['control', 'apoyo', 'antiaereo'],
    stats: { hp: 900, dano: 90, cadencia: 1.2, carga: 0.4, alcance: 3.5, vel: 1.0, vision: 5.5, objetivos: 'ambos', radio: 0.42, masa: 4, despliegue: 1.4, proyectil: { vel: 9, visual: 'lagrima' }, grito: { area: 3.2, aturde: 2.0 } },
  },
  abominacion: {
    nombre: 'Abominación', costo: 6, rareza: 'epica', tipo: 'tropa', arena: 0, zombi: true,
    desc: 'Pedazos de muchos zombis cosidos juntos. Revolea los brazos y aplasta a todos los de alrededor; con poca vida se enfurece.',
    rol: ['tanque', 'area'],
    stats: { hp: 3100, dano: 235, cadencia: 1.8, carga: 0.7, alcance: 0.9, vel: 0.75, vision: 5.5, objetivos: 'tierra', area: 1.5, radio: 0.9, masa: 22, despliegue: 2, furia: { umbral: 0.4, factor: 1.4 } },
  },

  // ---------------------------------------------------------------- v3.3
  // suelta: mientras anda se le bajan tropas · ataja: devuelve los tiros · junta: gana elixir con los enemigos que caen cerca
  // crece: empieza en miniatura y se agranda con el tiempo · aullido: grita cada tantos segundos · casa: edificio del que sale
  bondi: {
    nombre: 'El Bondi', costo: 6, rareza: 'especial', tipo: 'tropa', arena: 0,
    desc: 'Un colectivo repleto que va derecho a los edificios. Mientras anda se le van bajando hinchas: hasta cinco.',
    rol: ['ataque', 'grupo'],
    stats: { hp: 1900, dano: 190, cadencia: 1.6, carga: 0.5, alcance: 0.6, vel: 1.0, vision: 9.5, objetivos: 'edificios', radio: 0.85, masa: 18, despliegue: 1, suelta: { carta: 'hincha', cada: 2.8, max: 5 } },
  },
  hincha: {
    nombre: 'Hincha', plural: 'hinchas', costo: 0, rareza: 'comun', tipo: 'tropa', arena: 0, oculta: true,
    desc: 'Se baja del Bondi.', rol: [],
    stats: { hp: 270, dano: 82, cadencia: 1.0, carga: 0.3, alcance: 0.6, vel: 1.4, vision: 5.5, objetivos: 'tierra', radio: 0.35, masa: 3, despliegue: 0.4 },
  },
  abuela: {
    nombre: 'La Abuela', costo: 4, rareza: 'epica', tipo: 'tropa', arena: 0,
    desc: 'Revolea la chancleta con una puntería que asusta: cada chancletazo deja duro al que lo recibe, vuele o camine.',
    rol: ['control', 'apoyo', 'antiaereo', 'distancia'],
    stats: { hp: 600, dano: 97, cadencia: 1.7, carga: 0.4, alcance: 4.5, vel: 0.9, vision: 5.5, objetivos: 'ambos', radio: 0.42, masa: 4, despliegue: 1, aturde: 0.4, proyectil: { vel: 11, visual: 'chancleta' } },
  },
  parrillero: {
    nombre: 'El Parrillero', costo: 4, rareza: 'especial', tipo: 'tropa', arena: 0,
    desc: 'Tira brasas de la parrilla que revientan en área y siguen quemando un rato a todo lo que camina.',
    rol: ['area', 'apoyo', 'distancia', 'defensa'],
    stats: { hp: 820, dano: 105, cadencia: 1.6, carga: 0.5, alcance: 4.0, vel: 1.0, vision: 5.5, objetivos: 'tierra', area: 1.3, radio: 0.45, masa: 5, despliegue: 1, veneno: { dps: 34, dur: 3 }, proyectil: { vel: 8, visual: 'brasa' } },
  },
  arquero: {
    nombre: 'El Arquero', costo: 4, rareza: 'epica', tipo: 'tropa', arena: 0,
    desc: 'Ataja los tiros que le mandan y se los devuelve al que disparó, hasta a las torres. Necesita un ratito entre atajada y atajada.',
    rol: ['tanqueChico', 'defensa'],
    stats: { hp: 1220, dano: 142, cadencia: 1.2, carga: 0.4, alcance: 0.6, vel: 1.2, vision: 5.5, objetivos: 'tierra', radio: 0.45, masa: 7, despliegue: 1, ataja: { cada: 1.8 } },
  },
  chatarrero: {
    nombre: 'El Chatarrero', costo: 4, rareza: 'especial', tipo: 'tropa', arena: 0,
    desc: 'Pasa con el carro y el caballo revoleando fierros viejos. Cada enemigo que cae cerca lo junta: te da elixir y se arregla un poco.',
    rol: ['dps', 'apoyo', 'distancia', 'antiaereo'],
    stats: { hp: 900, dano: 94, cadencia: 1.2, carga: 0.4, alcance: 3.5, vel: 1.2, vision: 5.5, objetivos: 'ambos', radio: 0.7, masa: 9, despliegue: 1, junta: { area: 4.5, parte: 0.2, cura: 60 }, proyectil: { vel: 10, visual: 'chatarra' } },
  },
  pombero: {
    nombre: 'El Pombero', costo: 5, rareza: 'epica', tipo: 'tropa', arena: 0, negra: true,
    desc: 'Una cosa negra, chiquita y toda torcida que sale de su cueva y trae la noche. Pega unos alaridos horribles cada 5 segundos y no para de crecer. De chiquito lo mata cualquiera; si lo dejás vivir, se hace un monstruo.',
    rol: ['dps', 'presion'],
    stats: { hp: 330, dano: 80, cadencia: 1.0, carga: 0.3, alcance: 0.6, vel: 1.1, vision: 5.5, objetivos: 'tierra', radio: 0.4, masa: 4, despliegue: 1.6, casa: 'cuevaPombero', crece: { dur: 30, hp: 8, dano: 3.7, tam0: 0.62, tam1: 2.3 }, aullido: { cada: 5 } },
  },
  cuevaPombero: {
    nombre: 'Cueva del Pombero', plural: 'cuevas', costo: 0, rareza: 'epica', tipo: 'edificio', arena: 0, oculta: true, negra: true,
    desc: 'La casa del Pombero.', rol: [],
    stats: { hp: 260, dano: 0, cadencia: 1, carga: 0, alcance: 0, objetivos: 'tierra', radio: 0.8, masa: 99, vida: 14, despliegue: 0.4 },
  },
};

// TODAS: también las que crea otra carta (para el motor y la red). IDS: las que se pueden tener y jugar.
export const TODAS = Object.keys(CARTAS);
export const IDS = TODAS.filter((id) => !CARTAS[id].oculta && !CARTAS[id].zombi);
// Los zombis del modo Zombis (el mazo zombi se arma con 8 de estas)
export const ZOMBIS = TODAS.filter((id) => CARTAS[id].zombi);
export const MAZO_ZOMBI = ['caminantes', 'corredor', 'perrosZ', 'cuervosZ', 'escupidor', 'blindado', 'jinete', 'nigromante'];
export const MAX_NIVEL = 9;

// Cada nivel suma 10% de vida y daño
export function multNivel(nivel) {
  return Math.pow(1.1, Math.max(0, (nivel || 1) - 1));
}

export function statsCarta(id, nivel = 1) {
  const c = CARTAS[id];
  const s = { ...c.stats };
  const m = multNivel(nivel);
  if (s.hp) s.hp = Math.round(s.hp * m);
  if (s.dano) s.dano = Math.round(s.dano * m);
  if (s.dmgMuerte) s.dmgMuerte = { ...s.dmgMuerte, dano: Math.round(s.dmgMuerte.dano * m) };
  if (s.alAparecer) s.alAparecer = { ...s.alAparecer, dano: Math.round(s.alAparecer.dano * m) };
  if (s.veneno) s.veneno = { ...s.veneno, dps: Math.round(s.veneno.dps * m) };
  if (s.cura && typeof s.cura === 'object') s.cura = { ...s.cura, cant: Math.round(s.cura.cant * m) };
  else if (s.cura) s.cura = Math.round(s.cura * m);
  if (s.escudo) s.escudo = Math.round(s.escudo * m);
  return s;
}

export function puedeAereo(id) {
  const c = CARTAS[id];
  if (c.tipo === 'hechizo') return !!(c.stats.dano && c.stats.objetivos !== 'tierra');
  return c.stats.objetivos === 'ambos';
}

export const TEXTO_OBJETIVOS = { tierra: 'Tierra', ambos: 'Aire y tierra', edificios: 'Edificios' };

export function textoVel(v) {
  if (!v) return '—';
  if (v <= 0.8) return 'Lenta';
  if (v <= 1.1) return 'Media';
  if (v <= 1.6) return 'Rápida';
  return 'Muy rápida';
}
