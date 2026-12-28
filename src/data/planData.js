/**
 * Datos doctrinales del Plan de Salvación según las enseñanzas oficiales de
 * La Iglesia de Jesucristo de los Santos de los Últimos Días:
 * - Predicad Mi Evangelio (2023), Capítulo 3, Lección 2: "El plan de salvación del Padre Celestial"
 * - Principios del Evangelio, Capítulos 2, 3, 4, 5, 6, 12, 41, 44, 45, 46, 47
 */

export const STATIONS = [
  {
    id: 'premortal',
    order: 1,
    title: 'Vida Preterrenal',
    subtitle: 'Nuestro hogar celestial y el Concilio en los Cielos',
    category: 'Origen Eterno',
    color: '#ffd97d',
    pos: [-56, 8, 0],
    camPos: [-56, 14, 18],
    lookAt: [-56, 8, 0],
    labelSide: 'top',
    radius: 3.4,
    narration:
      'Vida Preterrenal. Antes de nacer en la tierra vivíamos como espíritus en la presencia de nuestro Padre Celestial. En el Concilio en los Cielos aceptamos Su plan de felicidad y Jesucristo fue escogido como nuestro Salvador.',
    summary:
      'Antes de nacer en la tierra vivíamos como hijos e hijas espirituales en la presencia de nuestro Padre Celestial. En el Concilio en los Cielos, Dios presentó Su plan de felicidad para que obtuviéramos un cuerpo físico, fuéramos probados y llegáramos a ser como Él. Jesucristo (Jehová) fue escogido como nuestro Salvador para cumplir la voluntad del Padre y preservar nuestro albedrío.',
    keyPoints: [
      'Somos hijos espirituales literales de un Padre Celestial amoroso.',
      'El propósito de Dios: «Llevar a cabo la inmortalidad y la vida eterna del hombre» (Moisés 1:39).',
      'Jesucristo se ofreció como Salvador respetando nuestra libertad de elegir.',
      'Aceptamos el plan con gozo y nos preparamos para venir a la tierra.'
    ],
    scriptures: [
      {
        ref: 'Moisés 1:39',
        text: '«Porque, he aquí, esta es mi obra y mi gloria: llevar a cabo la inmortalidad y la vida eterna del hombre».'
      },
      {
        ref: 'Abraham 3:24–25',
        text: '«Y con esto los probaremos, para ver si harán todas las cosas que el Señor su Dios les mandare».'
      }
    ],
    sources: [
      'Predicad Mi Evangelio (2023), Cap. 3, Lección 2: La vida preterrenal',
      'Principios del Evangelio, Cap. 2 (Nuestra familia celestial) y Cap. 3 (Jesucristo, nuestro Líder escogido)'
    ]
  },
  {
    id: 'rebellion',
    order: 1.5,
    title: 'La Rebelión de Lucifer',
    subtitle: 'La guerra en los cielos y el rechazo del albedrío',
    category: 'Desvío del Plan',
    color: '#9e3a3a',
    pos: [-56, -11, 3],
    camPos: [-52, -7, 17],
    lookAt: [-56, -11, 3],
    labelSide: 'bottom',
    radius: 2.0,
    narration:
      'En los cielos, Lucifer se rebeló contra el plan del Padre, queriendo destruir el albedrío del hombre y exigir la gloria para sí mismo. Una tercera parte de las huestes lo siguió y fueron expulsados, perdiendo el privilegio de obtener un cuerpo físico.',
    summary:
      'Lucifer se rebeló contra el plan del Padre Celestial, pretendiendo destruir el albedrío del hombre y exigir la gloria de Dios para sí mismo. Una tercera parte de las huestes del cielo lo siguió y fueron expulsados, perdiendo para siempre el privilegio de obtener un cuerpo físico.',
    keyPoints: [
      'El albedrío es indispensable para el crecimiento espiritual y la justicia.',
      'Lucifer pasó a ser Satanás, el padre de todas las mentiras.',
      'Quienes lo siguieron no obtuvieron cuerpos mortales y buscan tentar a la humanidad.'
    ],
    scriptures: [
      {
        ref: 'Moisés 4:1–4',
        text: '«...por cuanto Satanás se rebeló contra mí, y pretendió destruir el albedrío del hombre... hice que fuese echado abajo».'
      }
    ],
    sources: [
      'Principios del Evangelio, Cap. 3 y Cap. 4 (La libertad de escoger)'
    ]
  },
  {
    id: 'creation',
    order: 2,
    title: 'La Creación',
    subtitle: 'La tierra preparada como morada y escuela temporal',
    category: 'Preparación',
    color: '#4ea8de',
    pos: [-39, 6, -2],
    camPos: [-39, 12, 16],
    lookAt: [-39, 6, -2],
    labelSide: 'top',
    radius: 2.6,
    narration:
      'La Creación. Bajo la dirección del Padre Celestial, Jesucristo creó los cielos y la tierra como un hogar temporal. Aquí los hijos de Dios vendrían a obtener un cuerpo físico y aprender por experiencia.',
    summary:
      'Bajo la dirección del Padre Celestial, Jesucristo creó los cielos y la tierra. Todo fue organizado con amor para proveer un hogar físico donde los hijos espirituales de Dios pudieran nacer, aprender por experiencia y demostrar su fidelidad.',
    keyPoints: [
      'Jesucristo es el Creador bajo la dirección del Padre Celestial.',
      'La creación física culminó con Adán y Eva, creados a imagen de Dios.',
      'La tierra fue declarada «buena en gran manera» como escenario de nuestro progreso.'
    ],
    scriptures: [
      {
        ref: 'Moisés 2:27',
        text: '«Y creé al hombre a mi propia imagen, a imagen de mi Unigénito lo creé; varón y hembra los creé».'
      }
    ],
    sources: [
      'Predicad Mi Evangelio (2023), Cap. 3, Lección 2: La Creación',
      'Principios del Evangelio, Cap. 5 (La Creación)'
    ]
  },
  {
    id: 'fall',
    order: 2.5,
    title: 'La Caída de Adán y Eva',
    subtitle: 'El paso necesario hacia la mortalidad y el albedrío',
    category: 'Transición Mortal',
    color: '#72b068',
    pos: [-26, -3, 3],
    camPos: [-25, 3, 15],
    lookAt: [-26, -3, 3],
    labelSide: 'bottom',
    radius: 2.2,
    narration:
      'La Caída de Adán y Eva. En el Jardín de Edén, Adán y Eva dieron el paso necesario hacia la vida mortal al participar del fruto prohibido. Así comenzó la familia humana con la libertad de escoger entre el bien y el mal.',
    summary:
      'En el Jardín de Edén, Adán y Eva vivían en un estado de inocencia sin conocer el gozo ni la tristeza ni poder tener hijos. Al participar del fruto prohibido, dieron un paso necesario y providencial que dio inicio a la mortalidad. La Caída introdujo la muerte física y la muerte espiritual, pero abrió la puerta a la posteridad y al progreso eterno.',
    keyPoints: [
      'Sin la Caída no habría habido posteridad ni conocimiento del bien y del mal.',
      'Muerte física: separación temporal del espíritu y del cuerpo.',
      'Muerte espiritual: separación temporal de la presencia de Dios.',
      '«Adán cayó para que los hombres existiesen; y existen los hombres para que tengan gozo».'
    ],
    scriptures: [
      {
        ref: '2 Nefi 2:25',
        text: '«Adán cayó para que los hombres existiesen; y existen los hombres para que tengan gozo».'
      },
      {
        ref: '2 Nefi 2:27',
        text: '«Así pues, los hombres son libres según la carne... son libres para escoger la libertad y la vida eterna, por medio del gran Mediador... o escoger la cautividad y la muerte».'
      }
    ],
    sources: [
      'Predicad Mi Evangelio (2023), Cap. 3, Lección 2: El albedrío y la caída de Adán y Eva',
      'Principios del Evangelio, Cap. 6 (La caída de Adán y Eva)'
    ]
  },
  {
    id: 'veil',
    order: 3,
    title: 'El Velo del Olvido',
    subtitle: 'El nacimiento mortal y la prueba de la fe',
    category: 'Umbral',
    color: '#a8dadc',
    pos: [-13, 5, -1],
    camPos: [-13, 10, 14],
    lookAt: [-13, 5, -1],
    labelSide: 'top',
    radius: 2.3,
    narration:
      'El Velo del Olvido. Al nacer en la tierra, un velo cubre nuestra memoria de la vida preterrenal. Esto nos permite caminar por la fe, escuchar la voz del Espíritu y demostrar nuestra fidelidad.',
    summary:
      'Al nacer en la tierra, un velo cubre nuestra memoria de la vida preterrenal. Este olvido es parte esencial del plan para que caminemos por la fe y ejerzamos nuestro albedrío con autenticidad, aprendiendo a discernir la voz del Espíritu Santo.',
    keyPoints: [
      'No recordamos nuestro hogar celestial, pero el Espíritu testifica de la verdad.',
      'Obtenemos un cuerpo físico de carne y hueso, un templo sagrado.',
      'Permite que nuestra obediencia sea voluntaria y genuina.'
    ],
    scriptures: [
      {
        ref: 'Alma 34:32',
        text: '«Porque he aquí, esta vida es cuando el hombre debe prepararse para comparecer ante Dios».'
      }
    ],
    sources: [
      'Predicad Mi Evangelio (2023), Cap. 3, Lección 2: La vida terrenal'
    ]
  },
  {
    id: 'mortal',
    order: 4,
    title: 'La Vida Terrenal',
    subtitle: 'Albedrío, oposición y la Doctrina de Cristo',
    category: 'Estado Probatorio',
    color: '#48cae4',
    pos: [0, -2, 2],
    camPos: [0, 5, 17],
    lookAt: [0, -2, 2],
    labelSide: 'bottom',
    radius: 3.2,
    narration:
      'La Vida Terrenal. En esta etapa de probación aprendemos, formamos familias y seguimos la Doctrina de Cristo. Mediante la fe, el arrepentimiento, el bautismo, el don del Espíritu Santo y los convenios del templo nos preparamos para volver a Dios.',
    summary:
      'La vida mortal es una etapa de aprendizaje, pruebas, alegría y oposición. Aquí recibimos un cuerpo físico, formamos familias y somos invitados a seguir la Doctrina de Cristo: tener fe en Él, arrepentirnos, ser bautizados por inmersión, recibir el don del Espíritu Santo, perseverar hasta el fin y hacer convenios sagrados en el templo.',
    keyPoints: [
      'La oposición en todas las cosas nos permite crecer y elegir el bien.',
      'Todos pecamos y necesitamos la gracia y el perdón del Salvador.',
      'Los convenios (bautismo, Santa Cena, templo) nos unen a Dios y fortalecen nuestra familia.'
    ],
    scriptures: [
      {
        ref: '2 Nefi 31:20',
        text: '«Por tanto, debéis seguir adelante con firmeza en Cristo, teniendo un fulgor perfecto de esperanza y amor por Dios y por todos los hombres».'
      },
      {
        ref: '2 Nefi 2:11',
        text: '«Porque es preciso que haya una oposición en todas las cosas».'
      }
    ],
    sources: [
      'Predicad Mi Evangelio (2023), Cap. 3, Lección 2: La vida terrenal',
      'Principios del Evangelio, Cap. 4 (La libertad de escoger)'
    ]
  },
  {
    id: 'atonement',
    order: 5,
    title: 'La Expiación de Jesucristo',
    subtitle: 'El eje central que vence la muerte física y espiritual',
    category: 'Centro del Plan',
    color: '#fff3b0',
    pos: [13, 11, -2],
    camPos: [13, 14.5, 18],
    lookAt: [13, 10, -2],
    labelSide: 'top',
    radius: 3.6,
    narration:
      'La Expiación de Jesucristo. Es el centro mismo del Plan de Salvación. Por medio de Su sacrificio en Getsemaní y en la cruz, Jesucristo venció la muerte física y espiritual para redimirnos.',
    summary:
      'La Expiación de Jesucristo —Su sufrimiento en Getsemaní, Su muerte en la cruz y Su gloriosa resurrección— es el corazón mismo del Plan de Salvación. Ningún ser humano podría vencer por sí solo la muerte ni el pecado. Cristo pagó el precio infinito para darnos resurrección universal y perdón mediante el arrepentimiento.',
    keyPoints: [
      'Vence la muerte física: Toda persona que haya vivido resucitará (don incondicional).',
      'Vence la muerte espiritual: Limpia nuestros pecados si nos arrepentimos y guardamos los convenios.',
      'Además del pecado, Jesucristo tomó sobre Sí nuestros dolores, enfermedades y aflicciones para socorrernos.'
    ],
    scriptures: [
      {
        ref: 'Juan 3:16',
        text: '«Porque de tal manera amó Dios al mundo que ha dado a su Hijo Unigénito, para que todo aquel que en él cree no se pierda, mas tenga vida eterna».'
      },
      {
        ref: 'Alma 7:11–12',
        text: '«Y él saldrá, sufriendo dolores, aflicciones y tentaciones de todas clases... y tomará sobre sí sus enfermedades, para que sus entrañas sean llenas de misericordia».'
      }
    ],
    sources: [
      'Predicad Mi Evangelio (2023), Cap. 3, Lección 2: La expiación de Jesucristo',
      'Principios del Evangelio, Cap. 12 (La Expiación)'
    ]
  },
  {
    id: 'spirit-paradise',
    order: 6,
    title: 'Paraíso Espiritual',
    subtitle: 'Mundo de los espíritus: reposo de los justos y obra misional',
    category: 'Estado Intermedio',
    color: '#80ed99',
    pos: [25, 5, -3],
    camPos: [25, 9.5, 13],
    lookAt: [25, 4, -3],
    labelSide: 'top',
    radius: 2.4,
    narration:
      'Paraíso Espiritual. Al morir, el espíritu pasa al mundo de los espíritus. Los justos descansan en paz y gozo, y desde allí se organiza la predicación del Evangelio a quienes lo necesitan.',
    summary:
      'Al morir físicamente, el espíritu se separa temporalmente del cuerpo y entra al mundo de los espíritus. Quienes fueron fieles y guardaron sus convenios entran al Paraíso espiritual: un estado de descanso, paz y gozo, libre de penas y aflicciones, donde además se organiza la predicación del Evangelio a los espíritus en prisión.',
    keyPoints: [
      'La muerte no es el fin de la existencia ni de nuestra identidad.',
      'Los justos descansan de sus cuidados y aflicciones terrenales.',
      'Desde el Paraíso se envían mensajeros a enseñar el Evangelio en la prisión espiritual (D. y C. 138).'
    ],
    scriptures: [
      {
        ref: 'Alma 40:12',
        text: '«...los espíritus de aquellos que son justos son recibidos en un estado de felicidad que se llama paraíso: un estado de descanso, un estado de paz».'
      },
      {
        ref: 'D. y C. 138:30',
        text: '«...de entre los justos organizó sus fuerzas y nombró mensajeros... y los comisionó para que fuesen y llevaran la luz del evangelio a los que se hallaban en tinieblas».'
      }
    ],
    sources: [
      'Predicad Mi Evangelio (2023), Cap. 3, Lección 2: La vida después de la muerte',
      'Principios del Evangelio, Cap. 41 (El mundo de los espíritus en la vida venidera)'
    ]
  },
  {
    id: 'spirit-prison',
    order: 6.2,
    title: 'Prisión Espiritual',
    subtitle: 'Oportunidad de aprendizaje y redención por obra vicaria',
    category: 'Estado Intermedio',
    color: '#6c757d',
    pos: [25, -8, 3],
    camPos: [25, -4, 14],
    lookAt: [25, -7, 3],
    labelSide: 'bottom',
    radius: 2.2,
    narration:
      'Prisión Espiritual. Es un estado temporal para quienes fallecieron sin conocer el Evangelio o sin haber aceptado sus convenios. Desde el Paraíso, espíritus justos les enseñan la verdad para que puedan arrepentirse y aceptar las ordenanzas vicarias realizadas en los templos.',
    summary:
      'Quienes murieron sin el conocimiento del Evangelio o sin haberse arrepentido van a un estado de espera llamado prisión espiritual. Gracias a la misericordia de Dios, allí se les predica el Evangelio de Jesucristo para que puedan aceptarlo, arrepentirse y recibir las ordenanzas salvadoras efectuadas vicariamente por ellos en los templos.',
    keyPoints: [
      'Dios es justo y misericordioso con quienes no escucharon el Evangelio en vida.',
      'Los espíritus pueden aceptar el Evangelio y liberarse de la cautividad.',
      'La obra del templo e historia familiar conecta a los vivos con sus antepasados.'
    ],
    scriptures: [
      {
        ref: '1 Pedro 4:6',
        text: '«Porque por esto también ha sido predicado el evangelio a los muertos, para que sean juzgados en carne según los hombres, pero vivan en espíritu según Dios».'
      }
    ],
    sources: [
      'Principios del Evangelio, Cap. 41 (El mundo de los espíritus en la vida venidera)'
    ]
  },
  {
    id: 'resurrection',
    order: 7,
    title: 'Resurrección y Juicio Final',
    subtitle: 'Reunión inseparable de cuerpo y espíritu ante el Juez Justo',
    category: 'Redención Universal',
    color: '#f8f9fa',
    pos: [38, 0, 0],
    camPos: [38, 6, 16],
    lookAt: [38, 0, 0],
    labelSide: 'top',
    radius: 2.7,
    narration:
      'Resurrección y Juicio Final. Gracias a Jesucristo, toda persona resucitará con un cuerpo perfecto e inmortal. Luego compareceremos ante Él en el Juicio Final según nuestras obras y convenios.',
    summary:
      'Gracias a la victoria de Jesucristo sobre la muerte, todo ser humano que haya vivido en la tierra resucitará: su espíritu se reunirá para siempre con un cuerpo físico perfeccionado, inmortal y de carne y hueso. Luego compareceremos en el Juicio Final ante Jesucristo, donde seremos juzgados según nuestras obras, los deseos del corazón y los convenios.',
    keyPoints: [
      'La resurrección es universal e irrevocable: cuerpo y espíritu nunca más se separan.',
      'El cuerpo resucitado es perfecto, libre de enfermedad, dolor o muerte.',
      'El Juicio Final determina el reino de gloria que mejor se ajusta a nuestra naturaleza y fidelidad.'
    ],
    scriptures: [
      {
        ref: '1 Corintios 15:22',
        text: '«Porque así como en Adán todos mueren, así también en Cristo todos serán vivificados».'
      },
      {
        ref: 'Alma 11:43',
        text: '«El espíritu y el cuerpo serán reunidos otra vez en su perfecta forma... para no volver a ser separados jamás».'
      }
    ],
    sources: [
      'Principios del Evangelio, Cap. 44 (La resurrección) y Cap. 46 (El juicio final)'
    ]
  },
  {
    id: 'celestial',
    order: 8,
    title: 'Reino Celestial y Exaltación',
    subtitle: 'Gloria del Sol — Presencia del Padre, del Hijo y familias eternas',
    category: 'Grado Supremo de Gloria',
    color: '#ffe066',
    pos: [54, 12, -2],
    camPos: [54, 15, 16],
    lookAt: [54, 12, -2],
    labelSide: 'top',
    radius: 3.3,
    narration:
      'Reino Celestial y Exaltación. Es la gloria más alta, semejante al fulgor del sol, en la presencia del Padre y del Hijo. Quienes guardan sus convenios hasta el fin heredan la vida eterna como familias para siempre.',
    summary:
      'Es el grado más alto de gloria, comparado con el fulgor del sol. Quienes heredan este reino recibieron el testimonio de Jesús, fueron valientes en Su causa, se bautizaron, recibieron el Espíritu Santo y perseveraron en la fe. Dentro del Reino Celestial existen tres grados (D. y C. 131); el más alto es la Exaltación o Vida Eterna, reservada para quienes entran en el nuevo y sempiterno convenio del matrimonio en el templo y viven eternamente como familias en la presencia de Dios.',
    keyPoints: [
      'Morada eterna en la presencia directa de Dios el Padre y Jesucristo.',
      'Tres grados internos (D. y C. 131:1–4): el grado supremo es la Exaltación.',
      'El sellamiento matrimonial y familiar en el templo hace posible la familia eterna.'
    ],
    scriptures: [
      {
        ref: 'D. y C. 76:70',
        text: '«Estos son aquellos cuyos cuerpos son celestiales, cuya gloria es la del sol, sí, la gloria de Dios, el más alto de todos».'
      },
      {
        ref: 'D. y C. 131:1–2',
        text: '«En la gloria celestial hay tres cielos o grados; y para alcanzar el más alto, el hombre tiene que entrar en este orden del sacerdocio [el nuevo y sempiterno convenio del matrimonio]».'
      }
    ],
    sources: [
      'Predicad Mi Evangelio (2023), Cap. 3, Lección 2: Los reinos de gloria',
      'Principios del Evangelio, Cap. 46 y Cap. 47 (La exaltación)'
    ]
  },
  {
    id: 'terrestrial',
    order: 8.2,
    title: 'Reino Terrestre',
    subtitle: 'Gloria de la Luna — Personas honorables visitadas por el Hijo',
    category: 'Grado de Gloria',
    color: '#a5b4fc',
    pos: [58, 2.5, 2],
    camPos: [58, 5, 15],
    lookAt: [58, 2.5, 2],
    labelSide: 'right',
    radius: 2.3,
    narration:
      'El Reino Terrestre, comparado con la gloria de la luna, es heredado por personas honorables de la tierra y por quienes aceptaron el Evangelio en el mundo de los espíritus. Allí reciben la presencia y ministración de Jesucristo.',
    summary:
      'Su gloria se compara con la de la luna. Será heredado por personas honorables de la tierra que fueron cegadas por las artimañas de los hombres, por quienes rechazaron el Evangelio en la mortalidad pero lo aceptaron después en el mundo de los espíritus, y por aquellos que recibieron el testimonio de Jesús pero no fueron valientes en Su causa.',
    keyPoints: [
      'Reciben la presencia y ministración de Jesucristo, pero no la plenitud del Padre.',
      'Incluye a personas buenas y honorables que no guardaron la plenitud de los convenios.',
      'Supera toda comprensión mortal en paz y gloria.'
    ],
    scriptures: [
      {
        ref: 'D. y C. 76:71, 77',
        text: '«...cuya gloria difiere de la gloria de la iglesia del Primogénito, así como la gloria de la luna difiere de la del sol... Estos son los que reciben de la presencia del Hijo, mas no de la plenitud del Padre».'
      }
    ],
    sources: [
      'Principios del Evangelio, Cap. 46 (El juicio final / Los grados de gloria)'
    ]
  },
  {
    id: 'telestial',
    order: 8.4,
    title: 'Reino Telestial',
    subtitle: 'Gloria de las Estrellas — Redimidos tras el Milenio',
    category: 'Grado de Gloria',
    color: '#9d75cb',
    pos: [54, -6.5, 3],
    camPos: [54, -4, 15],
    lookAt: [54, -6.5, 3],
    labelSide: 'right',
    radius: 2.0,
    narration:
      'El Reino Telestial, cuya gloria se compara con la de las estrellas, es para quienes no recibieron el Evangelio ni en la tierra ni en el mundo de los espíritus. Tras ser redimidos, reciben la ministración del Espíritu Santo en una gloria superior a la mortalidad.',
    summary:
      'Su gloria se compara con la de las estrellas. Es para quienes no recibieron el Evangelio ni el testimonio de Jesús ni en la tierra ni en el mundo de los espíritus, y llevaron vidas inicuas. Tras sufrir por sus pecados y ser redimidos al fin del Milenio, heredan una gloria que aún sobrepasa el entendimiento humano, ministrada por el Espíritu Santo.',
    keyPoints: [
      'No reciben la presencia directa del Padre ni del Hijo, sino la ministración del Espíritu Santo.',
      'Toda rodilla se doblará y confesará que Jesús es el Cristo.',
      'Aun siendo el menor grado de gloria, es un reino de salvación superior a la tierra actual.'
    ],
    scriptures: [
      {
        ref: 'D. y C. 76:81, 89',
        text: '«Y vimos la gloria de lo telestial, cuya gloria es menor, así como la gloria de las estrellas difiere de la gloria de la luna en el firmamento».'
      }
    ],
    sources: [
      'Principios del Evangelio, Cap. 46'
    ]
  },
  {
    id: 'outer-darkness',
    order: 9,
    title: 'Las Tinieblas de Afuera',
    subtitle: 'Fuera de los reinos de gloria — Hijos de perdición',
    category: 'Sin Gloria',
    color: '#2b2d42',
    pos: [48, -15, -2],
    camPos: [46, -12, 13],
    lookAt: [48, -15, -2],
    labelSide: 'bottom',
    radius: 1.8,
    summary:
      'Es la única condición final completamente fuera de los tres reinos de gloria. Está reservada exclusivamente para Satanás, sus ángeles y los «hijos de perdición»: aquellos pocos que recibieron un conocimiento perfecto del poder de Dios por el Espíritu Santo y luego lo negaron abierta y maliciosamente, sin arrepentimiento posible.',
    keyPoints: [
      'No es un reino de gloria, sino la ausencia de luz y presencia divina.',
      'Solo un número muy reducido de personas con conocimiento pleno y rebelión absoluta cae en este estado.',
      'Confirma la inmensa misericordia de Dios hacia la gran mayoría de Sus hijos.'
    ],
    scriptures: [
      {
        ref: 'D. y C. 76:32–36',
        text: '«...habiendo negado al Espíritu Santo después de haberlo recibido... son los únicos sobre quienes tendrá algún poder la segunda muerte».'
      }
    ],
    sources: [
      'Predicad Mi Evangelio (2023), Cap. 3, Lección 2: Los reinos de gloria',
      'Principios del Evangelio, Cap. 46'
    ]
  }
];

export const TOUR_SEQUENCE = [
  'premortal',
  'rebellion',
  'creation',
  'fall',
  'veil',
  'mortal',
  'atonement',
  'spirit-paradise',
  'spirit-prison',
  'resurrection',
  'telestial',
  'terrestrial',
  'celestial'
];

export const CAMERA_PRESETS = {
  overview: {
    pos: [2, 12, 88],
    lookAt: [2, 0, 0]
  },
  exaltation: {
    pos: [18, 10, 46],
    lookAt: [16, 3, 0]
  },
  kingdoms: {
    pos: [50, 0, 32],
    lookAt: [52, -1, 0]
  }
};
